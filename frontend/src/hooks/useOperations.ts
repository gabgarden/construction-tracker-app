import { useCallback, useEffect, useState } from 'react';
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
    } catch {
      // ignore offline
    }
  }, [enabled, projectId]);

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
      await operationalService.createOccurrence(payload);
      await reloadAll();
    },
    updateOccurrenceStatus: async (id: string, payload: Record<string, unknown>) => {
      await operationalService.updateOccurrenceStatus(id, payload);
      await reloadAll();
    },
  };
}
