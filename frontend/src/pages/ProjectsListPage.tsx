import { Building2, ClipboardList, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { ProjectStatus, ProjectSummary } from '../services/apiServices';

interface ProjectsListPageProps {
  projects: ProjectSummary[];
  onSelectProject: (projectId: string) => void;
  onNewProject: () => void;
}

const STATUS_META: Record<ProjectStatus, { label: string; cls: string }> = {
  PLANNING: { label: 'Planejamento', cls: 'badge-planned' },
  NOT_STARTED: { label: 'Não iniciada', cls: 'badge-planned' },
  IN_PROGRESS: { label: 'Em andamento', cls: 'badge-progress' },
  PAUSED: { label: 'Paralisada', cls: 'badge-offline' },
  COMPLETED: { label: 'Concluída', cls: 'badge-completed' },
  CANCELLED: { label: 'Cancelada', cls: 'badge-offline' },
  ARCHIVED: { label: 'Arquivada', cls: 'badge-planned' },
};

export function ProjectsListPage({
  projects,
  onSelectProject,
  onNewProject,
}: ProjectsListPageProps) {
  const [query, setQuery] = useState('');

  const filtered = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      (p.code ?? '').toLowerCase().includes(query.trim().toLowerCase()) ||
      (p.clientName ?? '').toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row between">
        <div className="inline-form" style={{ maxWidth: 360 }}>
          <Search size={16} color="#64748b" />
          <input
            placeholder="Buscar obra, código ou cliente..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <button type="button" className="btn-accent btn-sm" onClick={onNewProject}>
          <Plus size={15} /> Nova Obra
        </button>
      </div>

      <div className="project-list">
        {filtered.map((p) => {
          const st = STATUS_META[p.status] ?? STATUS_META.PLANNING;
          return (
            <button
              key={p.id}
              type="button"
              className="project-list-item"
              onClick={() => onSelectProject(p.id)}
            >
              <div className="project-thumb">
                <Building2 size={24} color="#0f3d3e" />
              </div>
              <div className="project-item-body">
                <div className="row between">
                  <span className="project-item-title">
                    {p.code ? `[${p.code}] ` : ''}
                    {p.name}
                  </span>
                  <span className={`badge ${st.cls}`}>{st.label}</span>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  {p.clientName ? `Cliente: ${p.clientName}` : 'Sem cliente'}
                  {p.city ? ` • ${p.city}${p.state ? `/${p.state}` : ''}` : ''}
                </div>
                <div className="project-item-meta" style={{ marginTop: 4 }}>
                  <span>
                    <ClipboardList size={13} style={{ verticalAlign: 'middle', marginRight: 3 }} />
                    {p.budget.completedCount}/{p.budget.stageCount} etapas
                  </span>
                  <span>•</span>
                  <strong>R$ {p.budget.totalEffective.toFixed(2)}</strong>
                </div>
              </div>
            </button>
          );
        })}

        {filtered.length === 0 && (
          <div style={{ textAlign: 'center', padding: 32 }}>
            <p className="muted" style={{ margin: 0 }}>
              Nenhuma obra encontrada. Clique em <strong>Nova Obra</strong> para cadastrar.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
