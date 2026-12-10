import { DomainValidationError, NotFoundError } from '../shared/DomainError.js';
import { Money } from '../shared/Money.js';
import { StageItem } from './StageItem.js';
import { StagePhoto } from './StagePhoto.js';

export type StageStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED';

export interface CreateStageProps {
  id: string;
  projectId: string;
  phaseCategoryId: string;
  roomId: string;
  title: string;
  description?: string | null;
  asOfDate: Date;
}

export interface ReconstituteStageProps {
  id: string;
  projectId: string;
  phaseCategoryId: string;
  roomId: string;
  title: string;
  description: string | null;
  status: StageStatus;
  items: StageItem[];
  photos: StagePhoto[];
  actualCost: Money | null;
  varianceNotes: string | null;
  completedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompleteStageParams {
  usedEstimatedCost: boolean;
  actualCost?: Money;
  varianceNotes?: string | null;
  asOfDate: Date;
}

/**
 * Aggregate Root representing a specific construction/renovation stage
 * crossing a PhaseCategory and a Room.
 */
export class Stage {
  private constructor(
    public readonly id: string,
    public readonly projectId: string,
    private _phaseCategoryId: string,
    private _roomId: string,
    private _title: string,
    private _description: string | null,
    private _status: StageStatus,
    private _items: StageItem[],
    private _photos: StagePhoto[],
    private _actualCost: Money | null,
    private _varianceNotes: string | null,
    private _completedAt: Date | null,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateStageProps): Stage {
    if (!props.title || props.title.trim().length < 2) {
      throw new DomainValidationError('Stage title must have at least 2 characters.');
    }
    return new Stage(
      props.id,
      props.projectId,
      props.phaseCategoryId,
      props.roomId,
      props.title.trim(),
      props.description?.trim() || null,
      'PLANNED',
      [],
      [],
      null,
      null,
      null,
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteStageProps): Stage {
    return new Stage(
      props.id,
      props.projectId,
      props.phaseCategoryId,
      props.roomId,
      props.title,
      props.description,
      props.status,
      [...props.items],
      [...props.photos],
      props.actualCost,
      props.varianceNotes,
      props.completedAt,
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get phaseCategoryId(): string { return this._phaseCategoryId; }
  get roomId(): string { return this._roomId; }
  get title(): string { return this._title; }
  get description(): string | null { return this._description; }
  get status(): StageStatus { return this._status; }
  get items(): readonly StageItem[] { return [...this._items]; }
  get photos(): readonly StagePhoto[] { return [...this._photos]; }
  get actualCost(): Money | null { return this._actualCost; }
  get varianceNotes(): string | null { return this._varianceNotes; }
  get completedAt(): Date | null { return this._completedAt; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  /**
   * Dynamically computes the estimated total cost from all item snapshots.
   */
  estimatedTotal(): Money {
    return this._items.reduce((acc, item) => acc.add(item.estimatedCost), Money.zero());
  }

  /**
   * Returns actual cost when completed, or estimated total while in progress/planned.
   */
  effectiveCost(): Money {
    return this._status === 'COMPLETED' && this._actualCost !== null
      ? this._actualCost
      : this.estimatedTotal();
  }

  addItem(item: StageItem, asOfDate: Date): void {
    if (this._status === 'COMPLETED') {
      throw new DomainValidationError('Cannot add items to a completed stage. Reopen it first.');
    }
    this._items.push(item);
    this._updatedAt = asOfDate;
  }

  removeItem(itemId: string, asOfDate: Date): void {
    if (this._status === 'COMPLETED') {
      throw new DomainValidationError('Cannot remove items from a completed stage. Reopen it first.');
    }
    const idx = this._items.findIndex((i) => i.id === itemId);
    if (idx === -1) {
      throw new NotFoundError('StageItem', itemId);
    }
    this._items.splice(idx, 1);
    this._updatedAt = asOfDate;
  }

  addPhoto(photo: StagePhoto, asOfDate: Date): void {
    this._photos.push(photo);
    this._updatedAt = asOfDate;
  }

  removePhoto(photoId: string, asOfDate: Date): StagePhoto {
    const idx = this._photos.findIndex((p) => p.id === photoId);
    if (idx === -1) {
      throw new NotFoundError('StagePhoto', photoId);
    }
    const [removed] = this._photos.splice(idx, 1);
    this._updatedAt = asOfDate;
    return removed;
  }

  start(asOfDate: Date): void {
    if (this._status === 'COMPLETED') {
      throw new DomainValidationError('Completed stage cannot be started directly. Reopen it first.');
    }
    this._status = 'IN_PROGRESS';
    this._updatedAt = asOfDate;
  }

  complete(params: CompleteStageParams): void {
    if (this._status === 'COMPLETED') {
      throw new DomainValidationError('Stage is already completed.');
    }

    const estimated = this.estimatedTotal();
    if (params.usedEstimatedCost) {
      this._actualCost = estimated;
      this._varianceNotes = null;
    } else {
      if (!params.actualCost) {
        throw new DomainValidationError('Actual cost is required when deviating from estimated cost.');
      }
      this._actualCost = params.actualCost;
      this._varianceNotes = params.varianceNotes?.trim() || null;
    }

    this._status = 'COMPLETED';
    this._completedAt = params.asOfDate;
    this._updatedAt = params.asOfDate;
  }

  reopen(asOfDate: Date): void {
    if (this._status !== 'COMPLETED') {
      throw new DomainValidationError('Only completed stages can be reopened.');
    }
    this._status = 'IN_PROGRESS';
    this._actualCost = null;
    this._varianceNotes = null;
    this._completedAt = null;
    this._updatedAt = asOfDate;
  }
}
