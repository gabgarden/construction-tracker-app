import { DomainValidationError } from '../shared/DomainError.js';

export type OccurrenceCategory =
  | 'SAFETY'
  | 'EQUIPMENT'
  | 'MATERIALS'
  | 'WEATHER'
  | 'LABOR'
  | 'EXECUTION'
  | 'INTERFERENCE'
  | 'OTHER';

export type OccurrenceSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type OccurrenceStatus =
  | 'OPEN'
  | 'IN_ANALYSIS'
  | 'IN_RESOLUTION'
  | 'RESOLVED'
  | 'CANCELLED';

export interface CreateOccurrenceProps {
  id: string;
  companyId: string;
  projectId: string;
  rdoId?: string | null;
  title: string;
  description: string;
  category: OccurrenceCategory;
  severity: OccurrenceSeverity;
  reportedBy: string;
  assignedTo?: string | null;
  occurredAt: Date;
  asOfDate: Date;
}

export interface ReconstituteOccurrenceProps {
  id: string;
  companyId: string;
  projectId: string;
  rdoId: string | null;
  title: string;
  description: string;
  category: OccurrenceCategory;
  severity: OccurrenceSeverity;
  status: OccurrenceStatus;
  reportedBy: string;
  assignedTo: string | null;
  occurredAt: Date;
  resolvedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Occurrence {
  private constructor(
    public readonly id: string,
    public readonly companyId: string,
    public readonly projectId: string,
    public readonly rdoId: string | null,
    private _title: string,
    private _description: string,
    private _category: OccurrenceCategory,
    private _severity: OccurrenceSeverity,
    private _status: OccurrenceStatus,
    public readonly reportedBy: string,
    private _assignedTo: string | null,
    public readonly occurredAt: Date,
    private _resolvedAt: Date | null,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateOccurrenceProps): Occurrence {
    if (!props.title || props.title.trim().length < 2) {
      throw new DomainValidationError('Occurrence title must have at least 2 characters.');
    }
    return new Occurrence(
      props.id,
      props.companyId,
      props.projectId,
      props.rdoId ?? null,
      props.title.trim(),
      props.description?.trim() || '',
      props.category,
      props.severity,
      'OPEN',
      props.reportedBy,
      props.assignedTo?.trim() || null,
      props.occurredAt,
      null,
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteOccurrenceProps): Occurrence {
    return new Occurrence(
      props.id,
      props.companyId,
      props.projectId,
      props.rdoId,
      props.title,
      props.description,
      props.category,
      props.severity,
      props.status,
      props.reportedBy,
      props.assignedTo,
      props.occurredAt,
      props.resolvedAt,
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get title(): string { return this._title; }
  get description(): string { return this._description; }
  get category(): OccurrenceCategory { return this._category; }
  get severity(): OccurrenceSeverity { return this._severity; }
  get status(): OccurrenceStatus { return this._status; }
  get assignedTo(): string | null { return this._assignedTo; }
  get resolvedAt(): Date | null { return this._resolvedAt; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  updateStatus(
    status: OccurrenceStatus,
    assignedTo: string | null,
    asOfDate: Date
  ): void {
    this._status = status;
    this._assignedTo = assignedTo?.trim() || null;
    if (status === 'RESOLVED') {
      this._resolvedAt = this._resolvedAt ?? asOfDate;
    } else if (status !== 'CANCELLED') {
      this._resolvedAt = null;
    }
    this._updatedAt = asOfDate;
  }
}
