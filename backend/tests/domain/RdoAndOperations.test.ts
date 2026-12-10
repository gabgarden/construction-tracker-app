import { describe, expect, it } from 'vitest';
import { Activity } from '../../src/domain/operations/Activity.js';
import {
  MaterialMovement,
  MaterialStockCalculator,
} from '../../src/domain/operations/MaterialMovement.js';
import { Occurrence } from '../../src/domain/operations/Occurrence.js';
import { Rdo } from '../../src/domain/rdo/Rdo.js';
import { DomainValidationError } from '../../src/domain/shared/DomainError.js';

const fixedDate = new Date('2026-12-10T15:30:00Z');

describe('Fase 2 Domain: RDO & Operational Modules', () => {
  it('should compute material stock balances from receipts, consumptions, and returns', () => {
    const movements = [
      MaterialMovement.create({
        id: 'm1',
        companyId: 'c1',
        projectId: 'p1',
        materialName: 'Cimento CP II',
        category: 'Básicos',
        unit: 'saco',
        movementType: 'RECEIPT',
        quantity: 50,
        supplier: 'Depósito Silva',
        responsibleName: 'João',
        movementDate: fixedDate,
        notes: null,
        asOfDate: fixedDate,
      }),
      MaterialMovement.create({
        id: 'm2',
        companyId: 'c1',
        projectId: 'p1',
        materialName: 'Cimento CP II',
        category: 'Básicos',
        unit: 'saco',
        movementType: 'CONSUMPTION',
        quantity: 18,
        supplier: null,
        responsibleName: 'João',
        movementDate: fixedDate,
        notes: 'Contrapiso',
        asOfDate: fixedDate,
      }),
      MaterialMovement.create({
        id: 'm3',
        companyId: 'c1',
        projectId: 'p1',
        materialName: 'Cimento CP II',
        category: 'Básicos',
        unit: 'saco',
        movementType: 'RETURN',
        quantity: 2,
        supplier: 'Depósito Silva',
        responsibleName: 'João',
        movementDate: fixedDate,
        notes: 'Sacos rasgados',
        asOfDate: fixedDate,
      }),
    ];

    const balances = MaterialStockCalculator.calculate(movements);
    expect(balances).toHaveLength(1);
    expect(balances[0].receipts).toBe(50);
    expect(balances[0].consumptions).toBe(18);
    expect(balances[0].returns).toBe(2);
    expect(balances[0].balance).toBe(30);
  });

  it('should auto-complete Activity when percentComplete reaches 100', () => {
    const act = Activity.create({
      id: 'a1',
      companyId: 'c1',
      projectId: 'p1',
      name: 'Alvenaria 1º Pavimento',
      asOfDate: fixedDate,
    });
    expect(act.status).toBe('NOT_STARTED');

    act.updateProgress({ percentComplete: 45 }, fixedDate);
    expect(act.status).toBe('IN_PROGRESS');

    act.updateProgress({ percentComplete: 100 }, fixedDate);
    expect(act.status).toBe('COMPLETED');
    expect(act.actualEndDate).toEqual(fixedDate);
  });

  it('should enforce RDO state machine and lock editing after approval', () => {
    const rdo = Rdo.create({
      id: 'r1',
      companyId: 'c1',
      projectId: 'p1',
      reportNumber: 1,
      referenceDate: '2026-12-10',
      authorId: 'u1',
      authorName: 'Mestre Carlos',
      weather: { morning: 'SUNNY', afternoon: 'PARTLY_CLOUDY', night: 'CLOUDY', favorable: true },
      workHours: {
        startTime: '07:00',
        breakStart: '11:30',
        breakEnd: '12:30',
        endTime: '17:00',
        totalHours: 9,
        stoppageReason: null,
      },
      laborEntries: [
        { id: 'l1', jobFunction: 'Pedreiro', quantity: 4, contractor: null, teamType: 'Própria', notes: null },
      ],
      equipmentEntries: [],
      activityEntries: [],
      asOfDate: fixedDate,
    });

    rdo.submitForApproval(fixedDate);
    expect(rdo.status).toBe('PENDING_APPROVAL');

    expect(() => rdo.reject('Eng. Ana', '', fixedDate)).toThrow(DomainValidationError);
    rdo.reject('Eng. Ana', 'Faltou informar horas da betoneira', fixedDate);
    expect(rdo.status).toBe('REJECTED');

    rdo.submitForApproval(fixedDate);
    rdo.approve('Eng. Ana', fixedDate);
    expect(rdo.status).toBe('APPROVED');

    expect(() =>
      rdo.updateContent(
        {
          weather: rdo.weather,
          workHours: rdo.workHours,
          laborEntries: [],
          equipmentEntries: [],
          activityEntries: [],
          generalNotes: 'Tentativa indevida',
        },
        fixedDate
      )
    ).toThrow(DomainValidationError);
  });

  it('should transition Occurrence status and record resolvedAt', () => {
    const occ = Occurrence.create({
      id: 'o1',
      companyId: 'c1',
      projectId: 'p1',
      title: 'Falta de EPI na frente 2',
      description: 'Capacete danificado',
      category: 'SAFETY',
      severity: 'HIGH',
      reportedBy: 'Mestre Carlos',
      occurredAt: fixedDate,
      asOfDate: fixedDate,
    });
    expect(occ.status).toBe('OPEN');
    occ.updateStatus('RESOLVED', 'Técnico Marcos', fixedDate);
    expect(occ.status).toBe('RESOLVED');
    expect(occ.resolvedAt).toEqual(fixedDate);
  });
});
