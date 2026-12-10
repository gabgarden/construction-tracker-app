import { Pool } from 'pg';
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
  RdoRepository,
} from '../../domain/ports/OperationalRepositories.js';
import { Rdo, RdoStatus } from '../../domain/rdo/Rdo.js';
import { ConcurrencyException } from '../../domain/shared/DomainError.js';

export class PostgresActivityRepository implements ActivityRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(companyId: string, projectId?: string): Promise<Activity[]> {
    const res = projectId
      ? await this.pool.query(
          'SELECT * FROM activities WHERE company_id = $1 AND project_id = $2 ORDER BY created_at DESC',
          [companyId, projectId]
        )
      : await this.pool.query(
          'SELECT * FROM activities WHERE company_id = $1 ORDER BY created_at DESC',
          [companyId]
        );
    return res.rows.map((r) => this.mapRow(r));
  }

  async findById(id: string, companyId: string): Promise<Activity | null> {
    const res = await this.pool.query(
      'SELECT * FROM activities WHERE id = $1 AND company_id = $2',
      [id, companyId]
    );
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async save(activity: Activity, expectedVersion?: number): Promise<void> {
    if (expectedVersion !== undefined) {
      const upd = await this.pool.query(
        `UPDATE activities SET
           name = $1, description = $2, responsible_name = $3,
           percent_complete = $4, status = $5, priority = $6,
           actual_end_date = $7, version = version + 1, updated_at = $8
         WHERE id = $9 AND company_id = $10 AND version = $11`,
        [
          activity.name,
          activity.description,
          activity.responsibleName,
          activity.percentComplete,
          activity.status,
          activity.priority,
          activity.actualEndDate,
          activity.updatedAt,
          activity.id,
          activity.companyId,
          expectedVersion,
        ]
      );
      if (upd.rowCount === 0) throw new ConcurrencyException('Activity', activity.id);
    } else {
      await this.pool.query(
        `INSERT INTO activities
         (id, company_id, project_id, name, description, responsible_name, start_date, due_date,
          actual_end_date, percent_complete, status, priority, version, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
        [
          activity.id,
          activity.companyId,
          activity.projectId,
          activity.name,
          activity.description,
          activity.responsibleName,
          activity.startDate,
          activity.dueDate,
          activity.actualEndDate,
          activity.percentComplete,
          activity.status,
          activity.priority,
          activity.version,
          activity.createdAt,
          activity.updatedAt,
        ]
      );
    }
  }

  async delete(id: string, companyId: string): Promise<void> {
    await this.pool.query('DELETE FROM activities WHERE id = $1 AND company_id = $2', [
      id,
      companyId,
    ]);
  }

  private mapRow(r: Record<string, any>): Activity {
    return Activity.reconstitute({
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      name: r.name,
      description: r.description,
      responsibleName: r.responsible_name,
      startDate: r.start_date ? new Date(r.start_date) : null,
      dueDate: r.due_date ? new Date(r.due_date) : null,
      actualEndDate: r.actual_end_date ? new Date(r.actual_end_date) : null,
      percentComplete: r.percent_complete,
      status: r.status as ActivityStatus,
      priority: r.priority as ActivityPriority,
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }
}

export class PostgresEquipmentRepository implements EquipmentRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(companyId: string, projectId?: string): Promise<Equipment[]> {
    const res = projectId
      ? await this.pool.query(
          'SELECT * FROM equipments WHERE company_id = $1 AND (project_id = $2 OR project_id IS NULL) ORDER BY name ASC',
          [companyId, projectId]
        )
      : await this.pool.query(
          'SELECT * FROM equipments WHERE company_id = $1 ORDER BY name ASC',
          [companyId]
        );
    return res.rows.map((r) =>
      Equipment.reconstitute({
        id: r.id,
        companyId: r.company_id,
        projectId: r.project_id,
        name: r.name,
        code: r.code,
        category: r.category,
        assetTag: r.asset_tag,
        condition: r.condition as EquipmentCondition,
        description: r.description,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async save(equipment: Equipment): Promise<void> {
    const p = equipment.props;
    await this.pool.query(
      `INSERT INTO equipments (id, company_id, project_id, name, code, category, asset_tag, condition, description, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (id) DO UPDATE SET
         project_id = EXCLUDED.project_id, name = EXCLUDED.name, condition = EXCLUDED.condition, description = EXCLUDED.description`,
      [p.id, p.companyId, p.projectId, p.name, p.code, p.category, p.assetTag, p.condition, p.description, p.createdAt]
    );
  }
}

export class PostgresLaborRepository implements LaborRepository {
  constructor(private readonly pool: Pool) {}

  async findProfessionals(companyId: string, projectId?: string): Promise<Professional[]> {
    const res = projectId
      ? await this.pool.query(
          'SELECT * FROM professionals WHERE company_id = $1 AND (project_id = $2 OR project_id IS NULL) ORDER BY name ASC',
          [companyId, projectId]
        )
      : await this.pool.query(
          'SELECT * FROM professionals WHERE company_id = $1 ORDER BY name ASC',
          [companyId]
        );
    return res.rows.map((r) =>
      Professional.reconstitute({
        id: r.id,
        companyId: r.company_id,
        projectId: r.project_id,
        name: r.name,
        jobFunction: r.job_function,
        contractor: r.contractor,
        isActive: r.is_active,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async saveProfessional(prof: Professional): Promise<void> {
    const p = prof.props;
    await this.pool.query(
      `INSERT INTO professionals (id, company_id, project_id, name, job_function, contractor, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, job_function = EXCLUDED.job_function, is_active = EXCLUDED.is_active`,
      [p.id, p.companyId, p.projectId, p.name, p.jobFunction, p.contractor, p.isActive, p.createdAt]
    );
  }

  async findAttendance(projectId: string, referenceDate?: string): Promise<AttendanceRecord[]> {
    const res = referenceDate
      ? await this.pool.query(
          'SELECT * FROM attendance_records WHERE project_id = $1 AND reference_date = $2 ORDER BY professional_name ASC',
          [projectId, referenceDate]
        )
      : await this.pool.query(
          'SELECT * FROM attendance_records WHERE project_id = $1 ORDER BY reference_date DESC LIMIT 100',
          [projectId]
        );
    return res.rows.map((r) => ({
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      professionalId: r.professional_id,
      professionalName: r.professional_name,
      jobFunction: r.job_function,
      referenceDate: r.reference_date,
      present: r.present,
      notes: r.notes,
    }));
  }

  async saveAttendance(record: AttendanceRecord): Promise<void> {
    await this.pool.query(
      `INSERT INTO attendance_records
       (id, company_id, project_id, professional_id, professional_name, job_function, reference_date, present, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        record.id,
        record.companyId,
        record.projectId,
        record.professionalId,
        record.professionalName,
        record.jobFunction,
        record.referenceDate,
        record.present,
        record.notes,
      ]
    );
  }
}

export class PostgresMaterialMovementRepository implements MaterialMovementRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(companyId: string, projectId?: string): Promise<MaterialMovement[]> {
    const res = projectId
      ? await this.pool.query(
          'SELECT * FROM material_movements WHERE company_id = $1 AND project_id = $2 ORDER BY movement_date DESC',
          [companyId, projectId]
        )
      : await this.pool.query(
          'SELECT * FROM material_movements WHERE company_id = $1 ORDER BY movement_date DESC',
          [companyId]
        );
    return res.rows.map((r) =>
      MaterialMovement.reconstitute({
        id: r.id,
        companyId: r.company_id,
        projectId: r.project_id,
        materialName: r.material_name,
        category: r.category,
        unit: r.unit,
        movementType: r.movement_type as MovementType,
        quantity: r.quantity,
        supplier: r.supplier,
        responsibleName: r.responsible_name,
        movementDate: new Date(r.movement_date),
        notes: r.notes,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async save(movement: MaterialMovement): Promise<void> {
    const p = movement.props;
    await this.pool.query(
      `INSERT INTO material_movements
       (id, company_id, project_id, material_name, category, unit, movement_type, quantity,
        supplier, responsible_name, movement_date, notes, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        p.id,
        p.companyId,
        p.projectId,
        p.materialName,
        p.category,
        p.unit,
        p.movementType,
        p.quantity,
        p.supplier,
        p.responsibleName,
        p.movementDate,
        p.notes,
        p.createdAt,
      ]
    );
  }
}

export class PostgresOccurrenceRepository implements OccurrenceRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(companyId: string, projectId?: string): Promise<Occurrence[]> {
    const res = projectId
      ? await this.pool.query(
          'SELECT * FROM occurrences WHERE company_id = $1 AND project_id = $2 ORDER BY occurred_at DESC',
          [companyId, projectId]
        )
      : await this.pool.query(
          'SELECT * FROM occurrences WHERE company_id = $1 ORDER BY occurred_at DESC',
          [companyId]
        );
    return res.rows.map((r) => this.mapRow(r));
  }

  async findById(id: string, companyId: string): Promise<Occurrence | null> {
    const res = await this.pool.query(
      'SELECT * FROM occurrences WHERE id = $1 AND company_id = $2',
      [id, companyId]
    );
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async save(occ: Occurrence, expectedVersion?: number): Promise<void> {
    if (expectedVersion !== undefined) {
      const upd = await this.pool.query(
        `UPDATE occurrences SET
           status = $1, assigned_to = $2, resolved_at = $3, version = version + 1, updated_at = $4
         WHERE id = $5 AND company_id = $6 AND version = $7`,
        [occ.status, occ.assignedTo, occ.resolvedAt, occ.updatedAt, occ.id, occ.companyId, expectedVersion]
      );
      if (upd.rowCount === 0) throw new ConcurrencyException('Occurrence', occ.id);
    } else {
      await this.pool.query(
        `INSERT INTO occurrences
         (id, company_id, project_id, rdo_id, title, description, category, severity, status,
          reported_by, assigned_to, occurred_at, resolved_at, version, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          occ.id,
          occ.companyId,
          occ.projectId,
          occ.rdoId,
          occ.title,
          occ.description,
          occ.category,
          occ.severity,
          occ.status,
          occ.reportedBy,
          occ.assignedTo,
          occ.occurredAt,
          occ.resolvedAt,
          occ.version,
          occ.createdAt,
          occ.updatedAt,
        ]
      );
    }
  }

  private mapRow(r: Record<string, any>): Occurrence {
    return Occurrence.reconstitute({
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      rdoId: r.rdo_id,
      title: r.title,
      description: r.description,
      category: r.category as OccurrenceCategory,
      severity: r.severity as OccurrenceSeverity,
      status: r.status as OccurrenceStatus,
      reportedBy: r.reported_by,
      assignedTo: r.assigned_to,
      occurredAt: new Date(r.occurred_at),
      resolvedAt: r.resolved_at ? new Date(r.resolved_at) : null,
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }
}

export class PostgresRdoRepository implements RdoRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(
    companyId: string,
    filters?: { projectId?: string; status?: string; search?: string }
  ): Promise<Rdo[]> {
    const params: any[] = [companyId];
    let sql = 'SELECT * FROM rdos WHERE company_id = $1';
    if (filters?.projectId) {
      params.push(filters.projectId);
      sql += ` AND project_id = $${params.length}`;
    }
    if (filters?.status) {
      params.push(filters.status);
      sql += ` AND status = $${params.length}`;
    }
    if (filters?.search) {
      params.push(`%${filters.search.trim().toLowerCase()}%`);
      sql += ` AND (LOWER(author_name) LIKE $${params.length} OR LOWER(COALESCE(general_notes, '')) LIKE $${params.length} OR reference_date LIKE $${params.length})`;
    }
    sql += ' ORDER BY reference_date DESC, report_number DESC';
    const res = await this.pool.query(sql, params);
    return res.rows.map((r) => this.mapRow(r));
  }

  async findById(id: string, companyId: string): Promise<Rdo | null> {
    const res = await this.pool.query(
      'SELECT * FROM rdos WHERE id = $1 AND company_id = $2',
      [id, companyId]
    );
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async nextReportNumber(projectId: string): Promise<number> {
    const res = await this.pool.query(
      'SELECT COALESCE(MAX(report_number), 0) + 1 AS next_num FROM rdos WHERE project_id = $1',
      [projectId]
    );
    return Number(res.rows[0].next_num);
  }

  async save(rdo: Rdo, expectedVersion?: number): Promise<void> {
    if (expectedVersion !== undefined) {
      const upd = await this.pool.query(
        `UPDATE rdos SET
           status = $1, weather = $2, work_hours = $3,
           labor_entries = $4, equipment_entries = $5, activity_entries = $6,
           general_notes = $7, approved_by = $8, approved_at = $9,
           rejection_reason = $10, version = version + 1, updated_at = $11
         WHERE id = $12 AND company_id = $13 AND version = $14`,
        [
          rdo.status,
          JSON.stringify(rdo.weather),
          JSON.stringify(rdo.workHours),
          JSON.stringify(rdo.laborEntries),
          JSON.stringify(rdo.equipmentEntries),
          JSON.stringify(rdo.activityEntries),
          rdo.generalNotes,
          rdo.approvedBy,
          rdo.approvedAt,
          rdo.rejectionReason,
          rdo.updatedAt,
          rdo.id,
          rdo.companyId,
          expectedVersion,
        ]
      );
      if (upd.rowCount === 0) throw new ConcurrencyException('Rdo', rdo.id);
    } else {
      await this.pool.query(
        `INSERT INTO rdos
         (id, company_id, project_id, report_number, reference_date, author_id, author_name,
          status, weather, work_hours, labor_entries, equipment_entries, activity_entries,
          general_notes, approved_by, approved_at, rejection_reason, version, created_at, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)`,
        [
          rdo.id,
          rdo.companyId,
          rdo.projectId,
          rdo.reportNumber,
          rdo.referenceDate,
          rdo.authorId,
          rdo.authorName,
          rdo.status,
          JSON.stringify(rdo.weather),
          JSON.stringify(rdo.workHours),
          JSON.stringify(rdo.laborEntries),
          JSON.stringify(rdo.equipmentEntries),
          JSON.stringify(rdo.activityEntries),
          rdo.generalNotes,
          rdo.approvedBy,
          rdo.approvedAt,
          rdo.rejectionReason,
          rdo.version,
          rdo.createdAt,
          rdo.updatedAt,
        ]
      );
    }
  }

  private mapRow(r: Record<string, any>): Rdo {
    return Rdo.reconstitute({
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      reportNumber: r.report_number,
      referenceDate: r.reference_date,
      authorId: r.author_id,
      authorName: r.author_name,
      status: r.status as RdoStatus,
      weather: r.weather,
      workHours: r.work_hours,
      laborEntries: r.labor_entries ?? [],
      equipmentEntries: r.equipment_entries ?? [],
      activityEntries: r.activity_entries ?? [],
      generalNotes: r.general_notes,
      approvedBy: r.approved_by,
      approvedAt: r.approved_at ? new Date(r.approved_at) : null,
      rejectionReason: r.rejection_reason,
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }
}
