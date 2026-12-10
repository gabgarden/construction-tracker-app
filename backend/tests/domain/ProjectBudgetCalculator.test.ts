import { describe, expect, it } from 'vitest';
import { ProjectBudgetCalculator } from '../../src/domain/project/ProjectBudgetCalculator.js';
import { Stage } from '../../src/domain/project/Stage.js';
import { StageItem } from '../../src/domain/project/StageItem.js';
import { Money } from '../../src/domain/shared/Money.js';

const fixedDate = new Date('2026-12-10T12:00:00Z');

describe('ProjectBudgetCalculator', () => {
  it('should aggregate estimated, actual, and effective costs grouped by phase and room', () => {
    const s1 = Stage.create({
      id: 's1',
      projectId: 'p1',
      phaseCategoryId: 'cat-demo',
      roomId: 'room-bath',
      title: 'Demolição Banheiro',
      asOfDate: fixedDate,
    });
    s1.addItem(
      StageItem.create({
        id: 'i1',
        catalogProductId: null,
        kind: 'LABOR',
        productName: 'Demolição',
        purchaseUnit: 'diaria',
        unitPriceSnapshot: Money.fromDecimal(200),
        inputMode: 'DIRECT',
        inputQuantity: 2,
      }),
      fixedDate
    );
    s1.complete({
      usedEstimatedCost: false,
      actualCost: Money.fromDecimal(500),
      varianceNotes: 'Caçamba extra',
      asOfDate: fixedDate,
    });

    const s2 = Stage.create({
      id: 's2',
      projectId: 'p1',
      phaseCategoryId: 'cat-finish',
      roomId: 'room-bath',
      title: 'Porcelanato Banheiro',
      asOfDate: fixedDate,
    });
    s2.addItem(
      StageItem.create({
        id: 'i2',
        catalogProductId: 'prod-piso',
        kind: 'MATERIAL',
        productName: 'Porcelanato',
        purchaseUnit: 'caixa',
        unitPriceSnapshot: Money.fromDecimal(100),
        inputMode: 'DIRECT',
        inputQuantity: 10,
        wasteMarginPercent: 0.1,
      }),
      fixedDate
    );

    const snapshot = ProjectBudgetCalculator.calculate([s1, s2]);
    expect(snapshot.totalEstimated.toDecimal()).toBe(1500); // 400 + 1100
    expect(snapshot.totalActualCompleted.toDecimal()).toBe(500);
    expect(snapshot.totalEffective.toDecimal()).toBe(1600); // 500 (completed actual) + 1100 (planned estimated)
    expect(snapshot.completedCount).toBe(1);
    expect(snapshot.stageCount).toBe(2);
    expect(snapshot.byRoom).toHaveLength(1);
    expect(snapshot.byPhaseCategory).toHaveLength(2);
  });
});
