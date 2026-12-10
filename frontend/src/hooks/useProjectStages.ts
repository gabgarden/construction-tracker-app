import { useCallback, useEffect, useState } from 'react';
import {
  PhotoPhaseTag,
  StageDTO,
  stageService,
} from '../services/apiServices';
import {
  compressImage,
  enqueueMutation,
  loadCache,
  saveCache,
} from '../services/offlineStore';

export function useProjectStages(
  projectId: string | null,
  onAfterMutation?: () => void
) {
  const [stages, setStages] = useState<StageDTO[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!projectId) {
      setStages([]);
      return;
    }
    setLoading(true);
    try {
      const list = await stageService.listByProject(projectId);
      setStages(list);
      await saveCache(`stages:${projectId}`, list);
    } catch {
      const cached = await loadCache<StageDTO[]>(`stages:${projectId}`);
      if (cached) setStages(cached);
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createStage = async (payload: {
    phaseCategoryId: string;
    roomId: string;
    title: string;
    description?: string;
  }) => {
    if (!projectId) return;
    await stageService.create(projectId, payload);
    await reload();
    onAfterMutation?.();
  };

  const addItem = async (stageId: string, payload: Record<string, unknown>) => {
    await stageService.addItem(stageId, payload);
    await reload();
    onAfterMutation?.();
  };

  const startStage = async (stageId: string, expectedVersion: number) => {
    if (!navigator.onLine) {
      await enqueueMutation({
        url: `/api/stages/${stageId}/start`,
        method: 'POST',
        bodyJson: JSON.stringify({ expectedVersion }),
      });
      setStages((prev) =>
        prev.map((s) => (s.id === stageId ? { ...s, status: 'IN_PROGRESS' } : s))
      );
      onAfterMutation?.();
      return;
    }
    await stageService.start(stageId, expectedVersion);
    await reload();
    onAfterMutation?.();
  };

  const completeStage = async (
    stageId: string,
    payload: {
      expectedVersion: number;
      usedEstimatedCost: boolean;
      actualCost?: number;
      varianceNotes?: string;
    }
  ) => {
    if (!navigator.onLine) {
      await enqueueMutation({
        url: `/api/stages/${stageId}/complete`,
        method: 'POST',
        bodyJson: JSON.stringify(payload),
      });
      setStages((prev) =>
        prev.map((s) =>
          s.id === stageId
            ? {
                ...s,
                status: 'COMPLETED',
                actualCost: payload.usedEstimatedCost
                  ? s.estimatedTotal
                  : (payload.actualCost ?? s.estimatedTotal),
              }
            : s
        )
      );
      onAfterMutation?.();
      return;
    }
    await stageService.complete(stageId, payload);
    await reload();
    onAfterMutation?.();
  };

  const uploadPhoto = async (
    stageId: string,
    expectedVersion: number,
    phaseTag: PhotoPhaseTag,
    file: File
  ) => {
    const compressed = await compressImage(file);
    const form = new FormData();
    form.append('expectedVersion', String(expectedVersion));
    form.append('phaseTag', phaseTag);
    form.append('file', compressed, file.name);
    await stageService.uploadPhoto(stageId, form);
    await reload();
  };

  return {
    stages,
    loading,
    reload,
    createStage,
    addItem,
    startStage,
    completeStage,
    uploadPhoto,
  };
}
