import { PhaseCategory } from '../../domain/project/PhaseCategory.js';
import { PhaseCategoryRepository } from '../../domain/ports/Repositories.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';

export interface PhaseCategoryDTO {
  id: string;
  name: string;
  displayOrder: number;
  isDefault: boolean;
}

export const DEFAULT_PHASE_CATEGORIES = [
  'Serviços Preliminares',
  'Demolição',
  'Alvenaria e Estrutura',
  'Hidráulica',
  'Elétrica',
  'Revestimentos e Pisos',
  'Pintura',
  'Acabamentos Finais',
  'Limpeza Pós-Obra',
] as const;

export class SeedDefaultPhaseCategoriesUseCase {
  constructor(
    private readonly categories: PhaseCategoryRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(ownerId: string): Promise<PhaseCategoryDTO[]> {
    const existing = await this.categories.findByOwner(ownerId);
    if (existing.length > 0) {
      return existing.map((c) => ({
        id: c.id,
        name: c.name,
        displayOrder: c.displayOrder,
        isDefault: c.isDefault,
      }));
    }

    const now = this.clock.now();
    const created: PhaseCategoryDTO[] = [];
    for (let i = 0; i < DEFAULT_PHASE_CATEGORIES.length; i++) {
      const cat = PhaseCategory.create({
        id: this.ids.nextId(),
        ownerId,
        name: DEFAULT_PHASE_CATEGORIES[i],
        displayOrder: i,
        isDefault: true,
        asOfDate: now,
      });
      await this.categories.save(cat);
      created.push({
        id: cat.id,
        name: cat.name,
        displayOrder: cat.displayOrder,
        isDefault: cat.isDefault,
      });
    }
    return created;
  }
}

export class ListPhaseCategoriesUseCase {
  constructor(private readonly categories: PhaseCategoryRepository) {}

  async execute(ownerId: string): Promise<PhaseCategoryDTO[]> {
    const list = await this.categories.findByOwner(ownerId);
    return list.map((c) => ({
      id: c.id,
      name: c.name,
      displayOrder: c.displayOrder,
      isDefault: c.isDefault,
    }));
  }
}

export class CreatePhaseCategoryUseCase {
  constructor(
    private readonly categories: PhaseCategoryRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    name: string;
    displayOrder?: number;
  }): Promise<PhaseCategoryDTO> {
    const existing = await this.categories.findByOwner(input.ownerId);
    const order = input.displayOrder ?? existing.length;
    const cat = PhaseCategory.create({
      id: this.ids.nextId(),
      ownerId: input.ownerId,
      name: input.name,
      displayOrder: order,
      isDefault: false,
      asOfDate: this.clock.now(),
    });
    await this.categories.save(cat);
    return {
      id: cat.id,
      name: cat.name,
      displayOrder: cat.displayOrder,
      isDefault: cat.isDefault,
    };
  }
}
