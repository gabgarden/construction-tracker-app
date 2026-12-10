import { DomainValidationError } from '../shared/DomainError.js';

export type WeatherCondition = 'SUNNY' | 'CLOUDY' | 'RAINY' | 'PARTLY_CLOUDY';
export type RdoStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'REJECTED'
  | 'CANCELLED';

export interface RdoWeather {
  morning: WeatherCondition;
  afternoon: WeatherCondition;
  night: WeatherCondition;
  favorable: boolean;
}

export interface RdoWorkHours {
  startTime: string;
  breakStart: string;
  breakEnd: string;
  endTime: string;
  totalHours: number;
  stoppageReason: string | null;
}

export interface RdoLaborEntry {
  id: string;
  jobFunction: string;
  quantity: number;
  contractor: string | null;
  teamType: string | null;
  notes: string | null;
}

export interface RdoEquipmentEntry {
  id: string;
  equipmentName: string;
  quantity: number;
  hoursUsed: number;
  condition: string;
  notes: string | null;
}

export interface RdoActivityEntry {
  id: string;
  activityId: string | null;
  name: string;
  description: string | null;
  responsible: string | null;
  executedQty: number;
  unit: string;
  percentComplete: number;
  status: string;
  notes: string | null;
}

export interface RdoContentUpdate {
  weather: RdoWeather;
  workHours: RdoWorkHours;
  laborEntries: RdoLaborEntry[];
  equipmentEntries: RdoEquipmentEntry[];
  activityEntries: RdoActivityEntry[];
  generalNotes: string | null;
}

export interface CreateRdoProps {
  id: string;
  companyId: string;
  projectId: string;
  reportNumber: number;
  referenceDate: string;
  authorId: string;
  authorName: string;
  weather: RdoWeather;
  workHours: RdoWorkHours;
  laborEntries: RdoLaborEntry[];
  equipmentEntries: RdoEquipmentEntry[];
  activityEntries: RdoActivityEntry[];
  generalNotes?: string | null;
  asOfDate: Date;
}

export interface ReconstituteRdoProps extends Omit<CreateRdoProps, 'asOfDate'> {
  status: RdoStatus;
  generalNotes: string | null;
  approvedBy: string | null;
  approvedAt: Date | null;
  rejectionReason: string | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class Rdo {
  private constructor(
    public readonly id: string,
    public readonly companyId: string,
    public readonly projectId: string,
    public readonly reportNumber: number,
    public readonly referenceDate: string,
    public readonly authorId: string,
    public readonly authorName: string,
    private _status: RdoStatus,
    private _weather: RdoWeather,
    private _workHours: RdoWorkHours,
    private _laborEntries: RdoLaborEntry[],
    private _equipmentEntries: RdoEquipmentEntry[],
    private _activityEntries: RdoActivityEntry[],
    private _generalNotes: string | null,
    private _approvedBy: string | null,
    private _approvedAt: Date | null,
    private _rejectionReason: string | null,
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateRdoProps): Rdo {
    if (!props.referenceDate || !/^\d{4}-\d{2}-\d{2}$/.test(props.referenceDate)) {
      throw new DomainValidationError('Reference date must be in YYYY-MM-DD format.');
    }
    return new Rdo(
      props.id,
      props.companyId,
      props.projectId,
      props.reportNumber,
      props.referenceDate,
      props.authorId,
      props.authorName,
      'DRAFT',
      props.weather,
      props.workHours,
      [...props.laborEntries],
      [...props.equipmentEntries],
      [...props.activityEntries],
      props.generalNotes?.trim() || null,
      null,
      null,
      null,
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteRdoProps): Rdo {
    return new Rdo(
      props.id,
      props.companyId,
      props.projectId,
      props.reportNumber,
      props.referenceDate,
      props.authorId,
      props.authorName,
      props.status,
      props.weather,
      props.workHours,
      [...props.laborEntries],
      [...props.equipmentEntries],
      [...props.activityEntries],
      props.generalNotes,
      props.approvedBy,
      props.approvedAt,
      props.rejectionReason,
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get status(): RdoStatus { return this._status; }
  get weather(): RdoWeather { return this._weather; }
  get workHours(): RdoWorkHours { return this._workHours; }
  get laborEntries(): readonly RdoLaborEntry[] { return [...this._laborEntries]; }
  get equipmentEntries(): readonly RdoEquipmentEntry[] { return [...this._equipmentEntries]; }
  get activityEntries(): readonly RdoActivityEntry[] { return [...this._activityEntries]; }
  get generalNotes(): string | null { return this._generalNotes; }
  get approvedBy(): string | null { return this._approvedBy; }
  get approvedAt(): Date | null { return this._approvedAt; }
  get rejectionReason(): string | null { return this._rejectionReason; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  updateContent(content: RdoContentUpdate, asOfDate: Date): void {
    if (this._status === 'APPROVED' || this._status === 'CANCELLED') {
      throw new DomainValidationError('Approved or cancelled RDO cannot be edited.');
    }
    this._weather = content.weather;
    this._workHours = content.workHours;
    this._laborEntries = [...content.laborEntries];
    this._equipmentEntries = [...content.equipmentEntries];
    this._activityEntries = [...content.activityEntries];
    this._generalNotes = content.generalNotes?.trim() || null;
    this._updatedAt = asOfDate;
  }

  submitForApproval(asOfDate: Date): void {
    if (this._status !== 'DRAFT' && this._status !== 'REJECTED') {
      throw new DomainValidationError('Only draft or rejected RDOs can be submitted for approval.');
    }
    this._status = 'PENDING_APPROVAL';
    this._rejectionReason = null;
    this._updatedAt = asOfDate;
  }

  approve(approverName: string, asOfDate: Date): void {
    if (this._status !== 'PENDING_APPROVAL') {
      throw new DomainValidationError('Only pending RDOs can be approved.');
    }
    this._status = 'APPROVED';
    this._approvedBy = approverName;
    this._approvedAt = asOfDate;
    this._rejectionReason = null;
    this._updatedAt = asOfDate;
  }

  reject(approverName: string, reason: string, asOfDate: Date): void {
    if (this._status !== 'PENDING_APPROVAL') {
      throw new DomainValidationError('Only pending RDOs can be rejected.');
    }
    if (!reason || reason.trim().length < 3) {
      throw new DomainValidationError('Rejection reason is required.');
    }
    this._status = 'REJECTED';
    this._approvedBy = approverName;
    this._approvedAt = asOfDate;
    this._rejectionReason = reason.trim();
    this._updatedAt = asOfDate;
  }
}
