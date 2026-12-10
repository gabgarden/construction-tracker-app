import { describe, expect, it } from 'vitest';
import { Stage } from '../../src/domain/project/Stage.js';
import { StageItem } from '../../src/domain/project/StageItem.js';
import { StagePhoto } from '../../src/domain/project/StagePhoto.js';
import { Money } from '../../src/domain/shared/Money.js';
import { DomainValidationError, NotFoundError } from '../../src/domain/shared/DomainError.js';

const fixedDate = new Date('2026-12-10T12:00:00Z');

describe('Stage Aggregate', () => {
  it('should default material waste margin to 10% and labor to 0%, computing dynamic estimatedTotal', () => {
    const stage = Stage.create({
      id: 'stage-1',
      projectId: 'proj-1',
      phaseCategoryId: 'cat-1',
      roomId: 'room-1',
      title: 'Pintura da Sala',
      asOfDate: fixedDate,
    });

    const paint = StageItem.create({
      id: 'item-1',
      catalogProductId: 'prod-1',
      kind: 'MATERIAL',
      productName: 'Tinta Acrílica 18L',
      purchaseUnit: 'lata',
      unitPriceSnapshot: Money.fromDecimal(300),
      inputMode: 'AREA_MEASURE',
      inputQuantity: 40, // 40m2 * 1.10 = 44m2; coverage 25m2/lata => ceil(1.76) = 2 latas => R$ 600
      coveragePerUnit: 25,
    });

    const painter = StageItem.create({
      id: 'item-2',
      catalogProductId: null,
      kind: 'LABOR',
      productName: 'Diária Pintor',
      purchaseUnit: 'diaria',
      unitPriceSnapshot: Money.fromDecimal(200),
      inputMode: 'DIRECT',
      inputQuantity: 2, // 0% default waste => 2 diarias => R$ 400
    });

    stage.addItem(paint, fixedDate);
    stage.addItem(painter, fixedDate);

    expect(paint.wasteMarginPercent).toBe(0.1);
    expect(paint.calculatedQuantity).toBe(2);
    expect(painter.wasteMarginPercent).toBe(0);
    expect(stage.estimatedTotal().toDecimal()).toBe(1000);
  });

  it('should record actual cost equal to estimated when completed without deviation', () => {
    const stage = Stage.create({
      id: 'stage-1',
      projectId: 'proj-1',
      phaseCategoryId: 'cat-1',
      roomId: 'room-1',
      title: 'Demolição Parede',
      asOfDate: fixedDate,
    });

    stage.addItem(
      StageItem.create({
        id: 'item-1',
        catalogProductId: null,
        kind: 'LABOR',
        productName: 'Servente',
        purchaseUnit: 'diaria',
        unitPriceSnapshot: Money.fromDecimal(150),
        inputMode: 'DIRECT',
        inputQuantity: 2,
      }),
      fixedDate
    );

    stage.start(fixedDate);
    expect(stage.status).toBe('IN_PROGRESS');

    stage.complete({ usedEstimatedCost: true, asOfDate: fixedDate });
    expect(stage.status).toBe('COMPLETED');
    expect(stage.actualCost?.toDecimal()).toBe(300);
    expect(stage.completedAt).toEqual(fixedDate);
  });

  it('should record custom actual cost and variance notes when deviating from estimate', () => {
    const stage = Stage.create({
      id: 'stage-1',
      projectId: 'proj-1',
      phaseCategoryId: 'cat-1',
      roomId: 'room-1',
      title: 'Elétrica Cozinha',
      asOfDate: fixedDate,
    });

    stage.complete({
      usedEstimatedCost: false,
      actualCost: Money.fromDecimal(850),
      varianceNotes: 'Precisou trocar disjuntor geral',
      asOfDate: fixedDate,
    });

    expect(stage.actualCost?.toDecimal()).toBe(850);
    expect(stage.varianceNotes).toBe('Precisou trocar disjuntor geral');

    expect(() =>
      stage.addItem(
        StageItem.create({
          id: 'item-2',
          catalogProductId: null,
          kind: 'MATERIAL',
          productName: 'Fio',
          purchaseUnit: 'm',
          unitPriceSnapshot: Money.fromDecimal(5),
          inputMode: 'DIRECT',
          inputQuantity: 10,
        }),
        fixedDate
      )
    ).toThrow(DomainValidationError);

    stage.reopen(fixedDate);
    expect(stage.status).toBe('IN_PROGRESS');
    expect(stage.actualCost).toBeNull();
  });

  it('should manage stage photos and throw NotFoundError on missing removal', () => {
    const stage = Stage.create({
      id: 'stage-1',
      projectId: 'proj-1',
      phaseCategoryId: 'cat-1',
      roomId: 'room-1',
      title: 'Piso Banheiro',
      asOfDate: fixedDate,
    });

    const photo = StagePhoto.create({
      id: 'photo-1',
      stageId: 'stage-1',
      storageKey: 'proj-1/stage-1/before.jpg',
      phaseTag: 'BEFORE',
      asOfDate: fixedDate,
    });

    stage.addPhoto(photo, fixedDate);
    expect(stage.photos).toHaveLength(1);
    const removed = stage.removePhoto('photo-1', fixedDate);
    expect(removed.id).toBe('photo-1');
    expect(stage.photos).toHaveLength(0);
    expect(() => stage.removePhoto('missing', fixedDate)).toThrow(NotFoundError);
  });
});
