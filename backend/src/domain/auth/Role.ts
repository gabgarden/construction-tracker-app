export type RoleName =
  | 'ADMIN'
  | 'ENGINEER'
  | 'MASTER_BUILDER'
  | 'INSPECTOR'
  | 'CLIENT';

export type Permission =
  | 'company:manage'
  | 'users:manage'
  | 'projects:create'
  | 'projects:edit'
  | 'projects:archive'
  | 'projects:view'
  | 'rdo:create'
  | 'rdo:edit'
  | 'rdo:approve'
  | 'rdo:view'
  | 'activities:manage'
  | 'occurrences:manage'
  | 'documents:manage'
  | 'audit:view';

export const ROLE_LABELS: Record<RoleName, string> = {
  ADMIN: 'Administrador',
  ENGINEER: 'Engenheiro',
  MASTER_BUILDER: 'Mestre de Obras',
  INSPECTOR: 'Fiscal',
  CLIENT: 'Cliente',
};

const ALL_PERMISSIONS: Permission[] = [
  'company:manage',
  'users:manage',
  'projects:create',
  'projects:edit',
  'projects:archive',
  'projects:view',
  'rdo:create',
  'rdo:edit',
  'rdo:approve',
  'rdo:view',
  'activities:manage',
  'occurrences:manage',
  'documents:manage',
  'audit:view',
];

export const ROLE_PERMISSIONS: Record<RoleName, ReadonlySet<Permission>> = {
  ADMIN: new Set(ALL_PERMISSIONS),
  ENGINEER: new Set([
    'projects:create',
    'projects:edit',
    'projects:view',
    'rdo:create',
    'rdo:edit',
    'rdo:approve',
    'rdo:view',
    'activities:manage',
    'occurrences:manage',
    'documents:manage',
    'audit:view',
  ]),
  MASTER_BUILDER: new Set([
    'projects:view',
    'rdo:create',
    'rdo:edit',
    'rdo:view',
    'activities:manage',
    'occurrences:manage',
    'documents:manage',
  ]),
  INSPECTOR: new Set([
    'projects:view',
    'rdo:approve',
    'rdo:view',
    'occurrences:manage',
    'audit:view',
  ]),
  CLIENT: new Set(['projects:view', 'rdo:view']),
};

export function hasPermission(role: RoleName, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false;
}
