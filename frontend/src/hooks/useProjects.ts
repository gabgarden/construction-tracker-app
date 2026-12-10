import { useCallback, useEffect, useState } from 'react';
import {
  categoryService,
  PhaseCategory,
  projectService,
  ProjectSummary,
} from '../services/apiServices';
import { loadCache, saveCache } from '../services/offlineStore';

export function useProjects(enabled: boolean) {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [categories, setCategories] = useState<PhaseCategory[]>([]);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    try {
      const [projList, catList] = await Promise.all([
        projectService.list(),
        categoryService.list(),
      ]);
      setProjects(projList);
      setCategories(catList);
      await Promise.all([
        saveCache('projects', projList),
        saveCache('categories', catList),
      ]);
    } catch {
      const [cachedProj, cachedCat] = await Promise.all([
        loadCache<ProjectSummary[]>('projects'),
        loadCache<PhaseCategory[]>('categories'),
      ]);
      if (cachedProj) setProjects(cachedProj);
      if (cachedCat) setCategories(cachedCat);
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createProject = async (payload: Parameters<typeof projectService.create>[0]) => {
    await projectService.create(payload);
    await reload();
  };

  const updateProject = async (projectId: string, payload: Record<string, unknown>) => {
    await projectService.update(projectId, payload);
    await reload();
  };

  const updateProjectMembers = async (
    projectId: string,
    expectedVersion: number,
    memberIds: string[]
  ) => {
    await projectService.updateMembers(projectId, expectedVersion, memberIds);
    await reload();
  };

  const addRoom = async (projectId: string, name: string, expectedVersion: number) => {
    await projectService.addRoom(projectId, name, expectedVersion);
    await reload();
  };

  const createCategory = async (name: string) => {
    await categoryService.create(name);
    await reload();
  };

  return {
    projects,
    categories,
    loading,
    reload,
    createProject,
    updateProject,
    updateProjectMembers,
    addRoom,
    createCategory,
  };
}
