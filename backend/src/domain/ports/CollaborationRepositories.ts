import {
  AppNotification,
  Attachment,
  AttachmentEntityType,
  Comment,
  CommentEntityType,
} from '../governance/Collaboration.js';

export interface AttachmentRepository {
  findByCompany(
    companyId: string,
    filters?: { projectId?: string; entityType?: AttachmentEntityType; entityId?: string }
  ): Promise<Attachment[]>;
  findById(id: string, companyId: string): Promise<Attachment | null>;
  save(attachment: Attachment): Promise<void>;
  delete(id: string, companyId: string): Promise<void>;
}

export interface CommentRepository {
  findByEntity(
    companyId: string,
    entityType: CommentEntityType,
    entityId: string
  ): Promise<Comment[]>;
  save(comment: Comment): Promise<void>;
}

export interface NotificationRepository {
  findByUser(userId: string, limit?: number): Promise<AppNotification[]>;
  save(notification: AppNotification): Promise<void>;
  markAsRead(id: string, userId: string): Promise<void>;
  markAllAsRead(userId: string): Promise<void>;
}
