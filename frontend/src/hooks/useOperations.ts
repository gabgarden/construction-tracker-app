import { useCallback, useEffect, useState } from 'react';
import {
  enqueueMutation,
  loadCache,
  saveCache,
} from '../services/offlineStore';
import {
  ActivityDTO,
  EquipmentDTO,
  MaterialBalanceDTO,
  MaterialMovementDTO,
  OccurrenceDTO,
  operationalService,
  ProfessionalDTO,
  RdoDTO,
} from '../services/operationalServices';

export function useOperations(enabled: boolean, projectId?: string | null) {
  const [rdos, setRdos] = useState<RdoDTO[]>([]);
  const [activities, setActivities] = useState<ActivityDTO[]>([]);
  const [professionals, setProfessionals] = useState<ProfessionalDTO[]>([]);
  const [equipments, setEquipments] = useState<EquipmentDTO[]>([]);
  const [movements, setMovements] = useState<MaterialMovementDTO[]>([]);
  const [balances, setBalances] = useState<MaterialBalanceDTO[]>([]);
  const [occurrences, setOccurrences] = useState<OccurrenceDTO[]>([]);

  const cacheScope = projectId ?? 'all';

  const reloadAll = useCallback(async () => {
    if (!enabled) return;
    const pid = projectId ?? undefined;
    try {
      const [r, a, p, e, m, b, o] = await Promise.all([
        operationalService.listRdos({ projectId: pid }),
        operationalService.listActivities(pid),
        operationalService.listProfessionals(pid),
        operationalService.listEquipments(pid),
        operationalService.listMaterialMovements(pid),
        operationalService.listMaterialBalances(pid),
        operationalService.listOccurrences(pid),
      ]);
      setRdos(r);
      setActivities(a);
      setProfessionals(p);
      setEquipments(e);
      setMovements(m);
      setBalances(b);
      setOccurrences(o);
      await saveCache(`ops:${cacheScope}`, { r, a, p, e, m, b, o });
    } catch {
      const cached = await loadCache<{
        r: RdoDTO[];
        a: ActivityDTO[];
        p: ProfessionalDTO[];
        e: EquipmentDTO[];
        m: MaterialMovementDTO[];
        b: MaterialBalanceDTO[];
        o: OccurrenceDTO[];
      }>(`ops:${cacheScope}`);
      if (cached) {
        setRdos(cached.r);
        setActivities(cached.a);
        setProfessionals(cached.p);
        setEquipments(cached.e);
        setMovements(cached.m);
        setBalances(cached.b);
        setOccurrences(cached.o);
      }
    }
  }, [enabled, projectId, cacheScope]);

  useEffect(() => {
    void reloadAll();
  }, [reloadAll]);

  return {
    rdos,
    activities,
    professionals,
    equipments,
    movements,
    balances,
    occurrences,
    reloadAll,
    createRdo: async (payload: Record<string, unknown>) => {
      if (!navigator.onLine) {
        await enqueueMutation({
          url: '/api/rdos',
          method: 'POST',
          bodyJson: JSON.stringify(payload),
        });
        const optimistic: RdoDTO = {
          id: `offline-${Date.now()}`,
          projectId: String(payload.projectId ?? ''),
          reportNumber: rdos.length + 1,
          referenceDate: String(payload.referenceDate ?? new Date().toISOString().slice(0, 10)),
          authorId: 'offline',
          authorName: 'Modo Offline',
          status: 'DRAFT',
          weather: payload.weather as any,
          workHours: payload.workHours as any,
          laborEntries: (payload.laborEntries as any) ?? [],
          equipmentEntries: (payload.equipmentEntries as any) ?? [],
          activityEntries: (payload.activityEntries as any) ?? [],
          generalNotes: (payload.generalNotes as string) ?? null,
          approvedBy: null,
          approvedAt: null,
          rejectionReason: null,
          version: 1,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        setRdos((prev) => [optimistic, ...prev]);
        return;
      }
      await operationalService.createRdo(payload);
      await reloadAll();
    },
    submitRdo: async (id: string, expectedVersion: number) => {
      await operationalService.submitRdo(id, expectedVersion);
      await reloadAll();
    },
    approveRdo: async (id: string, expectedVersion: number) => {
      await operationalService.approveRdo(id, expectedVersion);
      await reloadAll();
    },
    rejectRdo: async (id: string, expectedVersion: number, reason: string) => {
      await operationalService.rejectRdo(id, expectedVersion, reason);
      await reloadAll();
    },
    createActivity: async (payload: Record<string, unknown>) => {
      await operationalService.createActivity(payload);
      await reloadAll();
    },
    updateActivity: async (id: string, payload: Record<string, unknown>) => {
      if (!navigator.onLine) {
        await enqueueMutation({
          url: `/api/activities/${id}`,
          method: 'PUT',
          bodyJson: JSON.stringify(payload),
        });
        setActivities((prev) =>
          prev.map((a) =>
            a.id === id
              ? { ...a, percentComplete: Number(payload.percentComplete ?? a.percentComplete) }
              : a
          )
        );
        return;
      }
      await operationalService.updateActivity(id, payload);
      await reloadAll();
    },
    createProfessional: async (payload: Record<string, unknown>) => {
      await operationalService.createProfessional(payload);
      await reloadAll();
    },
    createEquipment: async (payload: Record<string, unknown>) => {
      await operationalService.createEquipment(payload);
      await reloadAll();
    },
    recordMaterialMovement: async (payload: Record<string, unknown>) => {
      await operationalService.recordMaterialMovement(payload);
      await reloadAll();
    },
    createOccurrence: async (payload: Record<string, unknown>) => {
      if (!navigator.onLine) {
        await enqueueMutation({
          url: '/api/occurrences',
          method: 'POST',
          bodyJson: JSON.stringify(payload),
        });
        const optimistic: OccurrenceDTO = {
          id: `offline-${Date.now()}`,
          projectId: String(payload.projectId ?? ''),
          rdoId: null,
          title: String(payload.title ?? ''),
          description: String(payload.description ?? ''),
          category: String(payload.category ?? 'EXECUTION'),
          severity: (payload.severity as any) ?? 'MEDIUM',
          status: 'OPEN',
          reportedBy: 'Modo Offline',
          assignedTo: null,
          occurredAt: new Date().toISOString(),
          resolvedAt: null,
          version: 1,
        };
        setOccurrences((prev) => [optimistic, ...prev]);
        return;
      }
      await operationalService.createOccurrence(payload);
      await reloadAll();
    },
    updateOccurrenceStatus: async (id: string, payload: Record<string, unknown>) => {
      await operationalService.updateOccurrenceStatus(id, payload);
      await reloadAll();
    },
  };
}
