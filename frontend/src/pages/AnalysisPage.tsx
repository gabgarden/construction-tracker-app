import { Download } from 'lucide-react';
import { PhaseCategory, ProjectSummary } from '../services/apiServices';

interface AnalysisPageProps {
  projects: ProjectSummary[];
  categories: PhaseCategory[];
}

export function AnalysisPage({ projects, categories }: AnalysisPageProps) {
  const grandEstimated = projects.reduce((acc, p) => acc + p.budget.totalEstimated, 0);
  const grandEffective = projects.reduce((acc, p) => acc + p.budget.totalEffective, 0);
  const grandActual = projects.reduce((acc, p) => acc + p.budget.totalActualCompleted, 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <div className="row between" style={{ marginBottom: 10 }}>
          <h4 style={{ margin: 0 }}>Exportar Relatórios Gerenciais (CSV)</h4>
          <div className="row">
            <a href="/api/reports/export.csv?type=rdos" className="btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              <Download size={14} /> RDOs
            </a>
            <a href="/api/reports/export.csv?type=activities" className="btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              <Download size={14} /> Atividades
            </a>
            <a href="/api/reports/export.csv?type=occurrences" className="btn-outline btn-sm" style={{ textDecoration: 'none' }}>
              <Download size={14} /> Ocorrências
            </a>
          </div>
        </div>
        <div className="grid-3">
            <div>
              <div className="muted">Previsto Total</div>
              <strong style={{ fontSize: 18 }}>R$ {grandEstimated.toFixed(2)}</strong>
            </div>
            <div>
              <div className="muted">Realizado (Concluídas)</div>
              <strong style={{ fontSize: 18, color: 'var(--success)' }}>
                R$ {grandActual.toFixed(2)}
              </strong>
            </div>
            <div>
              <div className="muted">Efetivo / Projetado</div>
              <strong style={{ fontSize: 18, color: 'var(--accent)' }}>
                R$ {grandEffective.toFixed(2)}
              </strong>
            </div>
          </div>
        </div>

        {projects.map((p) => (
          <div key={p.id} className="card">
            <div className="row between" style={{ marginBottom: 8 }}>
              <strong>{p.name}</strong>
              <strong>R$ {p.budget.totalEffective.toFixed(2)}</strong>
            </div>

            {p.budget.byPhaseCategory.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="muted" style={{ fontWeight: 600 }}>Por Fase:</div>
                {p.budget.byPhaseCategory.map((g) => {
                  const catName = categories.find((c) => c.id === g.groupId)?.name ?? 'Fase';
                  return (
                    <div key={g.groupId} className="row between" style={{ fontSize: 13 }}>
                      <span>
                        {catName} ({g.completedCount}/{g.stageCount})
                      </span>
                      <span>R$ {g.estimatedTotal.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Sem etapas lançadas.</p>
            )}
          </div>
        ))}
    </div>
  );
}
