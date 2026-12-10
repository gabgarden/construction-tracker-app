import { RoleName } from '../../domain/auth/Role.js';
import { AuditLog } from '../../domain/governance/AuditLog.js';
import {
  ConstructionProject,
  ProjectStatus,
} from '../../domain/project/ConstructionProject.js';
import { ProjectBudgetCalculator } from '../../domain/project/ProjectBudgetCalculator.js';
import { Room } from '../../domain/project/Room.js';
import {
  AuditLogRepository,
  ProjectRepository,
  StageRepository,
} from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { ConcurrencyException, NotFoundError } from '../../domain/shared/DomainError.js';
import { Money } from '../../domain/shared/Money.js';

export interface ProjectSummaryDTO {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  clientName: string | null;
  technicalLead: string | null;
  startDate: string | null;
  expectedEndDate: string | null;
  actualEndDate: string | null;
  plannedBudget: number | null;
  status: ProjectStatus;
  memberIds: string[];
  version: number;
  updatedAt: string;
  rooms: { id: string; name: string }[];
  budget: {
    totalEstimated: number;
    totalActualCompleted: number;
    totalEffective: number;
    stageCount: number;
    completedCount: number;
    byPhaseCategory: {
      groupId: string;
      estimatedTotal: number;
      actualTotal: number;
      stageCount: number;
      completedCount: number;
    }[];
    byRoom: {
      groupId: string;
      estimatedTotal: number;
      actualTotal: number;
      stageCount: number;
      completedCount: number;
    }[];
  };
}

export interface DashboardDTO {
  totalProjects: number;
  byStatus: Record<ProjectStatus, number>;
  totalStages: number;
  inProgressStages: number;
  completedStages: number;
  totalEstimatedBudget: number;
  totalEffectiveBudget: number;
  recentProjects: ProjectSummaryDTO[];
}

export interface CreateProjectInput {
  ownerId: string;
  actorName: string;
  companyId: string;
  name: string;
  code?: string | null;
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  clientName?: string | null;
  technicalLead?: string | null;
  startDate?: string | null;
  expectedEndDate?: string | null;
  plannedBudget?: number | null;
  status?: ProjectStatus;
}

export class CreateProjectUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: CreateProjectInput): Promise<{ id: string; name: string; version: number; rooms: { id: string; name: string }[] }> {
    const now = this.clock.now();
    const project = ConstructionProject.create({
      id: this.ids.nextId(),
      ownerId: input.ownerId,
      companyId: input.companyId,
      name: input.name,
      code: input.code,
      description: input.description,
      address: input.address,
      city: input.city,
      state: input.state,
      zipCode: input.zipCode,
      clientName: input.clientName,
      technicalLead: input.technicalLead,
      startDate: input.startDate ? new Date(input.startDate) : null,
      expectedEndDate: input.expectedEndDate ? new Date(input.expectedEndDate) : null,
      plannedBudget:
        input.plannedBudget !== undefined && input.plannedBudget !== null
          ? Money.fromDecimal(input.plannedBudget)
          : null,
      status: input.status,
      defaultRoomId: this.ids.nextId(),
      asOfDate: now,
    });

    await this.projects.save(project);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: project.id,
        userId: input.ownerId,
        userName: input.actorName,
        action: 'PROJECT_CREATED',
        entityType: 'ConstructionProject',
        entityId: project.id,
        previousValue: null,
        newValue: { name: project.name, status: project.status },
        createdAt: now,
      })
    );

    return {
      id: project.id,
      name: project.name,
      version: project.version,
      rooms: project.rooms.map((r) => ({ id: r.id, name: r.name })),
    };
  }
}

export class UpdateProjectUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    actorId: string;
    actorName: string;
    projectId: string;
    expectedVersion: number;
    name: string;
    code?: string | null;
    description?: string | null;
    address?: string | null;
    city?: string | null;
    state?: string | null;
    zipCode?: string | null;
    clientName?: string | null;
    technicalLead?: string | null;
    startDate?: string | null;
    expectedEndDate?: string | null;
    plannedBudget?: number | null;
    status?: ProjectStatus;
  }): Promise<void> {
    const project = await this.projects.findByIdInCompany(input.projectId, input.companyId);
    if (!project) throw new NotFoundError('ConstructionProject', input.projectId);
    if (project.version !== input.expectedVersion) {
      throw new ConcurrencyException('ConstructionProject', input.projectId);
    }

    const prev = { name: project.name, status: project.status };
    const now = this.clock.now();

    project.updateDetails(
      {
        name: input.name,
        code: input.code,
        description: input.description,
        address: input.address,
        city: input.city,
        state: input.state,
        zipCode: input.zipCode,
        clientName: input.clientName,
        technicalLead: input.technicalLead,
        startDate: input.startDate ? new Date(input.startDate) : null,
        expectedEndDate: input.expectedEndDate ? new Date(input.expectedEndDate) : null,
        plannedBudget:
          input.plannedBudget !== undefined && input.plannedBudget !== null
            ? Money.fromDecimal(input.plannedBudget)
            : null,
        status: input.status,
      },
      now
    );

    await this.projects.save(project, input.expectedVersion);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: project.id,
        userId: input.actorId,
        userName: input.actorName,
        action: 'PROJECT_UPDATED',
        entityType: 'ConstructionProject',
        entityId: project.id,
        previousValue: prev,
        newValue: { name: project.name, status: project.status },
        createdAt: now,
      })
    );
  }
}

export class UpdateProjectMembersUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    projectId: string;
    expectedVersion: number;
    memberIds: string[];
  }): Promise<void> {
    const project = await this.projects.findByIdInCompany(input.projectId, input.companyId);
    if (!project) throw new NotFoundError('ConstructionProject', input.projectId);
    if (project.version !== input.expectedVersion) {
      throw new ConcurrencyException('ConstructionProject', input.projectId);
    }

    project.setMembers(input.memberIds, this.clock.now());
    await this.projects.save(project, input.expectedVersion);
  }
}

export class ListProjectsUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository
  ) {}

  async execute(params: {
    userId: string;
    companyId: string;
    role: RoleName;
    includeArchived?: boolean;
  }): Promise<ProjectSummaryDTO[]> {
    const companyProjects = await this.projects.findByCompany(params.companyId);
    const ownerFallback =
      companyProjects.length === 0 ? await this.projects.findByOwner(params.userId) : [];

    const all = companyProjects.length > 0 ? companyProjects : ownerFallback;
    const visible = all.filter((p) => {
      if (!params.includeArchived && p.status === 'ARCHIVED') return false;
      if (params.role === 'CLIENT') {
        return p.memberIds.includes(params.userId);
      }
      return true;
    });

    const result: ProjectSummaryDTO[] = [];
    for (const p of visible) {
      const projectStages = await this.stages.findByProject(p.id);
      const calc = ProjectBudgetCalculator.calculate(projectStages);
      result.push({
        id: p.id,
        name: p.name,
        code: p.code,
        description: p.description,
        address: p.address,
        city: p.city,
        state: p.state,
        zipCode: p.zipCode,
        clientName: p.clientName,
        technicalLead: p.technicalLead,
        startDate: p.startDate ? p.startDate.toISOString() : null,
        expectedEndDate: p.expectedEndDate ? p.expectedEndDate.toISOString() : null,
        actualEndDate: p.actualEndDate ? p.actualEndDate.toISOString() : null,
        plannedBudget: p.plannedBudget ? p.plannedBudget.toDecimal() : null,
        status: p.status,
        memberIds: [...p.memberIds],
        version: p.version,
        updatedAt: p.updatedAt.toISOString(),
        rooms: p.rooms.map((r) => ({ id: r.id, name: r.name })),
        budget: {
          totalEstimated: calc.totalEstimated.toDecimal(),
          totalActualCompleted: calc.totalActualCompleted.toDecimal(),
          totalEffective: calc.totalEffective.toDecimal(),
          stageCount: calc.stageCount,
          completedCount: calc.completedCount,
          byPhaseCategory: calc.byPhaseCategory.map((g) => ({
            groupId: g.groupId,
            estimatedTotal: g.estimatedTotal.toDecimal(),
            actualTotal: g.actualTotal.toDecimal(),
            stageCount: g.stageCount,
            completedCount: g.completedCount,
          })),
          byRoom: calc.byRoom.map((g) => ({
            groupId: g.groupId,
            estimatedTotal: g.estimatedTotal.toDecimal(),
            actualTotal: g.actualTotal.toDecimal(),
            stageCount: g.stageCount,
            completedCount: g.completedCount,
          })),
        },
      });
    }
    return result;
  }
}

export class GetDashboardUseCase {
  constructor(
    private readonly listProjects: ListProjectsUseCase,
    private readonly stages: StageRepository
  ) {}

  async execute(params: {
    userId: string;
    companyId: string;
    role: RoleName;
    projectId?: string;
  }): Promise<DashboardDTO> {
    const allProjects = await this.listProjects.execute({
      userId: params.userId,
      companyId: params.companyId,
      role: params.role,
      includeArchived: false,
    });

    const filtered = params.projectId
      ? allProjects.filter((p) => p.id === params.projectId)
      : allProjects;

    const byStatus: Record<ProjectStatus, number> = {
      PLANNING: 0,
      NOT_STARTED: 0,
      IN_PROGRESS: 0,
      PAUSED: 0,
      COMPLETED: 0,
      CANCELLED: 0,
      ARCHIVED: 0,
    };

    let totalStages = 0;
    let inProgressStages = 0;
    let completedStages = 0;
    let totalEstimatedBudget = 0;
    let totalEffectiveBudget = 0;

    for (const p of filtered) {
      byStatus[p.status] = (byStatus[p.status] ?? 0) + 1;
      totalEstimatedBudget += p.budget.totalEstimated;
      totalEffectiveBudget += p.budget.totalEffective;

      const pStages = await this.stages.findByProject(p.id);
      totalStages += pStages.length;
      for (const s of pStages) {
        if (s.status === 'IN_PROGRESS') inProgressStages++;
        if (s.status === 'COMPLETED') completedStages++;
      }
    }

    return {
      totalProjects: filtered.length,
      byStatus,
      totalStages,
      inProgressStages,
      completedStages,
      totalEstimatedBudget,
      totalEffectiveBudget,
      recentProjects: filtered.slice(0, 5),
    };
  }
}

export class AddRoomUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    projectId: string;
    name: string;
    expectedVersion: number;
  }): Promise<{ id: string; name: string; projectVersion: number }> {
    const project = await this.projects.findByIdInCompany(input.projectId, input.companyId);
    if (!project) {
      throw new NotFoundError('ConstructionProject', input.projectId);
    }
    if (project.version !== input.expectedVersion) {
      throw new ConcurrencyException('ConstructionProject', input.projectId);
    }

    const now = this.clock.now();
    const room = Room.create({
      id: this.ids.nextId(),
      projectId: project.id,
      name: input.name,
      asOfDate: now,
    });
    project.addRoom(room, now);
    await this.projects.save(project, input.expectedVersion);

    return { id: room.id, name: room.name, projectVersion: input.expectedVersion + 1 };
  }
}
