import { Pool } from 'pg';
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

export class PostgresAttachmentRepository implements AttachmentRepository {
  constructor(private readonly pool: Pool) {}

  async findByCompany(
    companyId: string,
    filters?: { projectId?: string; entityType?: AttachmentEntityType; entityId?: string }
  ): Promise<Attachment[]> {
    const params: any[] = [companyId];
    let sql = 'SELECT * FROM attachments WHERE company_id = $1';
    if (filters?.projectId) {
      params.push(filters.projectId);
      sql += ` AND project_id = $${params.length}`;
    }
    if (filters?.entityType) {
      params.push(filters.entityType);
      sql += ` AND entity_type = $${params.length}`;
    }
    if (filters?.entityId) {
      params.push(filters.entityId);
      sql += ` AND entity_id = $${params.length}`;
    }
    sql += ' ORDER BY created_at DESC';
    const res = await this.pool.query(sql, params);
    return res.rows.map((r) => this.mapRow(r));
  }

  async findById(id: string, companyId: string): Promise<Attachment | null> {
    const res = await this.pool.query(
      'SELECT * FROM attachments WHERE id = $1 AND company_id = $2',
      [id, companyId]
    );
    if (res.rowCount === 0) return null;
    return this.mapRow(res.rows[0]);
  }

  async save(attachment: Attachment): Promise<void> {
    const p = attachment.props;
    await this.pool.query(
      `INSERT INTO attachments
       (id, company_id, project_id, entity_type, entity_id, media_type, category,
        file_name, mime_type, storage_key, caption, uploaded_by, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
      [
        p.id,
        p.companyId,
        p.projectId,
        p.entityType,
        p.entityId,
        p.mediaType,
        p.category,
        p.fileName,
        p.mimeType,
        p.storageKey,
        p.caption,
        p.uploadedBy,
        p.createdAt,
      ]
    );
  }

  async delete(id: string, companyId: string): Promise<void> {
    await this.pool.query('DELETE FROM attachments WHERE id = $1 AND company_id = $2', [
      id,
      companyId,
    ]);
  }

  private mapRow(r: Record<string, any>): Attachment {
    return Attachment.reconstitute({
      id: r.id,
      companyId: r.company_id,
      projectId: r.project_id,
      entityType: r.entity_type as AttachmentEntityType,
      entityId: r.entity_id,
      mediaType: r.media_type as AttachmentMediaType,
      category: r.category,
      fileName: r.file_name,
      mimeType: r.mime_type,
      storageKey: r.storage_key,
      caption: r.caption,
      uploadedBy: r.uploaded_by,
      createdAt: new Date(r.created_at),
    });
  }
}

export class PostgresCommentRepository implements CommentRepository {
  constructor(private readonly pool: Pool) {}

  async findByEntity(
    companyId: string,
    entityType: CommentEntityType,
    entityId: string
  ): Promise<Comment[]> {
    const res = await this.pool.query(
      `SELECT * FROM comments
       WHERE company_id = $1 AND entity_type = $2 AND entity_id = $3
       ORDER BY created_at ASC`,
      [companyId, entityType, entityId]
    );
    return res.rows.map((r) =>
      Comment.reconstitute({
        id: r.id,
        companyId: r.company_id,
        projectId: r.project_id,
        entityType: r.entity_type as CommentEntityType,
        entityId: r.entity_id,
        authorId: r.author_id,
        authorName: r.author_name,
        content: r.content,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async save(comment: Comment): Promise<void> {
    const p = comment.props;
    await this.pool.query(
      `INSERT INTO comments
       (id, company_id, project_id, entity_type, entity_id, author_id, author_name, content, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        p.id,
        p.companyId,
        p.projectId,
        p.entityType,
        p.entityId,
        p.authorId,
        p.authorName,
        p.content,
        p.createdAt,
      ]
    );
  }
}

export class PostgresNotificationRepository implements NotificationRepository {
  constructor(private readonly pool: Pool) {}

  async findByUser(userId: string, limit = 30): Promise<AppNotification[]> {
    const res = await this.pool.query(
      'SELECT * FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2',
      [userId, limit]
    );
    return res.rows.map((r) =>
      AppNotification.reconstitute({
        id: r.id,
        companyId: r.company_id,
        userId: r.user_id,
        title: r.title,
        message: r.message,
        linkSection: r.link_section,
        entityId: r.entity_id,
        isRead: r.is_read,
        createdAt: new Date(r.created_at),
      })
    );
  }

  async save(notification: AppNotification): Promise<void> {
    const p = notification.props;
    await this.pool.query(
      `INSERT INTO notifications
       (id, company_id, user_id, title, message, link_section, entity_id, is_read, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        p.id,
        p.companyId,
        p.userId,
        p.title,
        p.message,
        p.linkSection,
        p.entityId,
        p.isRead,
        p.createdAt,
      ]
    );
  }

  async markAsRead(id: string, userId: string): Promise<void> {
    await this.pool.query(
      'UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2',
      [id, userId]
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1', [userId]);
  }
}
