import { RoleName } from '../../domain/auth/Role.js';
import { User } from '../../domain/auth/User.js';
import { AuditLog } from '../../domain/governance/AuditLog.js';
import { Team } from '../../domain/organization/Team.js';
import { PasswordHasher } from '../../domain/ports/ExternalPorts.js';
import {
  AuditLogRepository,
  CompanyRepository,
  TeamRepository,
  UserRepository,
} from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { DomainValidationError, NotFoundError } from '../../domain/shared/DomainError.js';

export interface CompanyDTO {
  id: string;
  name: string;
  cnpj: string | null;
}

export interface UserSummaryDTO {
  id: string;
  name: string;
  email: string;
  role: RoleName;
  isActive: boolean;
  createdAt: string;
}

export interface TeamDTO {
  id: string;
  name: string;
  memberIds: string[];
}

export interface AuditLogDTO {
  id: string;
  projectId: string | null;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: string;
}

export class GetCompanyUseCase {
  constructor(private readonly companies: CompanyRepository) {}

  async execute(companyId: string): Promise<CompanyDTO> {
    const c = await this.companies.findById(companyId);
    if (!c) throw new NotFoundError('Company', companyId);
    return { id: c.id, name: c.name, cnpj: c.cnpj };
  }
}

export class UpdateCompanyUseCase {
  constructor(private readonly companies: CompanyRepository) {}

  async execute(input: { companyId: string; name: string; cnpj?: string | null }): Promise<CompanyDTO> {
    const c = await this.companies.findById(input.companyId);
    if (!c) throw new NotFoundError('Company', input.companyId);
    c.update(input.name, input.cnpj);
    await this.companies.save(c);
    return { id: c.id, name: c.name, cnpj: c.cnpj };
  }
}

export class ListCompanyUsersUseCase {
  constructor(private readonly users: UserRepository) {}

  async execute(companyId: string): Promise<UserSummaryDTO[]> {
    const list = await this.users.findByCompany(companyId);
    return list.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      createdAt: u.createdAt.toISOString(),
    }));
  }
}

export class CreateCompanyUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    actorId: string;
    actorName: string;
    name: string;
    email: string;
    password: string;
    role: RoleName;
  }): Promise<UserSummaryDTO> {
    if (!input.password || input.password.length < 6) {
      throw new DomainValidationError('Password must have at least 6 characters.');
    }
    const normalizedEmail = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(normalizedEmail);
    if (existing) {
      throw new DomainValidationError('An account with this email already exists.');
    }

    const now = this.clock.now();
    const user = User.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      name: input.name,
      email: normalizedEmail,
      passwordHash: await this.hasher.hash(input.password),
      role: input.role,
      asOfDate: now,
    });
    await this.users.save(user);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: null,
        userId: input.actorId,
        userName: input.actorName,
        action: 'USER_CREATED',
        entityType: 'User',
        entityId: user.id,
        previousValue: null,
        newValue: { name: user.name, email: user.email, role: user.role },
        createdAt: now,
      })
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

export class UpdateCompanyUserUseCase {
  constructor(
    private readonly users: UserRepository,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    actorId: string;
    actorName: string;
    userId: string;
    name: string;
    role: RoleName;
    isActive: boolean;
  }): Promise<UserSummaryDTO> {
    const user = await this.users.findById(input.userId);
    if (!user || user.companyId !== input.companyId) {
      throw new NotFoundError('User', input.userId);
    }

    const prev = { name: user.name, role: user.role, isActive: user.isActive };
    user.updateProfile(input.name, input.role);
    user.setActive(input.isActive);
    await this.users.save(user);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: null,
        userId: input.actorId,
        userName: input.actorName,
        action: 'USER_UPDATED',
        entityType: 'User',
        entityId: user.id,
        previousValue: prev,
        newValue: { name: user.name, role: user.role, isActive: user.isActive },
        createdAt: this.clock.now(),
      })
    );

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      createdAt: user.createdAt.toISOString(),
    };
  }
}

export class ListTeamsUseCase {
  constructor(private readonly teams: TeamRepository) {}

  async execute(companyId: string): Promise<TeamDTO[]> {
    const list = await this.teams.findByCompany(companyId);
    return list.map((t) => ({ id: t.id, name: t.name, memberIds: [...t.memberIds] }));
  }
}

export class SaveTeamUseCase {
  constructor(
    private readonly teams: TeamRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    companyId: string;
    id?: string;
    name: string;
    memberIds: string[];
  }): Promise<TeamDTO> {
    let team: Team;
    if (input.id) {
      const existing = await this.teams.findById(input.id, input.companyId);
      if (!existing) throw new NotFoundError('Team', input.id);
      existing.rename(input.name);
      existing.setMembers(input.memberIds);
      team = existing;
    } else {
      team = Team.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        name: input.name,
        memberIds: input.memberIds,
        asOfDate: this.clock.now(),
      });
    }
    await this.teams.save(team);
    return { id: team.id, name: team.name, memberIds: [...team.memberIds] };
  }
}

export class ListAuditLogsUseCase {
  constructor(private readonly auditLogs: AuditLogRepository) {}

  async execute(
    companyId: string,
    filters?: { projectId?: string; entityType?: string }
  ): Promise<AuditLogDTO[]> {
    const list = await this.auditLogs.findByCompany(companyId, filters);
    return list.map((l) => ({
      id: l.props.id,
      projectId: l.props.projectId,
      userId: l.props.userId,
      userName: l.props.userName,
      action: l.props.action,
      entityType: l.props.entityType,
      entityId: l.props.entityId,
      previousValue: l.props.previousValue,
      newValue: l.props.newValue,
      createdAt: l.props.createdAt.toISOString(),
    }));
  }
}
