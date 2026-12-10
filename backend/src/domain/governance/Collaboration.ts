import { DomainValidationError } from '../shared/DomainError.js';

export type AttachmentEntityType = 'RDO' | 'ACTIVITY' | 'OCCURRENCE' | 'PROJECT';
export type AttachmentMediaType = 'IMAGE' | 'VIDEO' | 'DOCUMENT';

export interface AttachmentProps {
  id: string;
  companyId: string;
  projectId: string;
  entityType: AttachmentEntityType;
  entityId: string;
  mediaType: AttachmentMediaType;
  category: string;
  fileName: string;
  mimeType: string;
  storageKey: string;
  caption: string | null;
  uploadedBy: string;
  createdAt: Date;
}

export class Attachment {
  private constructor(public readonly props: AttachmentProps) {}

  static create(
    input: Omit<AttachmentProps, 'createdAt'> & { asOfDate: Date }
  ): Attachment {
    if (!input.fileName || !input.storageKey) {
      throw new DomainValidationError('File name and storage key are required.');
    }
    return new Attachment({
      ...input,
      category: input.category?.trim() || 'Geral',
      caption: input.caption?.trim() || null,
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: AttachmentProps): Attachment {
    return new Attachment(props);
  }
}

export type CommentEntityType = 'RDO' | 'OCCURRENCE' | 'ACTIVITY';

export interface CommentProps {
  id: string;
  companyId: string;
  projectId: string;
  entityType: CommentEntityType;
  entityId: string;
  authorId: string;
  authorName: string;
  content: string;
  createdAt: Date;
}

export class Comment {
  private constructor(public readonly props: CommentProps) {}

  static create(input: Omit<CommentProps, 'createdAt'> & { asOfDate: Date }): Comment {
    if (!input.content || input.content.trim().length < 1) {
      throw new DomainValidationError('Comment content cannot be empty.');
    }
    return new Comment({
      ...input,
      content: input.content.trim(),
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: CommentProps): Comment {
    return new Comment(props);
  }
}

export interface NotificationProps {
  id: string;
  companyId: string;
  userId: string;
  title: string;
  message: string;
  linkSection: string;
  entityId: string | null;
  isRead: boolean;
  createdAt: Date;
}

export class AppNotification {
  private constructor(public readonly props: NotificationProps) {}

  static create(
    input: Omit<NotificationProps, 'isRead' | 'createdAt'> & { asOfDate: Date }
  ): AppNotification {
    if (!input.title || !input.message) {
      throw new DomainValidationError('Notification title and message are required.');
    }
    return new AppNotification({
      ...input,
      isRead: false,
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: NotificationProps): AppNotification {
    return new AppNotification(props);
  }
}
