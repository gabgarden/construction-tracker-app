export interface AuditLogProps {
  id: string;
  companyId: string;
  projectId: string | null;
  userId: string;
  userName: string;
  action: string;
  entityType: string;
  entityId: string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  createdAt: Date;
}

export class AuditLog {
  private constructor(public readonly props: AuditLogProps) {}

  static create(props: AuditLogProps): AuditLog {
    return new AuditLog(props);
  }
}
