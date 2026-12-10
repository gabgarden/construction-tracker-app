import { httpRequest } from './httpClient';

export type UnitOfMeasure =
  | 'un'
  | 'm2'
  | 'm3'
  | 'kg'
  | 'saco'
  | 'lata'
  | 'caixa'
  | 'm'
  | 'diaria';

export type ItemKind = 'MATERIAL' | 'LABOR';
export type StageStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';
export type PhotoPhaseTag = 'BEFORE' | 'DURING' | 'AFTER' | 'REFERENCE';
export type RoleName = 'ADMIN' | 'ENGINEER' | 'MASTER_BUILDER' | 'INSPECTOR' | 'CLIENT';
export type ProjectStatus =
  | 'PLANNING'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ARCHIVED';

export interface AuthUser {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: RoleName;
}

export interface PhaseCategory {
  id: string;
  name: string;
  displayOrder: number;
  isDefault: boolean;
}

export interface BudgetGroupSummary {
  groupId: string;
  estimatedTotal: number;
  actualTotal: number;
  stageCount: number;
  completedCount: number;
}

export interface ProjectSummary {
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
    byPhaseCategory: BudgetGroupSummary[];
    byRoom: BudgetGroupSummary[];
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
  recentProjects: ProjectSummary[];
}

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

export interface StageItemDTO {
  id: string;
  catalogProductId: string | null;
  kind: ItemKind;
  productName: string;
  purchaseUnit: UnitOfMeasure;
  unitPriceSnapshot: number;
  inputMode: 'DIRECT' | 'AREA_MEASURE';
  inputQuantity: number;
  wasteMarginPercent: number;
  calculatedQuantity: number;
  estimatedCost: number;
}

export interface StageDTO {
  id: string;
  projectId: string;
  phaseCategoryId: string;
  roomId: string;
  title: string;
  description: string | null;
  status: StageStatus;
  estimatedTotal: number;
  actualCost: number | null;
  varianceNotes: string | null;
  completedAt: string | null;
  version: number;
  items: StageItemDTO[];
  photos: { id: string; url: string; phaseTag: PhotoPhaseTag; createdAt: string }[];
}

export interface CatalogProduct {
  id: string;
  name: string;
  kind: ItemKind;
  purchaseUnit: UnitOfMeasure;
  unitPrice: number;
  coveragePerUnit: number | null;
  applicationUnit: UnitOfMeasure | null;
  sourceReference: string | null;
  version: number;
}

export interface PriceEstimate {
  title: string;
  estimatedPrice: number;
  minPrice: number;
  maxPrice: number;
  suggestedUnit: UnitOfMeasure;
  suggestedKind: ItemKind;
  sourceName: string;
  sourceUrl: string | null;
}

export const authService = {
  me: () => httpRequest<AuthUser>('/api/auth/me'),
  login: (email: string, password: string) =>
    httpRequest<AuthUser>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  register: (name: string, email: string, password: string) =>
    httpRequest<AuthUser>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    }),
  logout: () => httpRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
};

export const categoryService = {
  list: () => httpRequest<PhaseCategory[]>('/api/phase-categories'),
  create: (name: string) =>
    httpRequest<PhaseCategory>('/api/phase-categories', {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),
};

export const projectService = {
  list: (includeArchived = false) =>
    httpRequest<ProjectSummary[]>(`/api/projects?includeArchived=${includeArchived}`),
  create: (payload: {
    name: string;
    code?: string;
    description?: string;
    address?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    clientName?: string;
    technicalLead?: string;
    startDate?: string;
    expectedEndDate?: string;
    plannedBudget?: number;
    status?: ProjectStatus;
  }) =>
    httpRequest('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (projectId: string, payload: Record<string, unknown>) =>
    httpRequest(`/api/projects/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  updateMembers: (projectId: string, expectedVersion: number, memberIds: string[]) =>
    httpRequest(`/api/projects/${projectId}/members`, {
      method: 'PUT',
      body: JSON.stringify({ expectedVersion, memberIds }),
    }),
  addRoom: (projectId: string, name: string, expectedVersion: number) =>
    httpRequest(`/api/projects/${projectId}/rooms`, {
      method: 'POST',
      body: JSON.stringify({ name, expectedVersion }),
    }),
};

export const dashboardService = {
  get: (projectId?: string) =>
    httpRequest<DashboardDTO>(
      projectId ? `/api/dashboard?projectId=${encodeURIComponent(projectId)}` : '/api/dashboard'
    ),
};

export const organizationService = {
  getCompany: () => httpRequest<CompanyDTO>('/api/company'),
  updateCompany: (name: string, cnpj?: string) =>
    httpRequest<CompanyDTO>('/api/company', {
      method: 'PUT',
      body: JSON.stringify({ name, cnpj }),
    }),
  listUsers: () => httpRequest<UserSummaryDTO[]>('/api/users'),
  createUser: (payload: { name: string; email: string; password: string; role: RoleName }) =>
    httpRequest<UserSummaryDTO>('/api/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateUser: (id: string, payload: { name: string; role: RoleName; isActive: boolean }) =>
    httpRequest<UserSummaryDTO>(`/api/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  listTeams: () => httpRequest<TeamDTO[]>('/api/teams'),
  saveTeam: (payload: { id?: string; name: string; memberIds: string[] }) =>
    httpRequest<TeamDTO>('/api/teams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listAuditLogs: (projectId?: string) =>
    httpRequest<AuditLogDTO[]>(
      projectId ? `/api/audit-logs?projectId=${encodeURIComponent(projectId)}` : '/api/audit-logs'
    ),
};

export const stageService = {
  listByProject: (projectId: string) => httpRequest<StageDTO[]>(`/api/projects/${projectId}/stages`),
  create: (
    projectId: string,
    payload: { phaseCategoryId: string; roomId: string; title: string; description?: string }
  ) =>
    httpRequest<StageDTO>(`/api/projects/${projectId}/stages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addItem: (stageId: string, payload: Record<string, unknown>) =>
    httpRequest<StageDTO>(`/api/stages/${stageId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  start: (stageId: string, expectedVersion: number) =>
    httpRequest<StageDTO>(`/api/stages/${stageId}/start`, {
      method: 'POST',
      body: JSON.stringify({ expectedVersion }),
    }),
  reopen: (stageId: string, expectedVersion: number) =>
    httpRequest<StageDTO>(`/api/stages/${stageId}/reopen`, {
      method: 'POST',
      body: JSON.stringify({ expectedVersion }),
    }),
  complete: (
    stageId: string,
    payload: {
      expectedVersion: number;
      usedEstimatedCost: boolean;
      actualCost?: number;
      varianceNotes?: string;
    }
  ) =>
    httpRequest<StageDTO>(`/api/stages/${stageId}/complete`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  uploadPhoto: (stageId: string, formData: FormData) =>
    httpRequest<StageDTO>(`/api/stages/${stageId}/photos`, {
      method: 'POST',
      body: formData,
    }),
};

export const catalogService = {
  list: (q?: string) =>
    httpRequest<CatalogProduct[]>(
      q ? `/api/catalog?q=${encodeURIComponent(q)}` : '/api/catalog'
    ),
  create: (payload: Omit<CatalogProduct, 'id' | 'version'>) =>
    httpRequest<CatalogProduct>('/api/catalog', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  lookupPrice: (q: string) =>
    httpRequest<PriceEstimate[]>(`/api/catalog/price-lookup?q=${encodeURIComponent(q)}`),
};
