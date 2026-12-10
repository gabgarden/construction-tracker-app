import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Fastify, { FastifyReply, FastifyRequest } from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { LoginUserUseCase, RegisterUserUseCase } from '../../application/auth/AuthUseCases.js';
import {
  CreateCatalogProductUseCase,
  ListCatalogProductsUseCase,
  LookupProductPriceEstimateUseCase,
  UpdateCatalogProductUseCase,
} from '../../application/catalog/CatalogUseCases.js';
import {
  CreateCompanyUserUseCase,
  GetCompanyUseCase,
  ListAuditLogsUseCase,
  ListCompanyUsersUseCase,
  ListTeamsUseCase,
  SaveTeamUseCase,
  UpdateCompanyUseCase,
  UpdateCompanyUserUseCase,
} from '../../application/organization/OrganizationUseCases.js';
import {
  CreatePhaseCategoryUseCase,
  ListPhaseCategoriesUseCase,
  SeedDefaultPhaseCategoriesUseCase,
} from '../../application/project/PhaseCategoryUseCases.js';
import {
  AddRoomUseCase,
  CreateProjectUseCase,
  GetDashboardUseCase,
  ListProjectsUseCase,
  UpdateProjectMembersUseCase,
  UpdateProjectUseCase,
} from '../../application/project/ProjectUseCases.js';
import {
  AddStageItemUseCase,
  CompleteStageUseCase,
  CreateStageUseCase,
  ListProjectStagesUseCase,
  TransitionStageStatusUseCase,
  UploadStagePhotoUseCase,
} from '../../application/project/StageUseCases.js';
import {
  CollaborationUseCases,
  NotificationDispatcher,
} from '../../application/governance/CollaborationUseCases.js';
import { OperationalUseCases } from '../../application/operations/OperationalUseCases.js';
import { RdoUseCases } from '../../application/rdo/RdoUseCases.js';
import { hasPermission, Permission, RoleName } from '../../domain/auth/Role.js';
import { DomainError, ForbiddenError, UnauthorizedError } from '../../domain/shared/DomainError.js';
import { BcryptPasswordHasher, SystemClock, UuidGenerator } from '../auth/SecurityAdapters.js';
import { WebPriceLookupAdapter } from '../external/WebPriceLookupAdapter.js';
import {
  PostgresAttachmentRepository,
  PostgresCommentRepository,
  PostgresNotificationRepository,
} from '../persistence/PostgresCollaborationRepositories.js';
import {
  PostgresActivityRepository,
  PostgresEquipmentRepository,
  PostgresLaborRepository,
  PostgresMaterialMovementRepository,
  PostgresOccurrenceRepository,
  PostgresRdoRepository,
} from '../persistence/PostgresOperationalRepositories.js';
import { generateRdoPdfBuffer } from '../reports/RdoPdfGenerator.js';
import {
  PostgresAuditLogRepository,
  PostgresCompanyRepository,
  PostgresTeamRepository,
} from '../persistence/PostgresOrgRepositories.js';
import {
  PostgresCatalogRepository,
  PostgresPhaseCategoryRepository,
  PostgresProjectRepository,
  PostgresStageRepository,
  PostgresUserRepository,
} from '../persistence/PostgresRepositories.js';
import { LocalPhotoStorageAdapter } from '../storage/LocalPhotoStorageAdapter.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const JWT_SECRET = process.env.JWT_SECRET ?? 'dev-construction-secret-change-in-prod';
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/construction_tracker';
const UPLOAD_DIR = process.env.UPLOAD_DIR ?? path.resolve(process.cwd(), 'uploads');
const PORT = Number(process.env.PORT ?? 3000);

interface AuthPayload {
  sub: string;
  companyId: string;
  email: string;
  name: string;
  role: RoleName;
}

declare module 'fastify' {
  interface FastifyRequest {
    authUser?: AuthPayload;
  }
}

async function runMigrations(pool: Pool): Promise<void> {
  const schemaPath = path.resolve(__dirname, '../persistence/schema.sql');
  const sql = await fs.readFile(schemaPath, 'utf-8');
  await pool.query(sql);
}

async function bootstrap() {
  const pool = new Pool({ connectionString: DATABASE_URL });
  await runMigrations(pool);

  const clock = new SystemClock();
  const ids = new UuidGenerator();
  const hasher = new BcryptPasswordHasher();
  const photoStorage = new LocalPhotoStorageAdapter(UPLOAD_DIR);
  const priceLookup = new WebPriceLookupAdapter(process.env.SERPER_API_KEY);

  const companyRepo = new PostgresCompanyRepository(pool);
  const teamRepo = new PostgresTeamRepository(pool);
  const auditRepo = new PostgresAuditLogRepository(pool);
  const userRepo = new PostgresUserRepository(pool);
  const categoryRepo = new PostgresPhaseCategoryRepository(pool);
  const projectRepo = new PostgresProjectRepository(pool);
  const stageRepo = new PostgresStageRepository(pool);
  const catalogRepo = new PostgresCatalogRepository(pool);
  const activityRepo = new PostgresActivityRepository(pool);
  const equipmentRepo = new PostgresEquipmentRepository(pool);
  const laborRepo = new PostgresLaborRepository(pool);
  const materialRepo = new PostgresMaterialMovementRepository(pool);
  const occurrenceRepo = new PostgresOccurrenceRepository(pool);
  const rdoRepo = new PostgresRdoRepository(pool);
  const attachmentRepo = new PostgresAttachmentRepository(pool);
  const commentRepo = new PostgresCommentRepository(pool);
  const notificationRepo = new PostgresNotificationRepository(pool);

  const registerUC = new RegisterUserUseCase(userRepo, companyRepo, hasher, ids, clock);
  const loginUC = new LoginUserUseCase(userRepo, companyRepo, hasher, ids, clock);
  const getCompanyUC = new GetCompanyUseCase(companyRepo);
  const updateCompanyUC = new UpdateCompanyUseCase(companyRepo);
  const listUsersUC = new ListCompanyUsersUseCase(userRepo);
  const createUserUC = new CreateCompanyUserUseCase(userRepo, hasher, auditRepo, ids, clock);
  const updateUserUC = new UpdateCompanyUserUseCase(userRepo, auditRepo, ids, clock);
  const listTeamsUC = new ListTeamsUseCase(teamRepo);
  const saveTeamUC = new SaveTeamUseCase(teamRepo, ids, clock);
  const listAuditUC = new ListAuditLogsUseCase(auditRepo);

  const seedCategoriesUC = new SeedDefaultPhaseCategoriesUseCase(categoryRepo, ids, clock);
  const listCategoriesUC = new ListPhaseCategoriesUseCase(categoryRepo);
  const createCategoryUC = new CreatePhaseCategoryUseCase(categoryRepo, ids, clock);
  const createProjectUC = new CreateProjectUseCase(projectRepo, auditRepo, ids, clock);
  const updateProjectUC = new UpdateProjectUseCase(projectRepo, auditRepo, ids, clock);
  const updateMembersUC = new UpdateProjectMembersUseCase(projectRepo, clock);
  const listProjectsUC = new ListProjectsUseCase(projectRepo, stageRepo);
  const dashboardUC = new GetDashboardUseCase(listProjectsUC, stageRepo);
  const addRoomUC = new AddRoomUseCase(projectRepo, ids, clock);
  const createStageUC = new CreateStageUseCase(projectRepo, categoryRepo, stageRepo, ids, clock);
  const listStagesUC = new ListProjectStagesUseCase(projectRepo, stageRepo);
  const addStageItemUC = new AddStageItemUseCase(projectRepo, stageRepo, catalogRepo, ids, clock);
  const completeStageUC = new CompleteStageUseCase(projectRepo, stageRepo, clock);
  const transitionStageUC = new TransitionStageStatusUseCase(projectRepo, stageRepo, clock);
  const uploadPhotoUC = new UploadStagePhotoUseCase(projectRepo, stageRepo, photoStorage, ids, clock);
  const createCatalogUC = new CreateCatalogProductUseCase(catalogRepo, ids, clock);
  const updateCatalogUC = new UpdateCatalogProductUseCase(catalogRepo, clock);
  const listCatalogUC = new ListCatalogProductsUseCase(catalogRepo);
  const lookupPriceUC = new LookupProductPriceEstimateUseCase(priceLookup);
  const opsUC = new OperationalUseCases(
    activityRepo,
    equipmentRepo,
    laborRepo,
    materialRepo,
    occurrenceRepo,
    auditRepo,
    ids,
    clock
  );
  const rdoUC = new RdoUseCases(rdoRepo, auditRepo, ids, clock);
  const collabUC = new CollaborationUseCases(
    attachmentRepo,
    commentRepo,
    notificationRepo,
    photoStorage,
    auditRepo,
    ids,
    clock
  );
  const notifier = new NotificationDispatcher(userRepo, notificationRepo, ids, clock);

  const app = Fastify({ logger: true });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });

  app.setErrorHandler((err, _req, reply) => {
    if (err instanceof DomainError) {
      return reply.status(err.httpStatus).send({ error: err.code, message: err.message });
    }
    app.log.error(err);
    return reply.status(500).send({ error: 'INTERNAL_ERROR', message: 'Unexpected server error.' });
  });

  const requireAuth = async (req: FastifyRequest, _reply: FastifyReply) => {
    const token = req.cookies['ct_session'];
    if (!token) throw new UnauthorizedError();
    try {
      const payload = jwt.verify(token, JWT_SECRET) as AuthPayload;
      if (!payload.companyId || !payload.role) {
        throw new UnauthorizedError('Session outdated. Please login again.');
      }
      req.authUser = payload;
    } catch {
      throw new UnauthorizedError('Invalid or expired session.');
    }
  };

  const requirePermission = (perm: Permission) => async (req: FastifyRequest, reply: FastifyReply) => {
    await requireAuth(req, reply);
    if (!hasPermission(req.authUser!.role, perm)) {
      throw new ForbiddenError(`Missing permission '${perm}' for role '${req.authUser!.role}'.`);
    }
  };

  app.get('/api/health', async () => ({ status: 'ok' }));

  // Auth routes
  app.post('/api/auth/register', async (req, reply) => {
    const body = req.body as {
      name: string;
      email: string;
      password: string;
      companyName?: string;
    };
    const user = await registerUC.execute(body);
    await seedCategoriesUC.execute(user.id);
    const token = jwt.sign(
      {
        sub: user.id,
        companyId: user.companyId,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    reply.setCookie('ct_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return reply.status(201).send(user);
  });

  app.post('/api/auth/login', async (req, reply) => {
    const body = req.body as { email: string; password: string };
    const user = await loginUC.execute(body);
    const token = jwt.sign(
      {
        sub: user.id,
        companyId: user.companyId,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    reply.setCookie('ct_session', token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return user;
  });

  app.post('/api/auth/logout', async (_req, reply) => {
    reply.clearCookie('ct_session', { path: '/' });
    return { ok: true };
  });

  app.get('/api/auth/me', { preHandler: requireAuth }, async (req) => ({
    id: req.authUser!.sub,
    companyId: req.authUser!.companyId,
    email: req.authUser!.email,
    name: req.authUser!.name,
    role: req.authUser!.role,
  }));

  // Dashboard
  app.get('/api/dashboard', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return dashboardUC.execute({
      userId: req.authUser!.sub,
      companyId: req.authUser!.companyId,
      role: req.authUser!.role,
      projectId,
    });
  });

  // Company, Users, Teams & Audit
  app.get('/api/company', { preHandler: requireAuth }, async (req) =>
    getCompanyUC.execute(req.authUser!.companyId)
  );

  app.put('/api/company', { preHandler: requirePermission('company:manage') }, async (req) => {
    const body = req.body as { name: string; cnpj?: string | null };
    return updateCompanyUC.execute({ companyId: req.authUser!.companyId, ...body });
  });

  app.get('/api/users', { preHandler: requirePermission('users:manage') }, async (req) =>
    listUsersUC.execute(req.authUser!.companyId)
  );

  app.post('/api/users', { preHandler: requirePermission('users:manage') }, async (req, reply) => {
    const body = req.body as { name: string; email: string; password: string; role: RoleName };
    const created = await createUserUC.execute({
      companyId: req.authUser!.companyId,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
      ...body,
    });
    return reply.status(201).send(created);
  });

  app.put('/api/users/:id', { preHandler: requirePermission('users:manage') }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as { name: string; role: RoleName; isActive: boolean };
    return updateUserUC.execute({
      companyId: req.authUser!.companyId,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
      userId: id,
      ...body,
    });
  });

  app.get('/api/teams', { preHandler: requirePermission('projects:view') }, async (req) =>
    listTeamsUC.execute(req.authUser!.companyId)
  );

  app.post('/api/teams', { preHandler: requirePermission('users:manage') }, async (req, reply) => {
    const body = req.body as { id?: string; name: string; memberIds: string[] };
    const saved = await saveTeamUC.execute({ companyId: req.authUser!.companyId, ...body });
    return reply.status(201).send(saved);
  });

  app.get('/api/audit-logs', { preHandler: requirePermission('audit:view') }, async (req) => {
    const { projectId, entityType } = req.query as { projectId?: string; entityType?: string };
    return listAuditUC.execute(req.authUser!.companyId, { projectId, entityType });
  });

  // Phase Categories
  app.get('/api/phase-categories', { preHandler: requireAuth }, async (req) =>
    listCategoriesUC.execute(req.authUser!.sub)
  );

  app.post('/api/phase-categories', { preHandler: requireAuth }, async (req, reply) => {
    const body = req.body as { name: string; displayOrder?: number };
    const created = await createCategoryUC.execute({ ownerId: req.authUser!.sub, ...body });
    return reply.status(201).send(created);
  });

  app.post('/api/phase-categories/seed', { preHandler: requireAuth }, async (req) =>
    seedCategoriesUC.execute(req.authUser!.sub)
  );

  // Projects & Rooms
  app.get('/api/projects', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { includeArchived } = req.query as { includeArchived?: string };
    return listProjectsUC.execute({
      userId: req.authUser!.sub,
      companyId: req.authUser!.companyId,
      role: req.authUser!.role,
      includeArchived: includeArchived === 'true',
    });
  });

  app.post('/api/projects', { preHandler: requirePermission('projects:create') }, async (req, reply) => {
    const body = req.body as any;
    const created = await createProjectUC.execute({
      ownerId: req.authUser!.sub,
      actorName: req.authUser!.name,
      companyId: req.authUser!.companyId,
      ...body,
    });
    return reply.status(201).send(created);
  });

  app.put('/api/projects/:projectId', { preHandler: requirePermission('projects:edit') }, async (req) => {
    const { projectId } = req.params as { projectId: string };
    const body = req.body as any;
    await updateProjectUC.execute({
      companyId: req.authUser!.companyId,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
      projectId,
      ...body,
    });
    return { ok: true };
  });

  app.put('/api/projects/:projectId/members', { preHandler: requirePermission('projects:edit') }, async (req) => {
    const { projectId } = req.params as { projectId: string };
    const body = req.body as { expectedVersion: number; memberIds: string[] };
    await updateMembersUC.execute({
      companyId: req.authUser!.companyId,
      projectId,
      ...body,
    });
    return { ok: true };
  });

  app.post('/api/projects/:projectId/rooms', { preHandler: requirePermission('projects:edit') }, async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const body = req.body as { name: string; expectedVersion: number };
    const room = await addRoomUC.execute({
      companyId: req.authUser!.companyId,
      projectId,
      name: body.name,
      expectedVersion: body.expectedVersion,
    });
    return reply.status(201).send(room);
  });

  // Stages
  app.get('/api/projects/:projectId/stages', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.params as { projectId: string };
    return listStagesUC.execute(req.authUser!.companyId, projectId);
  });

  app.post('/api/projects/:projectId/stages', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const body = req.body as {
      phaseCategoryId: string;
      roomId: string;
      title: string;
      description?: string | null;
    };
    const created = await createStageUC.execute({
      ownerId: req.authUser!.sub,
      projectId,
      ...body,
    });
    return reply.status(201).send(created);
  });

  app.post('/api/stages/:stageId/items', { preHandler: requirePermission('activities:manage') }, async (req) => {
    const { stageId } = req.params as { stageId: string };
    const body = req.body as any;
    return addStageItemUC.execute({
      ownerId: req.authUser!.sub,
      stageId,
      ...body,
    });
  });

  app.post('/api/stages/:stageId/start', { preHandler: requirePermission('activities:manage') }, async (req) => {
    const { stageId } = req.params as { stageId: string };
    const body = req.body as { expectedVersion: number };
    return transitionStageUC.execute({
      ownerId: req.authUser!.sub,
      stageId,
      expectedVersion: body.expectedVersion,
      action: 'START',
    });
  });

  app.post('/api/stages/:stageId/reopen', { preHandler: requirePermission('activities:manage') }, async (req) => {
    const { stageId } = req.params as { stageId: string };
    const body = req.body as { expectedVersion: number };
    return transitionStageUC.execute({
      ownerId: req.authUser!.sub,
      stageId,
      expectedVersion: body.expectedVersion,
      action: 'REOPEN',
    });
  });

  app.post('/api/stages/:stageId/complete', { preHandler: requirePermission('activities:manage') }, async (req) => {
    const { stageId } = req.params as { stageId: string };
    const body = req.body as {
      expectedVersion: number;
      usedEstimatedCost: boolean;
      actualCost?: number;
      varianceNotes?: string | null;
    };
    return completeStageUC.execute({
      ownerId: req.authUser!.sub,
      stageId,
      ...body,
    });
  });

  app.post('/api/stages/:stageId/photos', { preHandler: requirePermission('documents:manage') }, async (req) => {
    const { stageId } = req.params as { stageId: string };
    const data = await req.file();
    if (!data) {
      throw new DomainError('VALIDATION_ERROR', 'Photo file is required.', 400);
    }
    const buffer = await data.toBuffer();
    const fields = data.fields as Record<string, { value?: string } | undefined>;
    const expectedVersion = Number(fields.expectedVersion?.value ?? 1);
    const phaseTag = (fields.phaseTag?.value ?? 'REFERENCE') as any;
    const ext = path.extname(data.filename || '.jpg').replace('.', '') || 'jpg';

    return uploadPhotoUC.execute({
      ownerId: req.authUser!.sub,
      stageId,
      expectedVersion,
      phaseTag,
      buffer,
      mimeType: data.mimetype,
      extension: ext,
    });
  });

  app.get('/api/photos/:key', { preHandler: requireAuth }, async (req, reply) => {
    const { key } = req.params as { key: string };
    const file = await photoStorage.read(key);
    if (!file) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'Photo not found.' });
    }
    return reply.type(file.mimeType).send(file.buffer);
  });

  // Catalog & Web Price Lookup
  app.get('/api/catalog', { preHandler: requireAuth }, async (req) => {
    const { q } = req.query as { q?: string };
    return listCatalogUC.execute(req.authUser!.sub, q);
  });

  app.post('/api/catalog', { preHandler: requireAuth }, async (req, reply) => {
    const body = req.body as any;
    const created = await createCatalogUC.execute({ ownerId: req.authUser!.sub, ...body });
    return reply.status(201).send(created);
  });

  app.put('/api/catalog/:id', { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as any;
    return updateCatalogUC.execute({ ownerId: req.authUser!.sub, id, ...body });
  });

  app.get('/api/catalog/price-lookup', { preHandler: requireAuth }, async (req) => {
    const { q } = req.query as { q?: string };
    return lookupPriceUC.execute(q ?? '');
  });

  // Fase 2: Operational Modules & RDO
  app.get('/api/activities', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.listActivities(req.authUser!.companyId, projectId);
  });

  app.post('/api/activities', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const body = req.body as any;
    const created = await opsUC.createActivity({ companyId: req.authUser!.companyId, ...body });
    return reply.status(201).send(created);
  });

  app.put('/api/activities/:id', { preHandler: requirePermission('activities:manage') }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as any;
    return opsUC.updateActivity({ companyId: req.authUser!.companyId, id, ...body });
  });

  app.get('/api/professionals', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.listProfessionals(req.authUser!.companyId, projectId);
  });

  app.post('/api/professionals', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const body = req.body as any;
    const created = await opsUC.createProfessional({ companyId: req.authUser!.companyId, ...body });
    return reply.status(201).send(created);
  });

  app.get('/api/attendance', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId, referenceDate } = req.query as { projectId: string; referenceDate?: string };
    return opsUC.listAttendance(projectId, referenceDate);
  });

  app.post('/api/attendance', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const body = req.body as any;
    const rec = await opsUC.recordAttendance({ companyId: req.authUser!.companyId, ...body });
    return reply.status(201).send(rec);
  });

  app.get('/api/equipments', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.listEquipments(req.authUser!.companyId, projectId);
  });

  app.post('/api/equipments', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const body = req.body as any;
    const created = await opsUC.createEquipment({ companyId: req.authUser!.companyId, ...body });
    return reply.status(201).send(created);
  });

  app.get('/api/materials/movements', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.listMaterialMovements(req.authUser!.companyId, projectId);
  });

  app.get('/api/materials/balances', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.getMaterialBalances(req.authUser!.companyId, projectId);
  });

  app.post('/api/materials/movements', { preHandler: requirePermission('activities:manage') }, async (req, reply) => {
    const body = req.body as any;
    const created = await opsUC.recordMaterialMovement({
      companyId: req.authUser!.companyId,
      responsibleName: req.authUser!.name,
      ...body,
    });
    return reply.status(201).send(created);
  });

  app.get('/api/occurrences', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId } = req.query as { projectId?: string };
    return opsUC.listOccurrences(req.authUser!.companyId, projectId);
  });

  app.post('/api/occurrences', { preHandler: requirePermission('occurrences:manage') }, async (req, reply) => {
    const body = req.body as any;
    const created = await opsUC.createOccurrence({
      companyId: req.authUser!.companyId,
      actorId: req.authUser!.sub,
      reportedBy: req.authUser!.name,
      ...body,
    });
    if (body.severity === 'CRITICAL' || body.severity === 'HIGH') {
      await notifier.notifyRoles({
        companyId: req.authUser!.companyId,
        roles: ['ADMIN', 'ENGINEER', 'INSPECTOR'],
        excludeUserId: req.authUser!.sub,
        title: `Ocorrência ${body.severity}: ${body.title}`,
        message: `Registrada por ${req.authUser!.name}`,
        linkSection: 'operations',
        entityId: created.id,
      });
    }
    return reply.status(201).send(created);
  });

  app.put('/api/occurrences/:id/status', { preHandler: requirePermission('occurrences:manage') }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as any;
    return opsUC.updateOccurrenceStatus({ companyId: req.authUser!.companyId, id, ...body });
  });

  app.get('/api/rdos', { preHandler: requirePermission('rdo:view') }, async (req) => {
    const { projectId, status, search } = req.query as {
      projectId?: string;
      status?: string;
      search?: string;
    };
    return rdoUC.list(req.authUser!.companyId, { projectId, status, search });
  });

  app.post('/api/rdos', { preHandler: requirePermission('rdo:create') }, async (req, reply) => {
    const body = req.body as any;
    const created = await rdoUC.create({
      companyId: req.authUser!.companyId,
      authorId: req.authUser!.sub,
      authorName: req.authUser!.name,
      ...body,
    });
    return reply.status(201).send(created);
  });

  app.put('/api/rdos/:id', { preHandler: requirePermission('rdo:edit') }, async (req) => {
    const { id } = req.params as { id: string };
    const body = req.body as any;
    return rdoUC.update({ companyId: req.authUser!.companyId, id, ...body });
  });

  app.post('/api/rdos/:id/submit', { preHandler: requirePermission('rdo:edit') }, async (req) => {
    const { id } = req.params as { id: string };
    const { expectedVersion } = req.body as { expectedVersion: number };
    const updated = await rdoUC.submit({ companyId: req.authUser!.companyId, id, expectedVersion });
    await notifier.notifyRoles({
      companyId: req.authUser!.companyId,
      roles: ['ADMIN', 'ENGINEER', 'INSPECTOR'],
      excludeUserId: req.authUser!.sub,
      title: `RDO #${updated.reportNumber} aguardando aprovação`,
      message: `Enviado por ${req.authUser!.name} (${updated.referenceDate})`,
      linkSection: 'rdo',
      entityId: updated.id,
    });
    return updated;
  });

  app.post('/api/rdos/:id/approve', { preHandler: requirePermission('rdo:approve') }, async (req) => {
    const { id } = req.params as { id: string };
    const { expectedVersion } = req.body as { expectedVersion: number };
    const updated = await rdoUC.approve({
      companyId: req.authUser!.companyId,
      id,
      expectedVersion,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
    });
    await notifier.notifyUser({
      companyId: req.authUser!.companyId,
      userId: updated.authorId,
      title: `RDO #${updated.reportNumber} aprovado`,
      message: `Aprovado por ${req.authUser!.name}`,
      linkSection: 'rdo',
      entityId: updated.id,
    });
    return updated;
  });

  app.post('/api/rdos/:id/reject', { preHandler: requirePermission('rdo:approve') }, async (req) => {
    const { id } = req.params as { id: string };
    const { expectedVersion, reason } = req.body as { expectedVersion: number; reason: string };
    const updated = await rdoUC.reject({
      companyId: req.authUser!.companyId,
      id,
      expectedVersion,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
      reason,
    });
    await notifier.notifyUser({
      companyId: req.authUser!.companyId,
      userId: updated.authorId,
      title: `RDO #${updated.reportNumber} rejeitado`,
      message: `Motivo: ${reason}`,
      linkSection: 'rdo',
      entityId: updated.id,
    });
    return updated;
  });

  // Fase 3 & 4: Attachments, Comments, Notifications & PDF/CSV Reports
  app.get('/api/attachments', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { projectId, entityType, entityId } = req.query as {
      projectId?: string;
      entityType?: any;
      entityId?: string;
    };
    return collabUC.listAttachments(req.authUser!.companyId, { projectId, entityType, entityId });
  });

  app.post('/api/attachments', { preHandler: requirePermission('documents:manage') }, async (req, reply) => {
    const data = await req.file();
    if (!data) throw new DomainError('VALIDATION_ERROR', 'File is required.', 400);
    const buffer = await data.toBuffer();
    const fields = data.fields as Record<string, { value?: string } | undefined>;
    const created = await collabUC.uploadAttachment({
      companyId: req.authUser!.companyId,
      projectId: fields.projectId?.value ?? '',
      entityType: (fields.entityType?.value ?? 'PROJECT') as any,
      entityId: fields.entityId?.value ?? fields.projectId?.value ?? '',
      category: fields.category?.value ?? 'Geral',
      fileName: data.filename || 'arquivo',
      mimeType: data.mimetype,
      buffer,
      caption: fields.caption?.value ?? null,
      uploadedBy: req.authUser!.name,
    });
    return reply.status(201).send(created);
  });

  app.delete('/api/attachments/:id', { preHandler: requirePermission('documents:manage') }, async (req) => {
    const { id } = req.params as { id: string };
    await collabUC.deleteAttachment({
      companyId: req.authUser!.companyId,
      id,
      actorId: req.authUser!.sub,
      actorName: req.authUser!.name,
    });
    return { ok: true };
  });

  app.get('/api/comments', { preHandler: requirePermission('projects:view') }, async (req) => {
    const { entityType, entityId } = req.query as { entityType: any; entityId: string };
    return collabUC.listComments(req.authUser!.companyId, entityType, entityId);
  });

  app.post('/api/comments', { preHandler: requirePermission('projects:view') }, async (req, reply) => {
    const body = req.body as {
      projectId: string;
      entityType: any;
      entityId: string;
      content: string;
    };
    const created = await collabUC.createComment({
      companyId: req.authUser!.companyId,
      authorId: req.authUser!.sub,
      authorName: req.authUser!.name,
      ...body,
    });
    await notifier.notifyRoles({
      companyId: req.authUser!.companyId,
      roles: ['ADMIN', 'ENGINEER'],
      excludeUserId: req.authUser!.sub,
      title: `Novo comentário (${body.entityType})`,
      message: `${req.authUser!.name}: ${body.content.slice(0, 80)}`,
      linkSection: body.entityType === 'RDO' ? 'rdo' : 'operations',
      entityId: body.entityId,
    });
    return reply.status(201).send(created);
  });

  app.get('/api/notifications', { preHandler: requireAuth }, async (req) =>
    collabUC.listNotifications(req.authUser!.sub)
  );

  app.post('/api/notifications/:id/read', { preHandler: requireAuth }, async (req) => {
    const { id } = req.params as { id: string };
    await collabUC.markNotificationRead(id, req.authUser!.sub);
    return { ok: true };
  });

  app.post('/api/notifications/read-all', { preHandler: requireAuth }, async (req) => {
    await collabUC.markAllNotificationsRead(req.authUser!.sub);
    return { ok: true };
  });

  app.get('/api/rdos/:id/pdf', { preHandler: requirePermission('rdo:view') }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const rdos = await rdoUC.list(req.authUser!.companyId);
    const rdo = rdos.find((r) => r.id === id);
    if (!rdo) {
      return reply.status(404).send({ error: 'NOT_FOUND', message: 'RDO not found.' });
    }
    const comp = await getCompanyUC.execute(req.authUser!.companyId);
    const proj = await projectRepo.findByIdInCompany(rdo.projectId, req.authUser!.companyId);
    const pdfBuffer = generateRdoPdfBuffer({
      companyName: comp.name,
      projectName: proj?.name ?? 'Obra',
      rdo,
    });
    return reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `attachment; filename="RDO-${rdo.reportNumber}-${rdo.referenceDate}.pdf"`)
      .send(pdfBuffer);
  });

  app.get('/api/reports/export.csv', { preHandler: requirePermission('projects:view') }, async (req, reply) => {
    const { type, projectId } = req.query as { type?: string; projectId?: string };
    const csvLines: string[] = [];
    if (type === 'occurrences') {
      csvLines.push('Titulo,Categoria,Gravidade,Status,Responsavel,Data');
      const list = await opsUC.listOccurrences(req.authUser!.companyId, projectId);
      for (const o of list) {
        csvLines.push(`"${o.title}","${o.category}","${o.severity}","${o.status}","${o.reportedBy}","${o.occurredAt}"`);
      }
    } else if (type === 'activities') {
      csvLines.push('Atividade,Responsavel,Status,Percentual');
      const list = await opsUC.listActivities(req.authUser!.companyId, projectId);
      for (const a of list) {
        csvLines.push(`"${a.name}","${a.responsibleName ?? ''}","${a.status}",${a.percentComplete}`);
      }
    } else {
      csvLines.push('Numero,Data,Autor,Status,HorasTotais');
      const list = await rdoUC.list(req.authUser!.companyId, { projectId });
      for (const r of list) {
        csvLines.push(`${r.reportNumber},"${r.referenceDate}","${r.authorName}","${r.status}",${r.workHours.totalHours}`);
      }
    }
    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="relatorio-${type ?? 'rdos'}.csv"`)
      .send(csvLines.join('\n'));
  });

  await app.listen({ port: PORT, host: '0.0.0.0' });
}

bootstrap().catch((err) => {
  console.error(err);
  process.exit(1);
});
