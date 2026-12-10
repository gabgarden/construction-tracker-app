import { DomainValidationError, NotFoundError } from '../shared/DomainError.js';
import { Money } from '../shared/Money.js';
import { Room } from './Room.js';

export type ProjectStatus =
  | 'PLANNING'
  | 'NOT_STARTED'
  | 'IN_PROGRESS'
  | 'PAUSED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'ARCHIVED';

export interface ProjectDetailsInput {
  name: string;
  code?: string | null;
  description?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  zipCode?: string | null;
  clientName?: string | null;
  technicalLead?: string | null;
  startDate?: Date | null;
  expectedEndDate?: Date | null;
  plannedBudget?: Money | null;
  status?: ProjectStatus;
}

export interface CreateProjectProps extends ProjectDetailsInput {
  id: string;
  ownerId: string;
  companyId: string | null;
  defaultRoomId: string;
  asOfDate: Date;
}

export interface ReconstituteProjectProps {
  id: string;
  ownerId: string;
  companyId: string | null;
  name: string;
  code: string | null;
  description: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zipCode: string | null;
  clientName: string | null;
  technicalLead: string | null;
  startDate: Date | null;
  expectedEndDate: Date | null;
  actualEndDate: Date | null;
  plannedBudget: Money | null;
  status: ProjectStatus;
  rooms: Room[];
  memberIds: string[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export class ConstructionProject {
  private constructor(
    public readonly id: string,
    public readonly ownerId: string,
    public readonly companyId: string | null,
    private _name: string,
    private _code: string | null,
    private _description: string | null,
    private _address: string | null,
    private _city: string | null,
    private _state: string | null,
    private _zipCode: string | null,
    private _clientName: string | null,
    private _technicalLead: string | null,
    private _startDate: Date | null,
    private _expectedEndDate: Date | null,
    private _actualEndDate: Date | null,
    private _plannedBudget: Money | null,
    private _status: ProjectStatus,
    private _rooms: Room[],
    private _memberIds: string[],
    private _version: number,
    public readonly createdAt: Date,
    private _updatedAt: Date
  ) {}

  static create(props: CreateProjectProps): ConstructionProject {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Project name must have at least 2 characters.');
    }

    const defaultRoom = Room.create({
      id: props.defaultRoomId,
      projectId: props.id,
      name: 'Área Geral',
      asOfDate: props.asOfDate,
    });

    return new ConstructionProject(
      props.id,
      props.ownerId,
      props.companyId,
      props.name.trim(),
      props.code?.trim() || null,
      props.description?.trim() || null,
      props.address?.trim() || null,
      props.city?.trim() || null,
      props.state?.trim() || null,
      props.zipCode?.trim() || null,
      props.clientName?.trim() || null,
      props.technicalLead?.trim() || null,
      props.startDate ?? null,
      props.expectedEndDate ?? null,
      null,
      props.plannedBudget ?? null,
      props.status ?? 'PLANNING',
      [defaultRoom],
      [props.ownerId],
      1,
      props.asOfDate,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteProjectProps): ConstructionProject {
    return new ConstructionProject(
      props.id,
      props.ownerId,
      props.companyId,
      props.name,
      props.code,
      props.description,
      props.address,
      props.city,
      props.state,
      props.zipCode,
      props.clientName,
      props.technicalLead,
      props.startDate,
      props.expectedEndDate,
      props.actualEndDate,
      props.plannedBudget,
      props.status,
      [...props.rooms],
      [...props.memberIds],
      props.version,
      props.createdAt,
      props.updatedAt
    );
  }

  get name(): string { return this._name; }
  get code(): string | null { return this._code; }
  get description(): string | null { return this._description; }
  get address(): string | null { return this._address; }
  get city(): string | null { return this._city; }
  get state(): string | null { return this._state; }
  get zipCode(): string | null { return this._zipCode; }
  get clientName(): string | null { return this._clientName; }
  get technicalLead(): string | null { return this._technicalLead; }
  get startDate(): Date | null { return this._startDate; }
  get expectedEndDate(): Date | null { return this._expectedEndDate; }
  get actualEndDate(): Date | null { return this._actualEndDate; }
  get plannedBudget(): Money | null { return this._plannedBudget; }
  get status(): ProjectStatus { return this._status; }
  get rooms(): readonly Room[] { return [...this._rooms]; }
  get memberIds(): readonly string[] { return [...this._memberIds]; }
  get version(): number { return this._version; }
  get updatedAt(): Date { return this._updatedAt; }

  updateDetails(input: ProjectDetailsInput, asOfDate: Date): void {
    if (!input.name || input.name.trim().length < 2) {
      throw new DomainValidationError('Project name must have at least 2 characters.');
    }
    this._name = input.name.trim();
    this._code = input.code?.trim() || null;
    this._description = input.description?.trim() || null;
    this._address = input.address?.trim() || null;
    this._city = input.city?.trim() || null;
    this._state = input.state?.trim() || null;
    this._zipCode = input.zipCode?.trim() || null;
    this._clientName = input.clientName?.trim() || null;
    this._technicalLead = input.technicalLead?.trim() || null;
    this._startDate = input.startDate ?? null;
    this._expectedEndDate = input.expectedEndDate ?? null;
    this._plannedBudget = input.plannedBudget ?? null;
    if (input.status) {
      this.changeStatus(input.status, asOfDate);
    } else {
      this._updatedAt = asOfDate;
    }
  }

  changeStatus(newStatus: ProjectStatus, asOfDate: Date): void {
    this._status = newStatus;
    if (newStatus === 'COMPLETED' && !this._actualEndDate) {
      this._actualEndDate = asOfDate;
    } else if (newStatus !== 'COMPLETED' && newStatus !== 'ARCHIVED') {
      this._actualEndDate = null;
    }
    this._updatedAt = asOfDate;
  }

  setMembers(memberIds: string[], asOfDate: Date): void {
    this._memberIds = Array.from(new Set([this.ownerId, ...memberIds]));
    this._updatedAt = asOfDate;
  }

  addRoom(room: Room, asOfDate: Date): void {
    const duplicate = this._rooms.some(
      (r) => r.name.toLowerCase() === room.name.toLowerCase()
    );
    if (duplicate) {
      throw new DomainValidationError(`Room '${room.name}' already exists in this project.`);
    }
    this._rooms.push(room);
    this._updatedAt = asOfDate;
  }

  ensureRoomExists(roomId: string): void {
    if (!this._rooms.some((r) => r.id === roomId)) {
      throw new NotFoundError('Room', roomId);
    }
  }
}
