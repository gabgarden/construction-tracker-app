import { RoleName } from '../../domain/auth/Role.js';
import { AuditLog } from '../../domain/governance/AuditLog.js';
import {
  AppNotification,
  Attachment,
  AttachmentEntityType,
  AttachmentMediaType,
  Comment,
  CommentEntityType,
} from '../../domain/governance/Collaboration.js';
import {
  AttachmentRepository,
  CommentRepository,
  NotificationRepository,
} from '../../domain/ports/CollaborationRepositories.js';
import { PhotoStoragePort } from '../../domain/ports/ExternalPorts.js';
import { AuditLogRepository, UserRepository } from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { NotFoundError } from '../../domain/shared/DomainError.js';

export class NotificationDispatcher {
  constructor(
    private readonly users: UserRepository,
    private readonly notifications: NotificationRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async notifyRoles(params: {
    companyId: string;
    roles: RoleName[];
    excludeUserId?: string;
    title: string;
    message: string;
    linkSection: string;
    entityId?: string | null;
  }): Promise<void> {
    const companyUsers = await this.users.findByCompany(params.companyId);
    const now = this.clock.now();
    for (const u of companyUsers) {
      if (!u.isActive) continue;
      if (params.excludeUserId && u.id === params.excludeUserId) continue;
      if (!params.roles.includes(u.role)) continue;
      await this.notifications.save(
        AppNotification.create({
          id: this.ids.nextId(),
          companyId: params.companyId,
          userId: u.id,
          title: params.title,
          message: params.message,
          linkSection: params.linkSection,
          entityId: params.entityId ?? null,
          asOfDate: now,
        })
      );
    }
  }

  async notifyUser(params: {
    companyId: string;
    userId: string;
    title: string;
    message: string;
    linkSection: string;
    entityId?: string | null;
  }): Promise<void> {
    await this.notifications.save(
      AppNotification.create({
        id: this.ids.nextId(),
        companyId: params.companyId,
        userId: params.userId,
        title: params.title,
        message: params.message,
        linkSection: params.linkSection,
        entityId: params.entityId ?? null,
        asOfDate: this.clock.now(),
      })
    );
  }
}

export class CollaborationUseCases {
  constructor(
    private readonly attachments: AttachmentRepository,
    private readonly comments: CommentRepository,
    private readonly notifications: NotificationRepository,
    private readonly storage: PhotoStoragePort,
    private readonly auditLogs: AuditLogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async listAttachments(
    companyId: string,
    filters?: { projectId?: string; entityType?: AttachmentEntityType; entityId?: string }
  ) {
    const list = await this.attachments.findByCompany(companyId, filters);
    return list.map((a) => ({
      ...a.props,
      url: `/api/photos/${encodeURIComponent(a.props.storageKey)}`,
      createdAt: a.props.createdAt.toISOString(),
    }));
  }

  async uploadAttachment(input: {
    companyId: string;
    projectId: string;
    entityType: AttachmentEntityType;
    entityId: string;
    category: string;
    fileName: string;
    mimeType: string;
    buffer: Buffer;
    caption?: string | null;
    uploadedBy: string;
  }) {
    const id = this.ids.nextId();
    const ext = input.fileName.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'bin';
    const storageKey = `att-${input.projectId}-${id}.${ext}`;
    await this.storage.save(storageKey, input.buffer, input.mimeType);

    const mediaType: AttachmentMediaType = input.mimeType.startsWith('image/')
      ? 'IMAGE'
      : input.mimeType.startsWith('video/')
        ? 'VIDEO'
        : 'DOCUMENT';

    const att = Attachment.create({
      id,
      companyId: input.companyId,
      projectId: input.projectId,
      entityType: input.entityType,
      entityId: input.entityId,
      mediaType,
      category: input.category,
      fileName: input.fileName,
      mimeType: input.mimeType,
      storageKey,
      caption: input.caption ?? null,
      uploadedBy: input.uploadedBy,
      asOfDate: this.clock.now(),
    });
    await this.attachments.save(att);

    return {
      ...att.props,
      url: `/api/photos/${encodeURIComponent(att.props.storageKey)}`,
      createdAt: att.props.createdAt.toISOString(),
    };
  }

  async deleteAttachment(input: {
    companyId: string;
    id: string;
    actorId: string;
    actorName: string;
  }) {
    const att = await this.attachments.findById(input.id, input.companyId);
    if (!att) throw new NotFoundError('Attachment', input.id);
    await this.attachments.delete(input.id, input.companyId);
    await this.storage.delete(att.props.storageKey);

    await this.auditLogs.append(
      AuditLog.create({
        id: this.ids.nextId(),
        companyId: input.companyId,
        projectId: att.props.projectId,
        userId: input.actorId,
        userName: input.actorName,
        action: 'ATTACHMENT_DELETED',
        entityType: 'Attachment',
        entityId: att.props.id,
        previousValue: { fileName: att.props.fileName },
        newValue: null,
        createdAt: this.clock.now(),
      })
    );
  }

  async listComments(
    companyId: string,
    entityType: CommentEntityType,
    entityId: string
  ) {
    const list = await this.comments.findByEntity(companyId, entityType, entityId);
    return list.map((c) => ({
      ...c.props,
      createdAt: c.props.createdAt.toISOString(),
    }));
  }

  async createComment(input: {
    companyId: string;
    projectId: string;
    entityType: CommentEntityType;
    entityId: string;
    authorId: string;
    authorName: string;
    content: string;
  }) {
    const comment = Comment.create({
      id: this.ids.nextId(),
      companyId: input.companyId,
      projectId: input.projectId,
      entityType: input.entityType,
      entityId: input.entityId,
      authorId: input.authorId,
      authorName: input.authorName,
      content: input.content,
      asOfDate: this.clock.now(),
    });
    await this.comments.save(comment);
    return {
      ...comment.props,
      createdAt: comment.props.createdAt.toISOString(),
    };
  }

  async listNotifications(userId: string) {
    const list = await this.notifications.findByUser(userId);
    return list.map((n) => ({
      ...n.props,
      createdAt: n.props.createdAt.toISOString(),
    }));
  }

  async markNotificationRead(id: string, userId: string) {
    await this.notifications.markAsRead(id, userId);
  }

  async markAllNotificationsRead(userId: string) {
    await this.notifications.markAllAsRead(userId);
  }
}
