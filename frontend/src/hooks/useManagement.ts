import { useCallback, useEffect, useState } from 'react';
import {
  AuditLogDTO,
  CompanyDTO,
  DashboardDTO,
  dashboardService,
  organizationService,
  RoleName,
  TeamDTO,
  UserSummaryDTO,
} from '../services/apiServices';

export function useManagement(enabled: boolean, role?: RoleName, activeProjectId?: string | null) {
  const [dashboard, setDashboard] = useState<DashboardDTO | null>(null);
  const [company, setCompany] = useState<CompanyDTO | null>(null);
  const [users, setUsers] = useState<UserSummaryDTO[]>([]);
  const [teams, setTeams] = useState<TeamDTO[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDTO[]>([]);

  const reloadDashboard = useCallback(async () => {
    if (!enabled) return;
    try {
      const data = await dashboardService.get(activeProjectId ?? undefined);
      setDashboard(data);
    } catch {
      // ignore offline
    }
  }, [enabled, activeProjectId]);

  const reloadOrg = useCallback(async () => {
    if (!enabled) return;
    try {
      const comp = await organizationService.getCompany();
      setCompany(comp);
      const tList = await organizationService.listTeams();
      setTeams(tList);
      if (role === 'ADMIN') {
        const uList = await organizationService.listUsers();
        setUsers(uList);
      }
      if (role === 'ADMIN' || role === 'ENGINEER' || role === 'INSPECTOR') {
        const logs = await organizationService.listAuditLogs(activeProjectId ?? undefined);
        setAuditLogs(logs);
      }
    } catch {
      // ignore permission/offline
    }
  }, [enabled, role, activeProjectId]);

  useEffect(() => {
    void reloadDashboard();
    void reloadOrg();
  }, [reloadDashboard, reloadOrg]);

  const createUser = async (payload: {
    name: string;
    email: string;
    password: string;
    role: RoleName;
  }) => {
    await organizationService.createUser(payload);
    await reloadOrg();
  };

  const updateUser = async (
    id: string,
    payload: { name: string; role: RoleName; isActive: boolean }
  ) => {
    await organizationService.updateUser(id, payload);
    await reloadOrg();
  };

  const saveTeam = async (payload: { id?: string; name: string; memberIds: string[] }) => {
    await organizationService.saveTeam(payload);
    await reloadOrg();
  };

  const updateCompany = async (name: string, cnpj?: string) => {
    const updated = await organizationService.updateCompany(name, cnpj);
    setCompany(updated);
  };

  return {
    dashboard,
    company,
    users,
    teams,
    auditLogs,
    reloadDashboard,
    reloadOrg,
    createUser,
    updateUser,
    saveTeam,
    updateCompany,
  };
}
