import { Activity } from '../operations/Activity.js';
import {
  AttendanceRecord,
  Equipment,
  Professional,
} from '../operations/EquipmentAndLabor.js';
import { MaterialMovement } from '../operations/MaterialMovement.js';
import { Occurrence } from '../operations/Occurrence.js';
import { Rdo } from '../rdo/Rdo.js';

export interface ActivityRepository {
  findByCompany(companyId: string, projectId?: string): Promise<Activity[]>;
  findById(id: string, companyId: string): Promise<Activity | null>;
  save(activity: Activity, expectedVersion?: number): Promise<void>;
  delete(id: string, companyId: string): Promise<void>;
}

export interface EquipmentRepository {
  findByCompany(companyId: string, projectId?: string): Promise<Equipment[]>;
  save(equipment: Equipment): Promise<void>;
}

export interface LaborRepository {
  findProfessionals(companyId: string, projectId?: string): Promise<Professional[]>;
  saveProfessional(prof: Professional): Promise<void>;
  findAttendance(projectId: string, referenceDate?: string): Promise<AttendanceRecord[]>;
  saveAttendance(record: AttendanceRecord): Promise<void>;
}

export interface MaterialMovementRepository {
  findByCompany(companyId: string, projectId?: string): Promise<MaterialMovement[]>;
  save(movement: MaterialMovement): Promise<void>;
}

export interface OccurrenceRepository {
  findByCompany(companyId: string, projectId?: string): Promise<Occurrence[]>;
  findById(id: string, companyId: string): Promise<Occurrence | null>;
  save(occurrence: Occurrence, expectedVersion?: number): Promise<void>;
}

export interface RdoRepository {
  findByCompany(
    companyId: string,
    filters?: { projectId?: string; status?: string; search?: string }
  ): Promise<Rdo[]>;
  findById(id: string, companyId: string): Promise<Rdo | null>;
  nextReportNumber(projectId: string): Promise<number>;
  save(rdo: Rdo, expectedVersion?: number): Promise<void>;
}
