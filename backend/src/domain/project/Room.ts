import { DomainValidationError } from '../shared/DomainError.js';

export interface CreateRoomProps {
  id: string;
  projectId: string;
  name: string;
  asOfDate: Date;
}

export interface ReconstituteRoomProps {
  id: string;
  projectId: string;
  name: string;
  createdAt: Date;
}

export class Room {
  private constructor(
    public readonly id: string,
    public readonly projectId: string,
    private _name: string,
    public readonly createdAt: Date
  ) {}

  static create(props: CreateRoomProps): Room {
    if (!props.name || props.name.trim().length < 2) {
      throw new DomainValidationError('Room name must have at least 2 characters.');
    }
    return new Room(props.id, props.projectId, props.name.trim(), props.asOfDate);
  }

  static reconstitute(props: ReconstituteRoomProps): Room {
    return new Room(props.id, props.projectId, props.name, props.createdAt);
  }

  get name(): string { return this._name; }

  rename(newName: string): void {
    if (!newName || newName.trim().length < 2) {
      throw new DomainValidationError('Room name must have at least 2 characters.');
    }
    this._name = newName.trim();
  }
}
