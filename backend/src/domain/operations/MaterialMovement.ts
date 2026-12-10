import { DomainValidationError } from '../shared/DomainError.js';

export type MovementType = 'RECEIPT' | 'CONSUMPTION' | 'RETURN';

export interface MaterialMovementProps {
  id: string;
  companyId: string;
  projectId: string;
  materialName: string;
  category: string;
  unit: string;
  movementType: MovementType;
  quantity: number;
  supplier: string | null;
  responsibleName: string;
  movementDate: Date;
  notes: string | null;
  createdAt: Date;
}

export class MaterialMovement {
  private constructor(public readonly props: MaterialMovementProps) {}

  static create(
    input: Omit<MaterialMovementProps, 'createdAt'> & { asOfDate: Date }
  ): MaterialMovement {
    if (!input.materialName || input.materialName.trim().length < 2) {
      throw new DomainValidationError('Material name must have at least 2 characters.');
    }
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new DomainValidationError('Movement quantity must be greater than zero.');
    }
    return new MaterialMovement({
      ...input,
      materialName: input.materialName.trim(),
      category: input.category?.trim() || 'Geral',
      unit: input.unit?.trim() || 'un',
      supplier: input.supplier?.trim() || null,
      responsibleName: input.responsibleName?.trim() || 'Sistema',
      notes: input.notes?.trim() || null,
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: MaterialMovementProps): MaterialMovement {
    return new MaterialMovement(props);
  }
}

export interface MaterialStockBalance {
  materialName: string;
  category: string;
  unit: string;
  receipts: number;
  consumptions: number;
  returns: number;
  balance: number;
}

export class MaterialStockCalculator {
  static calculate(movements: readonly MaterialMovement[]): MaterialStockBalance[] {
    const map = new Map<string, MaterialStockBalance>();

    for (const m of movements) {
      const p = m.props;
      const key = `${p.materialName.toLowerCase()}::${p.unit.toLowerCase()}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          materialName: p.materialName,
          category: p.category,
          unit: p.unit,
          receipts: 0,
          consumptions: 0,
          returns: 0,
          balance: 0,
        };
        map.set(key, entry);
      }

      if (p.movementType === 'RECEIPT') {
        entry.receipts += p.quantity;
        entry.balance += p.quantity;
      } else if (p.movementType === 'CONSUMPTION') {
        entry.consumptions += p.quantity;
        entry.balance -= p.quantity;
      } else if (p.movementType === 'RETURN') {
        entry.returns += p.quantity;
        entry.balance -= p.quantity;
      }
    }

    return Array.from(map.values()).sort((a, b) =>
      a.materialName.localeCompare(b.materialName)
    );
  }
}
