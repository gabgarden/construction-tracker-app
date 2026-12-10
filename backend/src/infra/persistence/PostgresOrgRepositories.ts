import { Pool } from 'pg';
import { AuditLog } from '../../domain/governance/AuditLog.js';
import { Company } from '../../domain/organization/Company.js';
import { Team } from '../../domain/organization/Team.js';
import {
  AuditLogRepository,
  CompanyRepository,
  TeamRepository,
} from '../../domain/ports/Repositories.js';

export class PostgresCompanyRepository implements CompanyRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Company | null> {
    const res = await this.pool.query('SELECT * FROM companies WHERE id = $1', [id]);
    if (res.rowCount === 0) return null;
    const r = res.rows[0];
    return Company.reconstitute({
      id: r.id,
      name: r.name,
      cnpj: r.cnpj,
      createdAt: new Date(r.created_at),
    });
  }

  async save(company: Company): Promise<void> {
    await this.pool.query(
      `INSERT INTO companies (id, name, cnpj, created_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, cnpj = EXCLUDED.cnpj`,
      [company.id, company.name, company.cnpj, company.createdAt]
    );
  }
}

export class PostgresTeamRepository implements TeamRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(companyId: string): Promise<Team[]> {
    const res = await this.pool.query(
      'SELECT * FROM teams WHERE company_id = $1 ORDER BY name ASC',
      [companyId]
    );
    const list: Team[] = [];
    for (const r of res.rows) {
      const mRes = await this.pool.query(
        'SELECT user_id FROM team_members WHERE team_id = $1',
        [r.id]
      );
      list.push(
        Team.reconstitute({
          id: r.id,
          companyId: r.company_id,
          name: r.name,
          memberIds: mRes.rows.map((m) => m.user_id),
          createdAt: new Date(r.created_at),
        })
      );
    }
    return list;
  }

  async findById(id: string, companyId: string): Promise<Team | null> {
    const res = await this.pool.query(
      'SELECT * FROM teams WHERE id = $1 AND company_id = $2',
      [id, companyId]
    );
    if (res.rowCount === 0) return null;
    const r = res.rows[0];
    const mRes = await this.pool.query(
      'SELECT user_id FROM team_members WHERE team_id = $1',
      [r.id]
    );
    return Team.reconstitute({
      id: r.id,
      companyId: r.company_id,
      name: r.name,
      memberIds: mRes.rows.map((m) => m.user_id),
      createdAt: new Date(r.created_at),
    });
  }

  async save(team: Team): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO teams (id, company_id, name, created_at)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`,
        [team.id, team.companyId, team.name, team.createdAt]
      );
      await client.query('DELETE FROM team_members WHERE team_id = $1', [team.id]);
      for (const uid of team.memberIds) {
        await client.query(
          'INSERT INTO team_members (team_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [team.id, uid]
        );
      }
      await client.query('COMMIT');
    } catch (e) {
      await client.query('ROLLBACK');
      throw e;
    } finally {
      client.release();
    }
  }

  async delete(id: string, companyId: string): Promise<void> {
    await this.pool.query('DELETE FROM teams WHERE id = $1 AND company_id = $2', [id, companyId]);
  }
}

export class PostgresAuditLogRepository implements AuditLogRepository {
  constructor(private readonly pool: Pool) {}

  async append(log: AuditLog): Promise<void> {
    const p = log.props;
    await this.pool.query(
      `INSERT INTO audit_logs
       (id, company_id, project_id, user_id, user_name, action, entity_type, entity_id, previous_value, new_value, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        p.id,
        p.companyId,
        p.projectId,
        p.userId,
        p.userName,
        p.action,
        p.entityType,
        p.entityId,
        p.previousValue ? JSON.stringify(p.previousValue) : null,
        p.newValue ? JSON.stringify(p.newValue) : null,
        p.createdAt,
      ]
    );
  }

  async findByCompany(
    companyId: string,
    filters?: { projectId?: string; entityType?: string; limit?: number }
  ): Promise<AuditLog[]> {
    const params: any[] = [companyId];
    let sql = 'SELECT * FROM audit_logs WHERE company_id = $1';
    if (filters?.projectId) {
      params.push(filters.projectId);
      sql += ` AND project_id = $${params.length}`;
    }
    if (filters?.entityType) {
      params.push(filters.entityType);
      sql += ` AND entity_type = $${params.length}`;
    }
    const limit = filters?.limit ?? 100;
    params.push(limit);
    sql += ` ORDER BY created_at DESC LIMIT $${params.length}`;

    const res = await this.pool.query(sql, params);
    return res.rows.map((r) =>
      AuditLog.create({
        id: r.id,
        companyId: r.company_id,
        projectId: r.project_id,
        userId: r.user_id,
        userName: r.user_name,
        action: r.action,
        entityType: r.entity_type,
        entityId: r.entity_id,
        previousValue: r.previous_value,
        newValue: r.new_value,
        createdAt: new Date(r.created_at),
      })
    );
  }
}
