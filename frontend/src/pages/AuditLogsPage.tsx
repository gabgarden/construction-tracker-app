import { History } from 'lucide-react';
import { AuditLogDTO } from '../services/apiServices';

interface AuditLogsPageProps {
  logs: AuditLogDTO[];
}

export function AuditLogsPage({ logs }: AuditLogsPageProps) {
  return (
    <div className="card">
      <div className="row" style={{ marginBottom: 12 }}>
        <History size={18} color="#0f3d3e" />
        <h3 style={{ margin: 0 }}>Histórico de Auditoria ({logs.length})</h3>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {logs.map((l) => (
          <div
            key={l.id}
            style={{
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: 10,
              fontSize: 13,
            }}
          >
            <div className="row between">
              <strong>
                {l.action} • {l.entityType}
              </strong>
              <span className="muted">{new Date(l.createdAt).toLocaleString('pt-BR')}</span>
            </div>
            <div className="muted">Responsável: {l.userName}</div>
          </div>
        ))}
        {logs.length === 0 && (
          <p className="muted">Nenhum evento de auditoria registrado ainda.</p>
        )}
      </div>
    </div>
  );
}
