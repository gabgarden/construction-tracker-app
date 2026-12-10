import { AuditLog } from '../../domain/governance/AuditLog.js';
import { RdoRepository } from '../../domain/ports/OperationalRepositories.js';
import { AuditLogRepository } from '../../domain/ports/Repositories.js';
import {
  Rdo,
  RdoActivityEntry,
  RdoEquipmentEntry,
  RdoLaborEntry,
  RdoStatus,
  RdoWeather,
  RdoWorkHours,
} from '../../domain/rdo/Rdo.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { ConcurrencyException, NotFoundError } from '../../domain/shared/DomainError.js';

export interface RdoDTO {
  id: string;
  projectId: string;
  reportNumber: number;
  referenceDate: string;
  authorId: string;
  authorName: string;
  status: RdoStatus;
  weather: RdoWeather;
  workHours: RdoWorkHours;
  laborEntries: readonly RdoLaborEntry[];
  equipmentEntries: readonly RdoEquipmentEntry[];
  activityEntries: readonly RdoActivityEntry[];
  generalNotes: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

function toRdoDTO(r: Rdo): RdoDTO {
  return {
    id: r.id,
    projectId: r.projectId,
    reportNumber: r.reportNumber,
    referenceDate: r.referenceDate,
    authorId: r.authorId,
    authorName: r.authorName,
    status: r.status,
    weather: r.weather,
    workHours: r.workHours,
    laborEntries: r.laborEntries,
    equipmentEntries: r.equipmentEntries,
    activityEntries: r.activityEntries,
    generalNotes: r.generalNotes,
    approvedBy: r.approvedBy,
    approvedAt: r.approvedAt ? r.approvedAt.toISOString() : null,
    rejectionReason: r.rejectionReason,
    version: r.version,
    createdAt: r.createdAt.toISOString(),
    updatedAt: r.updatedAt.toISOString(),
  };
}

export class RdoUseCases {
  constructor(
    private readonly rdos: RdoRepository,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async list(
    companyId: string,
    filters?: { projectId?: string; status?: string; search?: string }
  ): Promise<RdoDTO[]> {
    const list = await this.rdos.findByCompany(companyId, filters);
    return list.map(toRdoDTO);
  }

  async create(input: {
    companyId: string;
    projectId: string;
    referenceDate: string;
    authorId: string;
    authorName: string;
    weather: RdoWeather;
    workHours: RdoWorkHours;
    laborEntries: RdoLaborEntry[];
    equipmentEntries: RdoEquipmentEntry[];
    activityEntries: RdoActivityEntry[];
    generalNotes?: string | null;
  }): Promise<RdoDTO> {
    const now = this.clock.now();
    const reportNumber = await this.rdos.nextReportNumber(input.projectId);
    const rdo = Rdo.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId,
      reportNumber,
      referenceDate: input.referenceDate,
      authorId: input.authorId,
      authorName: input.authorName,
      weather: input.weather,
      workHours: input.workHours,
      laborEntries: input.laborEntries,
      equipmentEntries: input.equipmentEntries,
      activityEntries: input.activityEntries,
      generalNotes: input.generalNotes,
      asOfDate: now,
    });

    await this.rdos.save(rdo);
    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: input.projectId,
        userId: input.authorId,
        userName: input.authorName,
        action: 'RDO_CREATED',
        entityType: 'Rdo',
        entityId: rdo.id,
        previousValue: null,
        newValue: { reportNumber: rdo.reportNumber, referenceDate: rdo.referenceDate },
        createdAt: now,
      })
    );
    return toRdoDTO(rdo);
  }

  async update(input: {
    companyId: string;
    id: string;
    expectedVersion: number;
    weather: RdoWeather;
    workHours: RdoWorkHours;
    laborEntries: RdoLaborEntry[];
    equipmentEntries: RdoEquipmentEntry[];
    activityEntries: RdoActivityEntry[];
    generalNotes?: string | null;
  }): Promise<RdoDTO> {
    const rdo = await this.rdos.findById(input.id, input.companyId);
    if (!rdo) throw new NotFoundError('Rdo', input.id);
    if (rdo.version !== input.expectedVersion) throw new ConcurrencyException('Rdo', input.id);

    rdo.updateContent(
      {
        weather: input.weather,
        workHours: input.workHours,
        laborEntries: input.laborEntries,
        equipmentEntries: input.equipmentEntries,
        activityEntries: input.activityEntries,
        generalNotes: input.generalNotes ?? null,
      },
      this.clock.now()
    );

    await this.rdos.save(rdo, input.expectedVersion);
    const updated = await this.rdos.findById(rdo.id, input.companyId);
    return toRdoDTO(updated ?? rdo);
  }

  async submit(input: { companyId: string; id: string; expectedVersion: number }): Promise<RdoDTO> {
    const rdo = await this.rdos.findById(input.id, input.companyId);
    if (!rdo) throw new NotFoundError('Rdo', input.id);
    if (rdo.version !== input.expectedVersion) throw new ConcurrencyException('Rdo', input.id);

    rdo.submitForApproval(this.clock.now());
    await this.rdos.save(rdo, input.expectedVersion);
    const updated = await this.rdos.findById(rdo.id, input.companyId);
    return toRdoDTO(updated ?? rdo);
  }

  async approve(input: {
    companyId: string;
    id: string;
    expectedVersion: number;
    actorId: string;
    actorName: string;
  }): Promise<RdoDTO> {
    const rdo = await this.rdos.findById(input.id, input.companyId);
    if (!rdo) throw new NotFoundError('Rdo', input.id);
    if (rdo.version !== input.expectedVersion) throw new ConcurrencyException('Rdo', input.id);

    const now = this.clock.now();
    rdo.approve(input.actorName, now);
    await this.rdos.save(rdo, input.expectedVersion);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: rdo.projectId,
        userId: input.actorId,
        userName: input.actorName,
        action: 'RDO_APPROVED',
        entityType: 'Rdo',
        entityId: rdo.id,
        previousValue: { status: 'PENDING_APPROVAL' },
        newValue: { status: 'APPROVED' },
        createdAt: now,
      })
    );

    const updated = await this.rdos.findById(rdo.id, input.companyId);
    return toRdoDTO(updated ?? rdo);
  }

  async reject(input: {
    companyId: string;
    id: string;
    expectedVersion: number;
    actorId: string;
    actorName: string;
    reason: string;
  }): Promise<RdoDTO> {
    const rdo = await this.rdos.findById(input.id, input.companyId);
    if (!rdo) throw new NotFoundError('Rdo', input.id);
    if (rdo.version !== input.expectedVersion) throw new ConcurrencyException('Rdo', input.id);

    const now = this.clock.now();
    rdo.reject(input.actorName, input.reason, now);
    await this.rdos.save(rdo, input.expectedVersion);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: rdo.projectId,
        userId: input.actorId,
        userName: input.actorName,
        action: 'RDO_REJECTED',
        entityType: 'Rdo',
        entityId: rdo.id,
        previousValue: { status: 'PENDING_APPROVAL' },
        newValue: { status: 'REJECTED', reason: input.reason },
        createdAt: now,
      })
    );

    const updated = await this.rdos.findById(rdo.id, input.companyId);
    return toRdoDTO(updated ?? rdo);
  }
}
