import { ItemKind, UnitOfMeasure } from '../../domain/catalog/UnitOfMeasure.js';
import { QuantityInputMode } from '../../domain/catalog/UnitConversionPolicy.js';
import { PhotoStoragePort } from '../../domain/ports/ExternalPorts.js';
import {
  CatalogRepository,
  PhaseCategoryRepository,
  ProjectRepository,
  StageRepository,
} from '../../domain/ports/Repositories.js';
import { Stage, StageStatus } from '../../domain/project/Stage.js';
import { StageItem } from '../../domain/project/StageItem.js';
import { PhotoPhaseTag, StagePhoto } from '../../domain/project/StagePhoto.js';
import { Clock, IdGenerator } from '../../domain/shared/Clock.js';
import { ConcurrencyException, NotFoundError } from '../../domain/shared/DomainError.js';
import { Money } from '../../domain/shared/Money.js';

export interface StageDTO {
  id: string;
  projectId: string;
  phaseCategoryId: string;
  roomId: string;
  title: string;
  description: string | null;
  status: StageStatus;
  estimatedTotal: number;
  actualCost: number | null;
  varianceNotes: string | null;
  completedAt: string | null;
  version: number;
  items: {
    id: string;
    catalogProductId: string | null;
    kind: ItemKind;
    productName: string;
    purchaseUnit: UnitOfMeasure;
    unitPriceSnapshot: number;
    inputMode: QuantityInputMode;
    inputQuantity: number;
    wasteMarginPercent: number;
    calculatedQuantity: number;
    estimatedCost: number;
  }[];
  photos: {
    id: string;
    url: string;
    phaseTag: PhotoPhaseTag;
    createdAt: string;
  }[];
}

export function toStageDTO(s: Stage): StageDTO {
  return {
    id: s.id,
    projectId: s.projectId,
    phaseCategoryId: s.phaseCategoryId,
    roomId: s.roomId,
    title: s.title,
    description: s.description,
    status: s.status,
    estimatedTotal: s.estimatedTotal().toDecimal(),
    actualCost: s.actualCost ? s.actualCost.toDecimal() : null,
    varianceNotes: s.varianceNotes,
    completedAt: s.completedAt ? s.completedAt.toISOString() : null,
    version: s.version,
    items: s.items.map((i) => ({
      id: i.id,
      catalogProductId: i.catalogProductId,
      kind: i.kind,
      productName: i.productName,
      purchaseUnit: i.purchaseUnit,
      unitPriceSnapshot: i.unitPriceSnapshot.toDecimal(),
      inputMode: i.inputMode,
      inputQuantity: i.inputQuantity,
      wasteMarginPercent: i.wasteMarginPercent,
      calculatedQuantity: i.calculatedQuantity,
      estimatedCost: i.estimatedCost.toDecimal(),
    })),
    photos: s.photos.map((p) => ({
      id: p.id,
      url: `/api/photos/${encodeURIComponent(p.storageKey)}`,
      phaseTag: p.phaseTag,
      createdAt: p.createdAt.toISOString(),
    })),
  };
}

export class CreateStageUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly categories: PhaseCategoryRepository,
    private readonly stages: StageRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    projectId: string;
    phaseCategoryId: string;
    roomId: string;
    title: string;
    description?: string | null;
  }): Promise<StageDTO> {
    const project = await this.projects.findById(input.projectId, input.ownerId);
    if (!project) throw new NotFoundError('ConstructionProject', input.projectId);
    project.ensureRoomExists(input.roomId);

    const cat = await this.categories.findById(input.phaseCategoryId, input.ownerId);
    if (!cat) throw new NotFoundError('PhaseCategory', input.phaseCategoryId);

    const stage = Stage.create({
      id: this.ids.nextId(),
      projectId: project.id,
      phaseCategoryId: cat.id,
      roomId: input.roomId,
      title: input.title,
      description: input.description,
      asOfDate: this.clock.now(),
    });

    await this.stages.save(stage);
    return toStageDTO(stage);
  }
}

export class ListProjectStagesUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository
  ) {}

  async execute(companyId: string, projectId: string): Promise<StageDTO[]> {
    const project = await this.projects.findByIdInCompany(projectId, companyId);
    if (!project) throw new NotFoundError('ConstructionProject', projectId);

    const list = await this.stages.findByProject(projectId);
    return list.map(toStageDTO);
  }
}

export class AddStageItemUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository,
    private readonly catalog: CatalogRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    stageId: string;
    expectedVersion: number;
    catalogProductId?: string | null;
    kind?: ItemKind;
    productName?: string;
    purchaseUnit?: UnitOfMeasure;
    unitPrice?: number;
    coveragePerUnit?: number | null;
    inputMode: QuantityInputMode;
    inputQuantity: number;
    wasteMarginPercent?: number;
  }): Promise<StageDTO> {
    const stage = await this.stages.findById(input.stageId);
    if (!stage) throw new NotFoundError('Stage', input.stageId);

    const project = await this.projects.findById(stage.projectId, input.ownerId);
    if (!project) throw new NotFoundError('Stage', input.stageId);

    if (stage.version !== input.expectedVersion) {
      throw new ConcurrencyException('Stage', stage.id);
    }

    let kind = input.kind ?? 'MATERIAL';
    let productName = input.productName ?? '';
    let purchaseUnit = input.purchaseUnit ?? 'un';
    let unitPriceSnapshot = Money.fromDecimal(input.unitPrice ?? 0);
    let coveragePerUnit = input.coveragePerUnit ?? null;

    if (input.catalogProductId) {
      const prod = await this.catalog.findById(input.catalogProductId, input.ownerId);
      if (!prod) throw new NotFoundError('CatalogProduct', input.catalogProductId);
      kind = prod.kind;
      productName = prod.name;
      purchaseUnit = prod.purchaseUnit;
      unitPriceSnapshot = prod.unitPrice;
      coveragePerUnit = prod.coveragePerUnit;
    }

    const item = StageItem.create({
      id: this.ids.nextId(),
      catalogProductId: input.catalogProductId ?? null,
      kind,
      productName,
      purchaseUnit,
      unitPriceSnapshot,
      inputMode: input.inputMode,
      inputQuantity: input.inputQuantity,
      wasteMarginPercent: input.wasteMarginPercent,
      coveragePerUnit,
    });

    stage.addItem(item, this.clock.now());
    await this.stages.save(stage, input.expectedVersion);

    const updated = await this.stages.findById(stage.id);
    return toStageDTO(updated ?? stage);
  }
}

export class CompleteStageUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    stageId: string;
    expectedVersion: number;
    usedEstimatedCost: boolean;
    actualCost?: number;
    varianceNotes?: string | null;
  }): Promise<StageDTO> {
    const stage = await this.stages.findById(input.stageId);
    if (!stage) throw new NotFoundError('Stage', input.stageId);

    const project = await this.projects.findById(stage.projectId, input.ownerId);
    if (!project) throw new NotFoundError('Stage', input.stageId);

    if (stage.version !== input.expectedVersion) {
      throw new ConcurrencyException('Stage', stage.id);
    }

    stage.complete({
      usedEstimatedCost: input.usedEstimatedCost,
      actualCost:
        input.actualCost !== undefined ? Money.fromDecimal(input.actualCost) : undefined,
      varianceNotes: input.varianceNotes,
      asOfDate: this.clock.now(),
    });

    await this.stages.save(stage, input.expectedVersion);
    const updated = await this.stages.findById(stage.id);
    return toStageDTO(updated ?? stage);
  }
}

export class TransitionStageStatusUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    stageId: string;
    expectedVersion: number;
    action: 'START' | 'REOPEN';
  }): Promise<StageDTO> {
    const stage = await this.stages.findById(input.stageId);
    if (!stage) throw new NotFoundError('Stage', input.stageId);

    const project = await this.projects.findById(stage.projectId, input.ownerId);
    if (!project) throw new NotFoundError('Stage', input.stageId);

    if (stage.version !== input.expectedVersion) {
      throw new ConcurrencyException('Stage', stage.id);
    }

    if (input.action === 'START') {
      stage.start(this.clock.now());
    } else {
      stage.reopen(this.clock.now());
    }

    await this.stages.save(stage, input.expectedVersion);
    const updated = await this.stages.findById(stage.id);
    return toStageDTO(updated ?? stage);
  }
}

export class UploadStagePhotoUseCase {
  constructor(
    private readonly projects: ProjectRepository,
    private readonly stages: StageRepository,
    private readonly storage: PhotoStoragePort,
    private readonly ids: IdGenerator,
    private readonly clock: Clock
  ) {}

  async execute(input: {
    ownerId: string;
    stageId: string;
    expectedVersion: number;
    phaseTag: PhotoPhaseTag;
    buffer: Buffer;
    mimeType: string;
    extension: string;
  }): Promise<StageDTO> {
    const stage = await this.stages.findById(input.stageId);
    if (!stage) throw new NotFoundError('Stage', input.stageId);

    const project = await this.projects.findById(stage.projectId, input.ownerId);
    if (!project) throw new NotFoundError('Stage', input.stageId);

    if (stage.version !== input.expectedVersion) {
      throw new ConcurrencyException('Stage', stage.id);
    }

    const photoId = this.ids.nextId();
    const safeExt = input.extension.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const storageKey = `${project.id}-${stage.id}-${photoId}.${safeExt}`;

    await this.storage.save(storageKey, input.buffer, input.mimeType);

    const photo = StagePhoto.create({
      id: photoId,
      stageId: stage.id,
      storageKey,
      phaseTag: input.phaseTag,
      asOfDate: this.clock.now(),
    });

    stage.addPhoto(photo, this.clock.now());
    await this.stages.save(stage, input.expectedVersion);

    const updated = await this.stages.findById(stage.id);
    return toStageDTO(updated ?? stage);
  }
}
