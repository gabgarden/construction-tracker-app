import { User } from '../auth/User.js';
import { CatalogProduct } from '../catalog/CatalogProduct.js';
import { AuditLog } from '../governance/AuditLog.js';
import { Company } from '../organization/Company.js';
import { Team } from '../organization/Team.js';
import { ConstructionProject } from '../project/ConstructionProject.js';
import { PhaseCategory } from '../project/PhaseCategory.js';
import { Stage } from '../project/Stage.js';

export interface CompanyRepository {
  findById(id: string): Promise<Company | null>;
  save(company: Company): Promise<void>;
}

export interface TeamRepository {
  findByCompany(companyId: string): Promise<Team[]>;
  findById(id: string, companyId: string): Promise<Team | null>;
  save(team: Team): Promise<void>;
  delete(id: string, companyId: string): Promise<void>;
}

export interface AuditLogRepository {
  append(log: AuditLog): Promise<void>;
  findByCompany(
    companyId: string,
    filters?: { projectId?: string; entityType?: string; limit?: number }
  ): Promise<AuditLog[]>;
}

export interface UserRepository {
  findByEmail(email: string): Promise<User | null>;
  findById(id: string): Promise<User | null>;
  findByCompany(companyId: string): Promise<User[]>;
  save(user: User): Promise<void>;
}

export interface PhaseCategoryRepository {
  findByOwner(ownerId: string): Promise<PhaseCategory[]>;
  findById(id: string, ownerId: string): Promise<PhaseCategory | null>;
  save(category: PhaseCategory): Promise<void>;
  delete(id: string, ownerId: string): Promise<void>;
}

export interface ProjectRepository {
  findByOwner(ownerId: string): Promise<ConstructionProject[]>;
  findByCompany(companyId: string): Promise<ConstructionProject[]>;
  findById(id: string, ownerId: string): Promise<ConstructionProject | null>;
  findByIdInCompany(id: string, companyId: string): Promise<ConstructionProject | null>;
  save(project: ConstructionProject, expectedVersion?: number): Promise<void>;
  delete(id: string, ownerId: string): Promise<void>;
}

export interface StageRepository {
  findByProject(projectId: string): Promise<Stage[]>;
  findById(id: string): Promise<Stage | null>;
  save(stage: Stage, expectedVersion?: number): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface CatalogRepository {
  findByOwner(ownerId: string, search?: string): Promise<CatalogProduct[]>;
  findById(id: string, ownerId: string): Promise<CatalogProduct | null>;
  save(product: CatalogProduct, expectedVersion?: number): Promise<void>;
  delete(id: string, ownerId: string): Promise<void>;
}
