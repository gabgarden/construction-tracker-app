import { DomainValidationError } from '../shared/DomainError.js';

export type PhotoPhaseTag = 'BEFORE' | 'DURING' | 'AFTER' | 'REFERENCE';

export interface CreateStagePhotoProps {
  id: string;
  stageId: string;
  storageKey: string;
  phaseTag: PhotoPhaseTag;
  asOfDate: Date;
}

export interface ReconstituteStagePhotoProps {
  id: string;
  stageId: string;
  storageKey: string;
  phaseTag: PhotoPhaseTag;
  createdAt: Date;
}

export class StagePhoto {
  private constructor(
    public readonly id: string,
    public readonly stageId: string,
    public readonly storageKey: string,
    public readonly phaseTag: PhotoPhaseTag,
    public readonly createdAt: Date
  ) {}

  static create(props: CreateStagePhotoProps): StagePhoto {
    if (!props.storageKey || props.storageKey.trim().length === 0) {
      throw new DomainValidationError('Photo storage key cannot be empty.');
    }
    return new StagePhoto(
      props.id,
      props.stageId,
      props.storageKey.trim(),
      props.phaseTag,
      props.asOfDate
    );
  }

  static reconstitute(props: ReconstituteStagePhotoProps): StagePhoto {
    return new StagePhoto(
      props.id,
      props.stageId,
      props.storageKey,
      props.phaseTag,
      props.createdAt
    );
  }
}
