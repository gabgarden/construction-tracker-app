import { AuditLog } from '../../domain/governance/AuditLog.js';
import {
  Activity,
  ActivityPriority,
  ActivityStatus,
} from '../../domain/operations/Activity.js';
import {
  AttendanceRecord,
  Equipment,
  EquipmentCondition,
  Professional,
} from '../../domain/operations/EquipmentAndLabor.js';
import {
  MaterialMovement,
  MaterialStockBalance,
  MaterialStockCalculator,
  MovementType,
} from '../../domain/operations/MaterialMovement.js';
import {
  Occurrence,
  OccurrenceCategory,
  OccurrenceSeverity,
  OccurrenceStatus,
} from '../../domain/operations/Occurrence.js';
import {
  ActivityRepository,
  EquipmentRepository,
  LaborRepository,
  MaterialMovementRepository,
  OccurrenceRepository,
} from '../../domain/ports/OperationalRepositories.js';
import { AuditLogRepository } from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { ConcurrencyException, NotFoundError } from '../../domain/shared/DomainError.js';

export class OperationalUseCases {
  constructor(
    private readonly activities: ActivityRepository,
    private readonly equipments: EquipmentRepository,
    private readonly labor: LaborRepository,
    private readonly materials: MaterialMovementRepository,
    private readonly occurrences: OccurrenceRepository,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  // --- Activities ---
  async listActivities(companyId: string, projectId?: string) {
    const list = await this.activities.findByCompany(companyId, projectId);
    return list.map((a) => ({
      id: a.id,
      projectId: a.projectId,
      name: a.name,
      description: a.description,
      responsibleName: a.responsibleName,
      startDate: a.startDate?.toISOString() ?? null,
      dueDate: a.dueDate?.toISOString() ?? null,
      actualEndDate: a.actualEndDate?.toISOString() ?? null,
      percentComplete: a.percentComplete,
      status: a.status,
      priority: a.priority,
      version: a.version,
    }));
  }

  async createActivity(input: {
    companyId: string;
    projectId: string;
    name: string;
    description?: string | null;
    responsibleName?: string | null;
    startDate?: string | null;
    dueDate?: string | null;
    priority?: ActivityPriority;
  }) {
    const act = Activity.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId,
      name: input.name,
      description: input.description,
      responsibleName: input.responsibleName,
      startDate: input.startDate ? new Date(input.startDate) : null,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      priority: input.priority,
      asOfDate: this.clock.now(),
    });
    await this.activities.save(act);
    return { id: act.id, name: act.name, status: act.status, percentComplete: act.percentComplete };
  }

  async updateActivity(input: {
    companyId: string;
    id: string;
    expectedVersion: number;
    percentComplete: number;
    status?: ActivityStatus;
    responsibleName?: string | null;
    priority?: ActivityPriority;
  }) {
    const act = await this.activities.findById(input.id, input.companyId);
    if (!act) throw new NotFoundError('Activity', input.id);
    if (act.version !== input.expectedVersion) {
      throw new ConcurrencyException('Activity', input.id);
    }
    act.updateProgress(
      {
        percentComplete: input.percentComplete,
        status: input.status,
        responsibleName: input.responsibleName,
        priority: input.priority,
      },
      this.clock.now()
    );
    await this.activities.save(act, input.expectedVersion);
    return { id: act.id, status: act.status, percentComplete: act.percentComplete };
  }

  // --- Labor & Attendance ---
  async listProfessionals(companyId: string, projectId?: string) {
    const list = await this.labor.findProfessionals(companyId, projectId);
    return list.map((p) => p.props);
  }

  async createProfessional(input: {
    companyId: string;
    projectId?: string | null;
    name: string;
    jobFunction: string;
    contractor?: string | null;
  }) {
    const prof = Professional.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId ?? null,
      name: input.name,
      jobFunction: input.jobFunction,
      contractor: input.contractor ?? null,
      asOfDate: this.clock.now(),
    });
    await this.labor.saveProfessional(prof);
    return prof.props;
  }

  async listAttendance(projectId: string, referenceDate?: string) {
    return this.labor.findAttendance(projectId, referenceDate);
  }

  async recordAttendance(input: Omit<AttendanceRecord, 'id'>) {
    const rec: AttendanceRecord = { id: this.ids.nextId(), ...input };
    await this.labor.saveAttendance(rec);
    return rec;
  }

  // --- Equipments ---
  async listEquipments(companyId: string, projectId?: string) {
    const list = await this.equipments.findByCompany(companyId, projectId);
    return list.map((e) => e.props);
  }

  async createEquipment(input: {
    companyId: string;
    projectId?: string | null;
    name: string;
    code?: string | null;
    category: string;
    assetTag?: string | null;
    condition: EquipmentCondition;
    description?: string | null;
  }) {
    const eq = Equipment.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId ?? null,
      name: input.name,
      code: input.code ?? null,
      category: input.category,
      assetTag: input.assetTag ?? null,
      condition: input.condition,
      description: input.description ?? null,
      asOfDate: this.clock.now(),
    });
    await this.equipments.save(eq);
    return eq.props;
  }

  // --- Materials ---
  async listMaterialMovements(companyId: string, projectId?: string) {
    const list = await this.materials.findByCompany(companyId, projectId);
    return list.map((m) => ({
      ...m.props,
      movementDate: m.props.movementDate.toISOString(),
    }));
  }

  async getMaterialBalances(companyId: string, projectId?: string): Promise<MaterialStockBalance[]> {
    const list = await this.materials.findByCompany(companyId, projectId);
    return MaterialStockCalculator.calculate(list);
  }

  async recordMaterialMovement(input: {
    companyId: string;
    projectId: string;
    materialName: string;
    category: string;
    unit: string;
    movementType: MovementType;
    quantity: number;
    supplier?: string | null;
    responsibleName: string;
    movementDate?: string;
    notes?: string | null;
  }) {
    const now = this.clock.now();
    const mov = MaterialMovement.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId,
      materialName: input.materialName,
      category: input.category,
      unit: input.unit,
      movementType: input.movementType,
      quantity: input.quantity,
      supplier: input.supplier ?? null,
      responsibleName: input.responsibleName,
      movementDate: input.movementDate ? new Date(input.movementDate) : now,
      notes: input.notes ?? null,
      asOfDate: now,
    });
    await this.materials.save(mov);
    return mov.props;
  }

  // --- Occurrences ---
  async listOccurrences(companyId: string, projectId?: string) {
    const list = await this.occurrences.findByCompany(companyId, projectId);
    return list.map((o) => ({
      id: o.id,
      projectId: o.projectId,
      rdoId: o.rdoId,
      title: o.title,
      description: o.description,
      category: o.category,
      severity: o.severity,
      status: o.status,
      reportedBy: o.reportedBy,
      assignedTo: o.assignedTo,
      occurredAt: o.occurredAt.toISOString(),
      resolvedAt: o.resolvedAt?.toISOString() ?? null,
      version: o.version,
    }));
  }

  async createOccurrence(input: {
    companyId: string;
    projectId: string;
    rdoId?: string | null;
    title: string;
    description: string;
    category: OccurrenceCategory;
    severity: OccurrenceSeverity;
    actorId: string;
    reportedBy: string;
    assignedTo?: string | null;
  }) {
    const now = this.clock.now();
    const occ = Occurrence.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId,
      rdoId: input.rdoId,
      title: input.title,
      description: input.description,
      category: input.category,
      severity: input.severity,
      reportedBy: input.reportedBy,
      assignedTo: input.assignedTo,
      occurredAt: now,
      asOfDate: now,
    });
    await this.occurrences.save(occ);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: input.projectId,
        userId: input.actorId,
        userName: input.reportedBy,
        action: 'OCCURRENCE_CREATED',
        entityType: 'Occurrence',
        entityId: occ.id,
        previousValue: null,
        newValue: { title: occ.title, severity: occ.severity },
        createdAt: now,
      })
    );

    return { id: occ.id, title: occ.title, status: occ.status };
  }

  async updateOccurrenceStatus(input: {
    companyId: string;
    id: string;
    expectedVersion: number;
    status: OccurrenceStatus;
    assignedTo?: string | null;
  }) {
    const occ = await this.occurrences.findById(input.id, input.companyId);
    if (!occ) throw new NotFoundError('Occurrence', input.id);
    if (occ.version !== input.expectedVersion) {
      throw new ConcurrencyException('Occurrence', input.id);
    }
    occ.updateStatus(input.status, input.assignedTo ?? null, this.clock.now());
    await this.occurrences.save(occ, input.expectedVersion);
    return { id: occ.id, status: occ.status };
  }
}
