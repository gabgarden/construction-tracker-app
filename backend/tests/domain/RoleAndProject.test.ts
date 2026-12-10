import { describe, expect, it } from 'vitest';
import { hasPermission } from '../../src/domain/auth/Role.js';
import { Company } from '../../src/domain/organization/Company.js';
import { Team } from '../../src/domain/organization/Team.js';
import { ConstructionProject } from '../../src/domain/project/ConstructionProject.js';

const fixedDate = new Date('2026-12-10T15:00:00Z');

describe('RBAC, Organization & Project Management', () => {
  it('should enforce role permissions accurately', () => {
    expect(hasPermission('ADMIN', 'users:manage')).toBe(true);
    expect(hasPermission('MASTER_BUILDER', 'rdo:create')).toBe(true);
    expect(hasPermission('MASTER_BUILDER', 'rdo:approve')).toBe(false);
    expect(hasPermission('INSPECTOR', 'rdo:approve')).toBe(true);
    expect(hasPermission('CLIENT', 'projects:view')).toBe(true);
    expect(hasPermission('CLIENT', 'projects:create')).toBe(false);
  });

  it('should create company and team with deduplicated members', () => {
    const company = Company.create({
      id: 'comp-1',
      name: 'Construtora Horizonte',
      cnpj: '12.345.678/0001-90',
      asOfDate: fixedDate,
    });
    expect(company.name).toBe('Construtora Horizonte');

    const team = Team.create({
      id: 'team-1',
      companyId: company.id,
      name: 'Equipe Acabamento',
      memberIds: ['u1', 'u1', 'u2'],
      asOfDate: fixedDate,
    });
    expect(team.memberIds).toEqual(['u1', 'u2']);
  });

  it('should track project status transitions and actualEndDate', () => {
    const project = ConstructionProject.create({
      id: 'proj-1',
      ownerId: 'u1',
      companyId: 'comp-1',
      name: 'Edifício Alpha',
      code: 'OBR-01',
      defaultRoomId: 'room-0',
      asOfDate: fixedDate,
    });

    expect(project.status).toBe('PLANNING');
    expect(project.memberIds).toEqual(['u1']);

    project.changeStatus('COMPLETED', fixedDate);
    expect(project.status).toBe('COMPLETED');
    expect(project.actualEndDate).toEqual(fixedDate);

    project.changeStatus('IN_PROGRESS', fixedDate);
    expect(project.actualEndDate).toBeNull();
  });
});
