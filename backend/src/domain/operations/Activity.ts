import { DomainValidationError } from '../shared/DomainError.js';

export type ActivityStatus =
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'SUSPENDED'
  | 'DELAYED';

export type ActivityPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface CreateActivityProps {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  description?: string | null;
  responsibleName?: string | null;
  startDate?: Date | null;
  dueDate?: Date | null;
  priority?: ActivityPriority;
  asOfDate: Date;
}

export interface ReconstituteActivityProps {
  id: string;
  companyId: string;
  projectId: string;
  name: string;
  description: string | null;
  responsibleName: string | null;
  startDate: Date | null;
  dueDate: Date | null;
  actualEndDate: Date | null;
  percentComplete: number;
  status: ActivityStatus;
  priority: ActivityPriority;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Activity {
  private constructor(
    public readonly id: string,
    public readonly companyId: string,
    public readonly projectId: string,
    private _name: string,
    private _description: string | null,
    private _responsibleName: string | null,
    private _startDate: Date | null,
    private _dueDate: Date | null,
    private _actualEndDate: Date | null,
    private _percentComplete: number,
    private _status: ActivityStatus,
    private _priority: ActivityPriority,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateActivityProps): Activity {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Activity name must have at least 2 characters.');
    }
    return new Activity(
      props.id,
      props.companyId,
      props.projectId,
      props.name.trim(),
      props.description?.trim() || null,
      props.responsibleName?.trim() || null,
      props.startDate ?? null,
      props.dueDate ?? null,
      null,
      0,
      'NOT_STARTED',
      props.priority ?? 'MEDIUM',
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteActivityProps): Activity {
    return new Activity(
      props.id,
      props.companyId,
      props.projectId,
      props.name,
      props.description,
      props.responsibleName,
      props.startDate,
      props.dueDate,
      props.actualEndDate,
      props.percentComplete,
      props.status,
      props.priority,
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get name(): string { return this._name; }
  get description(): string | null { return this._description; }
  get responsibleName(): string | null { return this._responsibleName; }
  get startDate(): Date | null { return this._startDate; }
  get dueDate(): Date | null { return this._dueDate; }
  get actualEndDate(): Date | null { return this._actualEndDate; }
  get percentComplete(): number { return this._percentComplete; }
  get status(): ActivityStatus { return this._status; }
  get priority(): ActivityPriority { return this._priority; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  updateProgress(
    params: {
      name?: string;
      description?: string | null;
      responsibleName?: string | null;
      percentComplete: number;
      status?: ActivityStatus;
      priority?: ActivityPriority;
    },
    asOfDate: Date
  ): void {
    if (!Number.isFinite(params.percentComplete) || params.percentComplete < 0 || params.percentComplete > 100) {
      throw new DomainValidationError('Percent complete must be between 0 and 100.');
    }
    if (params.name !== undefined) {
      if (!params.name.trim() || params.name.trim().length < 2) {
        throw new DomainValidationError('Activity name must have at least 2 characters.');
      }
      this._name = params.name.trim();
    }
    if (params.description !== undefined) this._description = params.description?.trim() || null;
    if (params.responsibleName !== undefined) {
      this._responsibleName = params.responsibleName?.trim() || null;
    }
    if (params.priority !== undefined) this._priority = params.priority;

    this._percentComplete = Math.round(params.percentComplete);
    if (this._percentComplete === 100) {
      this._status = 'COMPLETED';
      this._actualEndDate = this._actualEndDate ?? asOfDate;
    } else if (params.status) {
      this._status = params.status;
      if (params.status !== 'COMPLETED') this._actualEndDate = null;
    } else if (this._percentComplete > 0 && this._status === 'NOT_STARTED') {
      this._status = 'IN_PROGRESS';
    }
    this._updatedAt = asOfDate;
  }
}
