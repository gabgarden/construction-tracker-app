import { DomainValidationError } from '../shared/DomainError.js';

export type EquipmentCondition = 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'UNAVAILABLE';

export interface EquipmentProps {
  id: string;
  companyId: string;
  projectId: string | null;
  name: string;
  code: string | null;
  category: string;
  assetTag: string | null;
  condition: EquipmentCondition;
  description: string | null;
  createdAt: Date;
}

export class Equipment {
  private constructor(public readonly props: EquipmentProps) {}

  static create(input: Omit<EquipmentProps, 'createdAt'> & { asOfDate: Date }): Equipment {
    if (!input.name || input.name.trim().length < 2) {
      throw new DomainValidationError('Equipment name must have at least 2 characters.');
    }
    return new Equipment({
      ...input,
      name: input.name.trim(),
      code: input.code?.trim() || null,
      category: input.category?.trim() || 'Geral',
      assetTag: input.assetTag?.trim() || null,
      description: input.description?.trim() || null,
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: EquipmentProps): Equipment {
    return new Equipment(props);
  }
}

export interface ProfessionalProps {
  id: string;
  companyId: string;
  projectId: string | null;
  name: string;
  jobFunction: string;
  contractor: string | null;
  isActive: boolean;
  createdAt: Date;
}

export class Professional {
  private constructor(public readonly props: ProfessionalProps) {}

  static create(
    input: Omit<ProfessionalProps, 'createdAt' | 'isActive'> & { asOfDate: Date }
  ): Professional {
    if (!input.name || input.name.trim().length < 2) {
      throw new DomainValidationError('Professional name must have at least 2 characters.');
    }
    if (!input.jobFunction || input.jobFunction.trim().length < 2) {
      throw new DomainValidationError('Job function is required.');
    }
    return new Professional({
      ...input,
      name: input.name.trim(),
      jobFunction: input.jobFunction.trim(),
      contractor: input.contractor?.trim() || null,
      isActive: true,
      createdAt: input.asOfDate,
    });
  }

  static reconstitute(props: ProfessionalProps): Professional {
    return new Professional(props);
  }
}

export interface AttendanceRecord {
  id: string;
  companyId: string;
  projectId: string;
  professionalId: string;
  professionalName: string;
  jobFunction: string;
  referenceDate: string;
  present: boolean;
  notes: string | null;
}
