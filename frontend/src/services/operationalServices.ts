import { httpRequest } from './httpClient';

export type WeatherCondition = 'SUNNY' | 'CLOUDY' | 'RAINY' | 'PARTLY_CLOUDY';
export type RdoStatus = 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type ActivityStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED' | 'SUSPENDED' | 'DELAYED';
export type OccurrenceSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type OccurrenceStatus = 'OPEN' | 'IN_ANALYSIS' | 'IN_RESOLUTION' | 'RESOLVED' | 'CANCELLED';

export interface RdoDTO {
  id: string;
  projectId: string;
  reportNumber: number;
  referenceDate: string;
  authorId: string;
  authorName: string;
  status: RdoStatus;
  weather: {
    morning: WeatherCondition;
    afternoon: WeatherCondition;
    night: WeatherCondition;
    favorable: boolean;
  };
  workHours: {
    startTime: string;
    breakStart: string;
    breakEnd: string;
    endTime: string;
    totalHours: number;
    stoppageReason: string | null;
  };
  laborEntries: {
    id: string;
    jobFunction: string;
    quantity: number;
    contractor: string | null;
    teamType: string | null;
    notes: string | null;
  }[];
  equipmentEntries: {
    id: string;
    equipmentName: string;
    quantity: number;
    hoursUsed: number;
    condition: string;
    notes: string | null;
  }[];
  activityEntries: {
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
  }[];
  generalNotes: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectionReason: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityDTO {
  id: string;
  projectId: string;
  name: string;
  description: string | null;
  responsibleName: string | null;
  percentComplete: number;
  status: ActivityStatus;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  version: number;
}

export interface ProfessionalDTO {
  id: string;
  projectId: string | null;
  name: string;
  jobFunction: string;
  contractor: string | null;
  isActive: boolean;
}

export interface EquipmentDTO {
  id: string;
  projectId: string | null;
  name: string;
  code: string | null;
  category: string;
  assetTag: string | null;
  condition: 'AVAILABLE' | 'IN_USE' | 'MAINTENANCE' | 'UNAVAILABLE';
  description: string | null;
}

export interface MaterialMovementDTO {
  id: string;
  projectId: string;
  materialName: string;
  category: string;
  unit: string;
  movementType: 'RECEIPT' | 'CONSUMPTION' | 'RETURN';
  quantity: number;
  supplier: string | null;
  responsibleName: string;
  movementDate: string;
  notes: string | null;
}

export interface MaterialBalanceDTO {
  materialName: string;
  category: string;
  unit: string;
  receipts: number;
  consumptions: number;
  returns: number;
  balance: number;
}

export interface OccurrenceDTO {
  id: string;
  projectId: string;
  rdoId: string | null;
  title: string;
  description: string;
  category: string;
  severity: OccurrenceSeverity;
  status: OccurrenceStatus;
  reportedBy: string;
  assignedTo: string | null;
  occurredAt: string;
  resolvedAt: string | null;
  version: number;
}

export const operationalService = {
  listRdos: (params?: { projectId?: string; status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.projectId) qs.set('projectId', params.projectId);
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const q = qs.toString();
    return httpRequest<RdoDTO[]>(q ? `/api/rdos?${q}` : '/api/rdos');
  },
  createRdo: (payload: Record<string, unknown>) =>
    httpRequest<RdoDTO>('/api/rdos', { method: 'POST', body: JSON.stringify(payload) }),
  submitRdo: (id: string, expectedVersion: number) =>
    httpRequest<RdoDTO>(`/api/rdos/${id}/submit`, {
      method: 'POST',
      body: JSON.stringify({ expectedVersion }),
    }),
  approveRdo: (id: string, expectedVersion: number) =>
    httpRequest<RdoDTO>(`/api/rdos/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ expectedVersion }),
    }),
  rejectRdo: (id: string, expectedVersion: number, reason: string) =>
    httpRequest<RdoDTO>(`/api/rdos/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ expectedVersion, reason }),
    }),

  listActivities: (projectId?: string) =>
    httpRequest<ActivityDTO[]>(projectId ? `/api/activities?projectId=${projectId}` : '/api/activities'),
  createActivity: (payload: Record<string, unknown>) =>
    httpRequest('/api/activities', { method: 'POST', body: JSON.stringify(payload) }),
  updateActivity: (id: string, payload: Record<string, unknown>) =>
    httpRequest(`/api/activities/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),

  listProfessionals: (projectId?: string) =>
    httpRequest<ProfessionalDTO[]>(
      projectId ? `/api/professionals?projectId=${projectId}` : '/api/professionals'
    ),
  createProfessional: (payload: Record<string, unknown>) =>
    httpRequest('/api/professionals', { method: 'POST', body: JSON.stringify(payload) }),

  listEquipments: (projectId?: string) =>
    httpRequest<EquipmentDTO[]>(projectId ? `/api/equipments?projectId=${projectId}` : '/api/equipments'),
  createEquipment: (payload: Record<string, unknown>) =>
    httpRequest('/api/equipments', { method: 'POST', body: JSON.stringify(payload) }),

  listMaterialMovements: (projectId?: string) =>
    httpRequest<MaterialMovementDTO[]>(
      projectId ? `/api/materials/movements?projectId=${projectId}` : '/api/materials/movements'
    ),
  listMaterialBalances: (projectId?: string) =>
    httpRequest<MaterialBalanceDTO[]>(
      projectId ? `/api/materials/balances?projectId=${projectId}` : '/api/materials/balances'
    ),
  recordMaterialMovement: (payload: Record<string, unknown>) =>
    httpRequest('/api/materials/movements', { method: 'POST', body: JSON.stringify(payload) }),

  listOccurrences: (projectId?: string) =>
    httpRequest<OccurrenceDTO[]>(projectId ? `/api/occurrences?projectId=${projectId}` : '/api/occurrences'),
  createOccurrence: (payload: Record<string, unknown>) =>
    httpRequest('/api/occurrences', { method: 'POST', body: JSON.stringify(payload) }),
  updateOccurrenceStatus: (id: string, payload: Record<string, unknown>) =>
    httpRequest(`/api/occurrences/${id}/status`, { method: 'PUT', body: JSON.stringify(payload) }),

  listAttachments: (projectId?: string) =>
    httpRequest<AttachmentDTO[]>(
      projectId ? `/api/attachments?projectId=${projectId}` : '/api/attachments'
    ),
  uploadAttachment: (formData: FormData) =>
    httpRequest<AttachmentDTO>('/api/attachments', { method: 'POST', body: formData }),
  deleteAttachment: (id: string) =>
    httpRequest<{ ok: boolean }>(`/api/attachments/${id}`, { method: 'DELETE' }),

  listComments: (entityType: 'RDO' | 'OCCURRENCE' | 'ACTIVITY', entityId: string) =>
    httpRequest<CommentDTO[]>(`/api/comments?entityType=${entityType}&entityId=${entityId}`),
  createComment: (payload: {
    projectId: string;
    entityType: 'RDO' | 'OCCURRENCE' | 'ACTIVITY';
    entityId: string;
    content: string;
  }) => httpRequest<CommentDTO>('/api/comments', { method: 'POST', body: JSON.stringify(payload) }),

  listNotifications: () => httpRequest<NotificationDTO[]>('/api/notifications'),
  markNotificationRead: (id: string) =>
    httpRequest(`/api/notifications/${id}/read`, { method: 'POST', body: '{}' }),
  markAllNotificationsRead: () =>
    httpRequest('/api/notifications/read-all', { method: 'POST', body: '{}' }),
};

export interface AttachmentDTO {
  id: string;
  projectId: string;
  entityType: string;
  entityId: string;
  mediaType: 'IMAGE' | 'VIDEO' | 'DOCUMENT';
  category: string;
  fileName: string;
  mimeType: string;
  url: string;
  caption: string | null;
  uploadedBy: string;
  createdAt: string;
}

export interface CommentDTO {
  id: string;
  entityType: string;
  entityId: string;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface NotificationDTO {
  id: string;
  title: string;
  message: string;
  linkSection: string;
  entityId: string | null;
  isRead: boolean;
  createdAt: string;
}
