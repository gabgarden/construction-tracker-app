import { Pool } from 'pg';
import { RoleName } from '../../domain/auth/Role.js';
import { User } from '../../domain/auth/User.js';
import { CatalogProduct } from '../../domain/catalog/CatalogProduct.js';
import { ItemKind, UnitOfMeasure } from '../../domain/catalog/UnitOfMeasure.js';
import { QuantityInputMode } from '../../domain/catalog/UnitConversionPolicy.js';
import {
  CatalogRepository,
  PhaseCategoryRepository,
  ProjectRepository,
  StageRepository,
  UserRepository,
} from '../../domain/ports/Repositories.js';
import { ConstructionProject, ProjectStatus } from '../../domain/project/ConstructionProject.js';
import { PhaseCategory } from '../../domain/project/PhaseCategory.js';
import { Room } from '../../domain/project/Room.js';
import { Stage, StageStatus } from '../../domain/project/Stage.js';
import { StageItem } from '../../domain/project/StageItem.js';
import { PhotoPhaseTag, StagePhoto } from '../../domain/project/StagePhoto.js';
import { ConcurrencyException } from '../../domain/shared/DomainError.js';
import { Money } from '../../domain/shared/Money.js';

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly pool: Pool) {}

  async findByEmail(email: string): Promise<User | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE email = $1', [email]);
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async findById(id: string): Promise<User | null> {
    const res = await this.pool.query('SELECT * FROM users WHERE id = $1', [id]);
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async findByCompany(companyId: string): Promise<User[]> {
    const res = await this.pool.query(
      'SELECT * FROM users WHERE company_id = $1 ORDER BY name ASC',
      [companyId]
    );
    return res.rows.map((r) => this.mapRow(r));
  }

  async save(user: User): Promise<void> {
    await this.pool.query(
      `INSERT INTO users (id, company_id, name, email, password_hash, role, is_active, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         company_id = EXCLUDED.company_id,
         name = EXCLUDED.name,
         email = EXCLUDED.email,
         role = EXCLUDED.role,
         is_active = EXCLUDED.is_active`,
      [
        user.id,
        user.companyId,
        user.name,
        user.email,
        user.passwordHash,
        user.role,
        user.isActive,
        user.createdAt,
      ]
    );
  }

  private mapRow(r: Record<string, any>): User {
    return User.reconstitute({
      id: r.id,
      companyId: r.company_id ?? null,
      name: r.name,
      email: r.email,
      passwordHash: r.password_hash,
      role: (r.role ?? 'ADMIN') as RoleName,
      isActive: r.is_active ?? true,
      createdAt: new Date(r.created_at),
    });
  }
}

export class PostgresPhaseCategoryRepository implements PhaseCategoryRepository {
  constructor(private readonly pool: Pool) {}

  async findByOwner(ownerId: string): Promise<PhaseCategory[]> {
    const res = await this.pool.query(
      'SELECT * FROM phase_categories WHERE owner_id = $1 ORDER BY display_order ASC, name ASC',
      [ownerId]
    );
    return res.rows.map((r) =>
      PhaseCategory.reconstitute({
        id: r.id,
        ownerId: r.owner_id,
        name: r.name,
        displayOrder: r.display_order,
        isDefault: r.is_default,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async findById(id: string, ownerId: string): Promise<PhaseCategory | null> {
    const res = await this.pool.query(
      'SELECT * FROM phase_categories WHERE id = $1 AND owner_id = $2',
      [id, ownerId]
    );
    if (res.rowCount === 0) return null;
    const r = res.rows[0];
    return PhaseCategory.reconstitute({
      id: r.id,
      ownerId: r.owner_id,
      name: r.name,
      displayOrder: r.display_order,
      isDefault: r.is_default,
      createdAt: new Date(r.created_at),
    });
  }

  async save(category: PhaseCategory): Promise<void> {
    await this.pool.query(
      `INSERT INTO phase_categories (id, owner_id, name, display_order, is_default, created_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, display_order = EXCLUDED.display_order`,
      [
        category.id,
        category.ownerId,
        category.name,
        category.displayOrder,
        category.isDefault,
        category.createdAt,
      ]
    );
  }

  async delete(id: string, ownerId: string): Promise<void> {
    await this.pool.query('DELETE FROM phase_categories WHERE id = $1 AND owner_id = $2', [
      id,
      ownerId,
    ]);
  }
}

export class PostgresProjectRepository implements ProjectRepository {
  constructor(private readonly pool: Pool) {}

  async findByOwner(ownerId: string): Promise<ConstructionProject[]> {
    const projRes = await this.pool.query(
      'SELECT * FROM projects WHERE owner_id = $1 ORDER BY created_at DESC',
      [ownerId]
    );
    return Promise.all(projRes.rows.map((r) => this.hydrateProject(r)));
  }

  async findByCompany(companyId: string): Promise<ConstructionProject[]> {
    const projRes = await this.pool.query(
      'SELECT * FROM projects WHERE company_id = $1 ORDER BY created_at DESC',
      [companyId]
    );
    return Promise.all(projRes.rows.map((r) => this.hydrateProject(r)));
  }

  async findById(id: string, ownerId: string): Promise<ConstructionProject | null> {
    const projRes = await this.pool.query(
      'SELECT * FROM projects WHERE id = $1 AND owner_id = $2',
      [id, ownerId]
    );
    if (projRes.rowCount === 0) return null;
    return this.hydrateProject(projRes.rows[0]);
  }

  async findByIdInCompany(id: string, companyId: string): Promise<ConstructionProject | null> {
    const projRes = await this.pool.query(
      'SELECT * FROM projects WHERE id = $1 AND (company_id = $2 OR owner_id IN (SELECT id FROM users WHERE company_id = $2))',
      [id, companyId]
    );
    if (projRes.rowCount === 0) return null;
    return this.hydrateProject(projRes.rows[0]);
  }

  private async hydrateProject(r: Record<string, any>): Promise<ConstructionProject> {
    const [roomsRes, membersRes] = await Promise.all([
      this.pool.query('SELECT * FROM rooms WHERE project_id = $1 ORDER BY created_at ASC', [r.id]),
      this.pool.query('SELECT user_id FROM project_members WHERE project_id = $1', [r.id]),
    ]);
    const rooms = roomsRes.rows.map((rm) =>
      Room.reconstitute({
        id: rm.id,
        projectId: rm.project_id,
        name: rm.name,
        createdAt: new Date(rm.created_at),
      })
    );
    const memberIds = membersRes.rows.map((m) => m.user_id as string);
    return ConstructionProject.reconstitute({
      id: r.id,
      ownerId: r.owner_id,
      companyId: r.company_id ?? null,
      name: r.name,
      code: r.code ?? null,
      description: r.description,
      address: r.address ?? null,
      city: r.city ?? null,
      state: r.state ?? null,
      zipCode: r.zip_code ?? null,
      clientName: r.client_name ?? null,
      technicalLead: r.technical_lead ?? null,
      startDate: r.start_date ? new Date(r.start_date) : null,
      expectedEndDate: r.expected_end_date ? new Date(r.expected_end_date) : null,
      actualEndDate: r.actual_end_date ? new Date(r.actual_end_date) : null,
      plannedBudget:
        r.planned_budget_cents !== null && r.planned_budget_cents !== undefined
          ? Money.fromCents(r.planned_budget_cents)
          : null,
      status: (r.status ?? 'PLANNING') as ProjectStatus,
      rooms,
      memberIds: memberIds.length > 0 ? memberIds : [r.owner_id],
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }

  async save(project: ConstructionProject, expectedVersion?: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (expectedVersion !== undefined) {
        const upd = await client.query(
          `UPDATE projects SET
             name = $1, code = $2, description = $3, address = $4, city = $5,
             state = $6, zip_code = $7, client_name = $8, technical_lead = $9,
             start_date = $10, expected_end_date = $11, actual_end_date = $12,
             planned_budget_cents = $13, status = $14,
             version = version + 1, updated_at = $15
           WHERE id = $16 AND version = $17`,
          [
            project.name,
            project.code,
            project.description,
            project.address,
            project.city,
            project.state,
            project.zipCode,
            project.clientName,
            project.technicalLead,
            project.startDate,
            project.expectedEndDate,
            project.actualEndDate,
            project.plannedBudget ? project.plannedBudget.cents : null,
            project.status,
            project.updatedAt,
            project.id,
            expectedVersion,
          ]
        );
        if (upd.rowCount === 0) {
          throw new ConcurrencyException('ConstructionProject', project.id);
        }
      } else {
        await client.query(
          `INSERT INTO projects
           (id, owner_id, company_id, name, code, description, address, city, state, zip_code,
            client_name, technical_lead, start_date, expected_end_date, actual_end_date,
            planned_budget_cents, status, version, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)`,
          [
            project.id,
            project.ownerId,
            project.companyId,
            project.name,
            project.code,
            project.description,
            project.address,
            project.city,
            project.state,
            project.zipCode,
            project.clientName,
            project.technicalLead,
            project.startDate,
            project.expectedEndDate,
            project.actualEndDate,
            project.plannedBudget ? project.plannedBudget.cents : null,
            project.status,
            project.version,
            project.createdAt,
            project.updatedAt,
          ]
        );
      }

      for (const room of project.rooms) {
        await client.query(
          `INSERT INTO rooms (id, project_id, name, created_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
          [room.id, room.projectId, room.name, room.createdAt]
        );
      }

      await client.query('DELETE FROM project_members WHERE project_id = $1', [project.id]);
      for (const uid of project.memberIds) {
        await client.query(
          'INSERT INTO project_members (project_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [project.id, uid]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(id: string, ownerId: string): Promise<void> {
    await this.pool.query('DELETE FROM projects WHERE id = $1 AND owner_id = $2', [id, ownerId]);
  }
}

export class PostgresStageRepository implements StageRepository {
  constructor(private readonly pool: Pool) {}

  async findByProject(projectId: string): Promise<Stage[]> {
    const res = await this.pool.query(
      'SELECT * FROM stages WHERE project_id = $1 ORDER BY created_at ASC',
      [projectId]
    );
    const list: Stage[] = [];
    for (const r of res.rows) {
      list.push(await this.hydrateStage(r));
    }
    return list;
  }

  async findById(id: string): Promise<Stage | null> {
    const res = await this.pool.query('SELECT * FROM stages WHERE id = $1', [id]);
    if (res.rowCount === 0) return null;
    return this.hydrateStage(res.rows[0]);
  }

  private async hydrateStage(r: Record<string, any>): Promise<Stage> {
    const itemsRes = await this.pool.query('SELECT * FROM stage_items WHERE stage_id = $1', [
      r.id,
    ]);
    const photosRes = await this.pool.query(
      'SELECT * FROM stage_photos WHERE stage_id = $1 ORDER BY created_at ASC',
      [r.id]
    );

    const items = itemsRes.rows.map((i) =>
      StageItem.reconstitute({
        id: i.id,
        catalogProductId: i.catalog_product_id,
        kind: i.kind as ItemKind,
        productName: i.product_name,
        purchaseUnit: i.purchase_unit as UnitOfMeasure,
        unitPriceSnapshot: Money.fromCents(i.unit_price_snapshot_cents),
        inputMode: i.input_mode as QuantityInputMode,
        inputQuantity: i.input_quantity,
        wasteMarginPercent: i.waste_margin_percent,
        calculatedQuantity: i.calculated_quantity,
        estimatedCost: Money.fromCents(i.estimated_cost_cents),
      })
    );

    const photos = photosRes.rows.map((p) =>
      StagePhoto.reconstitute({
        id: p.id,
        stageId: p.stage_id,
        storageKey: p.storage_key,
        phaseTag: p.phase_tag as PhotoPhaseTag,
        createdAt: new Date(p.created_at),
      })
    );

    return Stage.reconstitute({
      id: r.id,
      projectId: r.project_id,
      phaseCategoryId: r.phase_category_id,
      roomId: r.room_id,
      title: r.title,
      description: r.description,
      status: r.status as StageStatus,
      items,
      photos,
      actualCost: r.actual_cost_cents !== null ? Money.fromCents(r.actual_cost_cents) : null,
      varianceNotes: r.variance_notes,
      completedAt: r.completed_at ? new Date(r.completed_at) : null,
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }

  async save(stage: Stage, expectedVersion?: number): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      if (expectedVersion !== undefined) {
        const upd = await client.query(
          `UPDATE stages
           SET phase_category_id = $1, room_id = $2, title = $3, description = $4,
               status = $5, actual_cost_cents = $6, variance_notes = $7,
               completed_at = $8, version = version + 1, updated_at = $9
           WHERE id = $10 AND version = $11`,
          [
            stage.phaseCategoryId,
            stage.roomId,
            stage.title,
            stage.description,
            stage.status,
            stage.actualCost ? stage.actualCost.cents : null,
            stage.varianceNotes,
            stage.completedAt,
            stage.updatedAt,
            stage.id,
            expectedVersion,
          ]
        );
        if (upd.rowCount === 0) {
          throw new ConcurrencyException('Stage', stage.id);
        }
      } else {
        await client.query(
          `INSERT INTO stages
           (id, project_id, phase_category_id, room_id, title, description, status,
            actual_cost_cents, variance_notes, completed_at, version, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
          [
            stage.id,
            stage.projectId,
            stage.phaseCategoryId,
            stage.roomId,
            stage.title,
            stage.description,
            stage.status,
            stage.actualCost ? stage.actualCost.cents : null,
            stage.varianceNotes,
            stage.completedAt,
            stage.version,
            stage.createdAt,
            stage.updatedAt,
          ]
        );
      }

      await client.query('DELETE FROM stage_items WHERE stage_id = $1', [stage.id]);
      for (const item of stage.items) {
        await client.query(
          `INSERT INTO stage_items
           (id, stage_id, catalog_product_id, kind, product_name, purchase_unit,
            unit_price_snapshot_cents, input_mode, input_quantity, waste_margin_percent,
            calculated_quantity, estimated_cost_cents)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
          [
            item.id,
            stage.id,
            item.catalogProductId,
            item.kind,
            item.productName,
            item.purchaseUnit,
            item.unitPriceSnapshot.cents,
            item.inputMode,
            item.inputQuantity,
            item.wasteMarginPercent,
            item.calculatedQuantity,
            item.estimatedCost.cents,
          ]
        );
      }

      await client.query('DELETE FROM stage_photos WHERE stage_id = $1', [stage.id]);
      for (const photo of stage.photos) {
        await client.query(
          `INSERT INTO stage_photos (id, stage_id, storage_key, phase_tag, created_at)
           VALUES ($1, $2, $3, $4, $5)`,
          [photo.id, stage.id, photo.storageKey, photo.phaseTag, photo.createdAt]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async delete(id: string): Promise<void> {
    await this.pool.query('DELETE FROM stages WHERE id = $1', [id]);
  }
}

export class PostgresCatalogRepository implements CatalogRepository {
  constructor(private readonly pool: Pool) {}

  async findByOwner(ownerId: string, search?: string): Promise<CatalogProduct[]> {
    const res = search
      ? await this.pool.query(
          'SELECT * FROM catalog_products WHERE owner_id = $1 AND LOWER(name) LIKE $2 ORDER BY name ASC',
          [ownerId, `%${search.trim().toLowerCase()}%`]
        )
      : await this.pool.query(
          'SELECT * FROM catalog_products WHERE owner_id = $1 ORDER BY name ASC',
          [ownerId]
        );
    return res.rows.map((r) => this.mapRow(r));
  }

  async findById(id: string, ownerId: string): Promise<CatalogProduct | null> {
    const res = await this.pool.query(
      'SELECT * FROM catalog_products WHERE id = $1 AND owner_id = $2',
      [id, ownerId]
    );
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async save(product: CatalogProduct, expectedVersion?: number): Promise<void> {
    if (expectedVersion !== undefined) {
      const upd = await this.pool.query(
        `UPDATE catalog_products
         SET name = $1, kind = $2, purchase_unit = $3, unit_price_cents = $4,
             coverage_per_unit = $5, application_unit = $6, source_reference = $7,
             version = version + 1, updated_at = $8
         WHERE id = $9 AND owner_id = $10 AND version = $11`,
        [
          product.name,
          product.kind,
          product.purchaseUnit,
          product.unitPrice.cents,
          product.coveragePerUnit,
          product.applicationUnit,
          product.sourceReference,
          product.updatedAt,
          product.id,
          product.ownerId,
          expectedVersion,
        ]
      );
      if (upd.rowCount === 0) {
        throw new ConcurrencyException('CatalogProduct', product.id);
      }
    } else {
      await this.pool.query(
        `INSERT INTO catalog_products
         (id, owner_id, name, kind, purchase_unit, unit_price_cents, coverage_per_unit,
          application_unit, source_reference, version, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          product.id,
          product.ownerId,
          product.name,
          product.kind,
          product.purchaseUnit,
          product.unitPrice.cents,
          product.coveragePerUnit,
          product.applicationUnit,
          product.sourceReference,
          product.version,
          product.createdAt,
          product.updatedAt,
        ]
      );
    }
  }

  async delete(id: string, ownerId: string): Promise<void> {
    await this.pool.query('DELETE FROM catalog_products WHERE id = $1 AND owner_id = $2', [
      id,
      ownerId,
    ]);
  }

  private mapRow(r: Record<string, any>): CatalogProduct {
    return CatalogProduct.reconstitute({
      id: r.id,
      ownerId: r.owner_id,
      name: r.name,
      kind: r.kind as ItemKind,
      purchaseUnit: r.purchase_unit as UnitOfMeasure,
      unitPrice: Money.fromCents(r.unit_price_cents),
      coveragePerUnit: r.coverage_per_unit,
      applicationUnit: r.application_unit as UnitOfMeasure | null,
      sourceReference: r.source_reference,
      version: r.version,
      createdAt: new Date(r.created_at),
      updatedAt: new Date(r.updated_at),
    });
  }
}
