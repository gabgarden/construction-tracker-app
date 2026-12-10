import { Building2, CheckCircle2, Clock, PauseCircle } from 'lucide-react';
import { DashboardDTO, ProjectStatus } from '../services/apiServices';

interface DashboardPageProps {
  dashboard: DashboardDTO | null;
  onSelectProject: (projectId: string) => void;
}

const STATUS_LABELS: Record<ProjectStatus, { label: string; color: string }> = {
  PLANNING: { label: 'Planejamento', color: '#64748b' },
  NOT_STARTED: { label: 'Não iniciada', color: '#64748b' },
  IN_PROGRESS: { label: 'Em andamento', color: '#2563eb' },
  PAUSED: { label: 'Paralisada', color: '#dc2626' },
  COMPLETED: { label: 'Concluída', color: '#059669' },
  CANCELLED: { label: 'Cancelada', color: '#dc2626' },
  ARCHIVED: { label: 'Arquivada', color: '#94a3b8' },
};

export function DashboardPage({ dashboard, onSelectProject }: DashboardPageProps) {
  if (!dashboard) {
    return <div className="muted">Carregando indicadores...</div>;
  }

  const maxStatusCount = Math.max(1, ...Object.values(dashboard.byStatus));
  const stageProgress =
    dashboard.totalStages > 0
      ? Math.round((dashboard.completedStages / dashboard.totalStages) * 100)
      : 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="kpi-grid">
        <div className="card kpi-card">
          <div className="row between">
            <span className="muted">Total de Obras</span>
            <Building2 size={18} color="#0f3d3e" />
          </div>
          <strong className="kpi-value">{dashboard.totalProjects}</strong>
        </div>

        <div className="card kpi-card">
          <div className="row between">
            <span className="muted">Em Andamento</span>
            <Clock size={18} color="#2563eb" />
          </div>
          <strong className="kpi-value" style={{ color: '#2563eb' }}>
            {dashboard.byStatus.IN_PROGRESS}
          </strong>
        </div>

        <div className="card kpi-card">
          <div className="row between">
            <span className="muted">Concluídas</span>
            <CheckCircle2 size={18} color="#059669" />
          </div>
          <strong className="kpi-value" style={{ color: '#059669' }}>
            {dashboard.byStatus.COMPLETED}
          </strong>
        </div>

        <div className="card kpi-card">
          <div className="row between">
            <span className="muted">Paralisadas</span>
            <PauseCircle size={18} color="#dc2626" />
          </div>
          <strong className="kpi-value" style={{ color: '#dc2626' }}>
            {dashboard.byStatus.PAUSED}
          </strong>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <h4 style={{ marginTop: 0, marginBottom: 12 }}>Distribuição por Status</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {(Object.keys(STATUS_LABELS) as ProjectStatus[])
              .filter((k) => k !== 'ARCHIVED')
              .map((status) => {
                const count = dashboard.byStatus[status] ?? 0;
                const pct = Math.round((count / maxStatusCount) * 100);
                return (
                  <div key={status}>
                    <div className="row between" style={{ fontSize: 13, marginBottom: 4 }}>
                      <span>{STATUS_LABELS[status].label}</span>
                      <strong>{count}</strong>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${pct}%`,
                          background: STATUS_LABELS[status].color,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>

        <div className="card">
          <h4 style={{ marginTop: 0, marginBottom: 12 }}>Evolução de Etapas e Orçamento</h4>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <div className="row between" style={{ fontSize: 13, marginBottom: 4 }}>
                <span>Etapas Concluídas ({dashboard.completedStages}/{dashboard.totalStages})</span>
                <strong>{stageProgress}%</strong>
              </div>
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${stageProgress}%`, background: '#059669' }}
                />
              </div>
            </div>

            <div className="grid-2" style={{ marginTop: 6 }}>
              <div style={{ background: 'var(--surface-alt)', padding: 12, borderRadius: 8 }}>
                <div className="muted" style={{ fontSize: 12 }}>Orçamento Previsto</div>
                <strong style={{ fontSize: 16 }}>
                  R$ {dashboard.totalEstimatedBudget.toFixed(2)}
                </strong>
              </div>
              <div style={{ background: 'var(--surface-alt)', padding: 12, borderRadius: 8 }}>
                <div className="muted" style={{ fontSize: 12 }}>Efetivo / Projetado</div>
                <strong style={{ fontSize: 16, color: 'var(--accent)' }}>
                  R$ {dashboard.totalEffectiveBudget.toFixed(2)}
                </strong>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <h4 style={{ marginTop: 0, marginBottom: 12 }}>Obras Recentes</h4>
        <div className="project-list">
          {dashboard.recentProjects.map((p) => (
            <button
              key={p.id}
              type="button"
              className="project-list-item"
              onClick={() => onSelectProject(p.id)}
            >
              <div className="project-item-body">
                <div className="row between">
                  <strong className="project-item-title">{p.name}</strong>
                  <span className="badge badge-planned">
                    {STATUS_LABELS[p.status]?.label ?? p.status}
                  </span>
                </div>
                <div className="project-item-meta" style={{ marginTop: 4 }}>
                  <span>{p.budget.completedCount}/{p.budget.stageCount} etapas</span>
                  <span>•</span>
                  <strong>R$ {p.budget.totalEffective.toFixed(2)}</strong>
                </div>
              </div>
            </button>
          ))}
          {dashboard.recentProjects.length === 0 && (
            <p className="muted" style={{ padding: 16, margin: 0 }}>
              Nenhuma obra cadastrada ainda.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
