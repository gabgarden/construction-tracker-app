import { FormEvent, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import {
  AuditLogDTO,
  PhaseCategory,
  ProjectStatus,
  ProjectSummary,
  StageDTO,
  UserSummaryDTO,
} from '../services/apiServices';

type ProjectTab =
  | 'overview'
  | 'rdo'
  | 'stages'
  | 'team'
  | 'equipments'
  | 'materials'
  | 'occurrences'
  | 'documents'
  | 'history';

const TABS: { id: ProjectTab; label: string }[] = [
  { id: 'overview', label: 'Visão Geral' },
  { id: 'rdo', label: 'Diário de Obra' },
  { id: 'stages', label: 'Atividades' },
  { id: 'team', label: 'Equipe' },
  { id: 'equipments', label: 'Equipamentos' },
  { id: 'materials', label: 'Materiais' },
  { id: 'occurrences', label: 'Ocorrências' },
  { id: 'documents', label: 'Documentos' },
  { id: 'history', label: 'Histórico' },
];

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'PLANNING', label: 'Planejamento' },
  { value: 'NOT_STARTED', label: 'Não iniciada' },
  { value: 'IN_PROGRESS', label: 'Em andamento' },
  { value: 'PAUSED', label: 'Paralisada' },
  { value: 'COMPLETED', label: 'Concluída' },
  { value: 'CANCELLED', label: 'Cancelada' },
  { value: 'ARCHIVED', label: 'Arquivada' },
];

interface ProjectDetailPageProps {
  project: ProjectSummary;
  stages: StageDTO[];
  categories: PhaseCategory[];
  users: UserSummaryDTO[];
  auditLogs: AuditLogDTO[];
  onBack: () => void;
  onSelectStage: (stageId: string) => void;
  onNewStage: () => void;
  onAddRoom: (projectId: string, name: string, expectedVersion: number) => Promise<void>;
  onUpdateProject: (projectId: string, payload: Record<string, unknown>) => Promise<void>;
  onUpdateMembers: (projectId: string, expectedVersion: number, memberIds: string[]) => Promise<void>;
}

export function ProjectDetailPage({
  project,
  stages,
  categories,
  users,
  auditLogs,
  onBack,
  onSelectStage,
  onNewStage,
  onAddRoom,
  onUpdateProject,
  onUpdateMembers,
}: ProjectDetailPageProps) {
  const [activeTab, setActiveTab] = useState<ProjectTab>('stages');
  const [filterPhaseId, setFilterPhaseId] = useState<string>('ALL');
  const [filterRoomId, setFilterRoomId] = useState<string>('ALL');
  const [newRoomName, setNewRoomName] = useState('');
  const [showRoomForm, setShowRoomForm] = useState(false);

  const [editStatus, setEditStatus] = useState<ProjectStatus>(project.status);
  const [editClient, setEditClient] = useState(project.clientName ?? '');
  const [editTechLead, setEditTechLead] = useState(project.technicalLead ?? '');
  const [editAddress, setEditAddress] = useState(project.address ?? '');
  const [editCity, setEditCity] = useState(project.city ?? '');
  const [editState, setEditState] = useState(project.state ?? '');

  const filteredStages = stages.filter((s) => {
    if (filterRoomId !== 'ALL' && s.roomId !== filterRoomId) return false;
    if (filterPhaseId !== 'ALL' && s.phaseCategoryId !== filterPhaseId) return false;
    return true;
  });

  const allPhotos = stages.flatMap((s) =>
    s.photos.map((p) => ({ ...p, stageTitle: s.title }))
  );

  const projectLogs = auditLogs.filter((l) => l.projectId === project.id);

  const handleAddRoom = async (e: FormEvent) => {
    e.preventDefault();
    if (!newRoomName.trim()) return;
    await onAddRoom(project.id, newRoomName, project.version);
    setNewRoomName('');
    setShowRoomForm(false);
  };

  const handleSaveOverview = async (e: FormEvent) => {
    e.preventDefault();
    await onUpdateProject(project.id, {
      expectedVersion: project.version,
      name: project.name,
      code: project.code,
      description: project.description,
      address: editAddress || null,
      city: editCity || null,
      state: editState || null,
      zipCode: project.zipCode,
      clientName: editClient || null,
      technicalLead: editTechLead || null,
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      plannedBudget: project.plannedBudget,
      status: editStatus,
    });
  };

  const toggleMember = async (uid: string) => {
    const exists = project.memberIds.includes(uid);
    const next = exists
      ? project.memberIds.filter((id) => id !== uid)
      : [...project.memberIds, uid];
    await onUpdateMembers(project.id, project.version, next);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row between">
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn-outline btn-sm" onClick={onBack}>
            <ArrowLeft size={16} /> Voltar
          </button>
          <div>
            <h2 style={{ margin: 0, fontSize: 18 }}>
              {project.code ? `[${project.code}] ` : ''}
              {project.name}
            </h2>
            <span className="muted">
              {project.clientName ? `Cliente: ${project.clientName}` : 'Obra ativa'}
            </span>
          </div>
        </div>
        <div className="row">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setShowRoomForm((v) => !v)}
          >
            <Plus size={14} /> Cômodo
          </button>
          <button type="button" className="btn-accent btn-sm" onClick={onNewStage}>
            <Plus size={14} /> Nova Etapa
          </button>
        </div>
      </div>

      <div className="tabs-scroll">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`tab-pill ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => setActiveTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {showRoomForm && (
        <form onSubmit={handleAddRoom} className="card inline-form">
          <input
            placeholder="Nome do cômodo (ex: Banheiro Suíte)"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            required
            autoFocus
          />
          <button type="submit" className="btn-primary btn-sm">
            Salvar
          </button>
        </form>
      )}

      {activeTab === 'overview' && (
        <div className="grid-2">
          <div className="card">
            <h4 style={{ marginTop: 0 }}>Dados Cadastrais & Status</h4>
            <form onSubmit={handleSaveOverview}>
              <div className="field">
                <label>Status da Obra</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as ProjectStatus)}
                >
                  {STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Cliente / Contratante</label>
                  <input value={editClient} onChange={(e) => setEditClient(e.target.value)} />
                </div>
                <div className="field">
                  <label>Responsável Técnico</label>
                  <input value={editTechLead} onChange={(e) => setEditTechLead(e.target.value)} />
                </div>
              </div>
              <div className="field">
                <label>Endereço</label>
                <input value={editAddress} onChange={(e) => setEditAddress(e.target.value)} />
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Cidade</label>
                  <input value={editCity} onChange={(e) => setEditCity(e.target.value)} />
                </div>
                <div className="field">
                  <label>Estado (UF)</label>
                  <input value={editState} onChange={(e) => setEditState(e.target.value)} />
                </div>
              </div>
              <button type="submit" className="btn-primary btn-sm">
                Salvar Alterações
              </button>
            </form>
          </div>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Resumo Financeiro da Obra</h4>
            <div className="budget-pills" style={{ marginBottom: 12 }}>
              <div>
                <div className="muted" style={{ fontSize: 11 }}>Total Previsto (Etapas)</div>
                <strong style={{ fontSize: 16 }}>
                  R$ {project.budget.totalEstimated.toFixed(2)}
                </strong>
              </div>
              <div>
                <div className="muted" style={{ fontSize: 11 }}>Efetivo / Projetado</div>
                <strong style={{ fontSize: 16, color: 'var(--accent)' }}>
                  R$ {project.budget.totalEffective.toFixed(2)}
                </strong>
              </div>
            </div>
            <div className="muted">
              Etapas concluídas: <strong>{project.budget.completedCount}</strong> de{' '}
              <strong>{project.budget.stageCount}</strong>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'stages' && (
        <>
          <div className="filter-bar">
            <select value={filterPhaseId} onChange={(e) => setFilterPhaseId(e.target.value)}>
              <option value="ALL">Todas as Fases</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select value={filterRoomId} onChange={(e) => setFilterRoomId(e.target.value)}>
              <option value="ALL">Todos os Cômodos</option>
              {project.rooms.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>

          <div className="grid-2">
            {filteredStages.map((stage) => {
              const phaseName =
                categories.find((c) => c.id === stage.phaseCategoryId)?.name ?? 'Fase';
              const roomName =
                project.rooms.find((r) => r.id === stage.roomId)?.name ?? 'Cômodo';

              return (
                <div
                  key={stage.id}
                  className="card"
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectStage(stage.id)}
                >
                  <div className="row between" style={{ marginBottom: 6 }}>
                    <strong style={{ fontSize: 15 }}>{stage.title}</strong>
                    <span
                      className={`badge ${
                        stage.status === 'COMPLETED'
                          ? 'badge-completed'
                          : stage.status === 'IN_PROGRESS'
                            ? 'badge-progress'
                            : 'badge-planned'
                      }`}
                    >
                      {stage.status === 'COMPLETED'
                        ? 'Concluída'
                        : stage.status === 'IN_PROGRESS'
                          ? 'Em Andamento'
                          : 'Planejada'}
                    </span>
                  </div>
                  <div className="muted" style={{ marginBottom: 8 }}>
                    {phaseName} • {roomName}
                  </div>
                  <div className="row between">
                    <span className="muted">
                      {stage.items.length} item(ns) • {stage.photos.length} foto(s)
                    </span>
                    <strong style={{ fontSize: 15 }}>
                      R$ {(stage.actualCost ?? stage.estimatedTotal).toFixed(2)}
                    </strong>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {activeTab === 'team' && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Usuários Associados à Obra</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {users.map((u) => {
              const isMember = project.memberIds.includes(u.id);
              return (
                <label
                  key={u.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: 8,
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    margin: 0,
                    cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    style={{ width: 'auto' }}
                    checked={isMember}
                    onChange={() => void toggleMember(u.id)}
                  />
                  <span>
                    <strong>{u.name}</strong> ({u.role}) — {u.email}
                  </span>
                </label>
              );
            })}
            {users.length === 0 && (
              <p className="muted">Cadastre usuários em Gestão → Usuários para associá-los.</p>
            )}
          </div>
        </div>
      )}

      {activeTab === 'documents' && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Galeria de Fotos das Etapas ({allPhotos.length})</h4>
          <div className="grid-3">
            {allPhotos.map((p) => (
              <div
                key={p.id}
                style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}
              >
                <img
                  src={p.url}
                  alt={p.phaseTag}
                  style={{ width: '100%', height: 150, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ padding: 8, fontSize: 12 }}>
                  <strong>{p.stageTitle}</strong>
                  <div className="muted">{p.phaseTag}</div>
                </div>
              </div>
            ))}
          </div>
          {allPhotos.length === 0 && <p className="muted">Nenhuma foto enviada nesta obra.</p>}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Histórico de Alterações da Obra</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {projectLogs.map((l) => (
              <div
                key={l.id}
                style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10, fontSize: 13 }}
              >
                <div className="row between">
                  <strong>{l.action}</strong>
                  <span className="muted">{new Date(l.createdAt).toLocaleString('pt-BR')}</span>
                </div>
                <div className="muted">Por: {l.userName}</div>
              </div>
            ))}
            {projectLogs.length === 0 && <p className="muted">Sem eventos registrados.</p>}
          </div>
        </div>
      )}

      {(activeTab === 'rdo' ||
        activeTab === 'equipments' ||
        activeTab === 'materials' ||
        activeTab === 'occurrences') && (
        <div className="card">
          <h4 style={{ marginTop: 0 }}>Módulo programado para a Fase 2</h4>
          <p className="muted" style={{ margin: 0 }}>
            Esta aba receberá os registros operacionais de <strong>{TABS.find((t) => t.id === activeTab)?.label}</strong> vinculados a esta obra na Fase 2 do plano.
          </p>
        </div>
      )}
    </div>
  );
}
