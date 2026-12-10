import { describe, expect, it } from 'vitest';
import {
  AppNotification,
  Attachment,
  Comment,
} from '../../src/domain/governance/Collaboration.js';
import { DomainValidationError } from '../../src/domain/shared/DomainError.js';

const fixedDate = new Date('2026-12-10T16:00:00Z');

describe('Fase 3 & 4 Domain: Attachments, Comments & Notifications', () => {
  it('should create Attachment and reject missing fileName', () => {
    const att = Attachment.create({
      id: 'att-1',
      companyId: 'c1',
      projectId: 'p1',
      entityType: 'RDO',
      entityId: 'r1',
      mediaType: 'IMAGE',
      category: 'Execução',
      fileName: 'fachada.jpg',
      mimeType: 'image/jpeg',
      storageKey: 'key-1.jpg',
      caption: 'Fachada norte',
      uploadedBy: 'Mestre Carlos',
      asOfDate: fixedDate,
    });
    expect(att.props.caption).toBe('Fachada norte');

    expect(() =>
      Attachment.create({
        id: 'att-2',
        companyId: 'c1',
        projectId: 'p1',
        entityType: 'RDO',
        entityId: 'r1',
        mediaType: 'DOCUMENT',
        category: 'Planta',
        fileName: '',
        mimeType: 'application/pdf',
        storageKey: 'key-2.pdf',
        caption: null,
        uploadedBy: 'Eng. Ana',
        asOfDate: fixedDate,
      })
    ).toThrow(DomainValidationError);
  });

  it('should create Comment and reject blank content', () => {
    const c = Comment.create({
      id: 'cm-1',
      companyId: 'c1',
      projectId: 'p1',
      entityType: 'OCCURRENCE',
      entityId: 'o1',
      authorId: 'u1',
      authorName: 'Fiscal João',
      content: '  Verificar isolamento da área  ',
      asOfDate: fixedDate,
    });
    expect(c.props.content).toBe('Verificar isolamento da área');

    expect(() =>
      Comment.create({
        id: 'cm-2',
        companyId: 'c1',
        projectId: 'p1',
        entityType: 'RDO',
        entityId: 'r1',
        authorId: 'u1',
        authorName: 'Fiscal João',
        content: '   ',
        asOfDate: fixedDate,
      })
    ).toThrow(DomainValidationError);
  });

  it('should create unread AppNotification', () => {
    const n = AppNotification.create({
      id: 'n1',
      companyId: 'c1',
      userId: 'u1',
      title: 'RDO #1 Aguardando Aprovação',
      message: 'Enviado por Mestre Carlos',
      linkSection: 'rdo',
      entityId: 'r1',
      asOfDate: fixedDate,
    });
    expect(n.props.isRead).toBe(false);
  });
});
