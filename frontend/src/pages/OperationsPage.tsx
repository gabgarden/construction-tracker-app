import { FormEvent, useState } from 'react';
import { AlertTriangle, CheckSquare, HardHat, Package, Plus, Wrench } from 'lucide-react';
import { ProjectSummary } from '../services/apiServices';
import {
  ActivityDTO,
  EquipmentDTO,
  MaterialBalanceDTO,
  MaterialMovementDTO,
  OccurrenceDTO,
  OccurrenceSeverity,
  ProfessionalDTO,
} from '../services/operationalServices';

export type OpsSubTab = 'activities' | 'labor' | 'equipments' | 'materials' | 'occurrences';

interface OperationsPageProps {
  initialTab?: OpsSubTab;
  projects: ProjectSummary[];
  activities: ActivityDTO[];
  professionals: ProfessionalDTO[];
  equipments: EquipmentDTO[];
  movements: MaterialMovementDTO[];
  balances: MaterialBalanceDTO[];
  occurrences: OccurrenceDTO[];
  onCreateActivity: (p: Record<string, unknown>) => Promise<void>;
  onUpdateActivity: (id: string, p: Record<string, unknown>) => Promise<void>;
  onCreateProfessional: (p: Record<string, unknown>) => Promise<void>;
  onCreateEquipment: (p: Record<string, unknown>) => Promise<void>;
  onRecordMovement: (p: Record<string, unknown>) => Promise<void>;
  onCreateOccurrence: (p: Record<string, unknown>) => Promise<void>;
  onUpdateOccurrence: (id: string, p: Record<string, unknown>) => Promise<void>;
}

export function OperationsPage({
  initialTab = 'activities',
  projects,
  activities,
  professionals,
  equipments,
  movements,
  balances,
  occurrences,
  onCreateActivity,
  onUpdateActivity,
  onCreateProfessional,
  onCreateEquipment,
  onRecordMovement,
  onCreateOccurrence,
  onUpdateOccurrence,
}: OperationsPageProps) {
  const [tab, setTab] = useState<OpsSubTab>(initialTab);
  const defaultProj = projects[0]?.id ?? '';

  const [actName, setActName] = useState('');
  const [actProj, setActProj] = useState(defaultProj);
  const [actResp, setActResp] = useState('');

  const [profName, setProfName] = useState('');
  const [profFunc, setProfFunc] = useState('');

  const [eqName, setEqName] = useState('');
  const [eqCat, setEqCat] = useState('Geral');

  const [matName, setMatName] = useState('');
  const [matProj, setMatProj] = useState(defaultProj);
  const [matType, setMatType] = useState<'RECEIPT' | 'CONSUMPTION' | 'RETURN'>('RECEIPT');
  const [matQty, setMatQty] = useState('1');
  const [matUnit, setMatUnit] = useState('saco');

  const [occTitle, setOccTitle] = useState('');
  const [occProj, setOccProj] = useState(defaultProj);
  const [occSev, setOccSev] = useState<OccurrenceSeverity>('MEDIUM');
  const [occDesc, setOccDesc] = useState('');

  const handleAct = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateActivity({
      projectId: actProj || defaultProj,
      name: actName,
      responsibleName: actResp || null,
    });
    setActName('');
    setActResp('');
  };

  const handleProf = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateProfessional({ name: profName, jobFunction: profFunc });
    setProfName('');
    setProfFunc('');
  };

  const handleEq = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateEquipment({ name: eqName, category: eqCat, condition: 'AVAILABLE' });
    setEqName('');
  };

  const handleMat = async (e: FormEvent) => {
    e.preventDefault();
    await onRecordMovement({
      projectId: matProj || defaultProj,
      materialName: matName,
      category: 'Obra',
      unit: matUnit,
      movementType: matType,
      quantity: Number(matQty),
    });
    setMatName('');
    setMatQty('1');
  };

  const handleOcc = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateOccurrence({
      projectId: occProj || defaultProj,
      title: occTitle,
      description: occDesc,
      category: 'EXECUTION',
      severity: occSev,
    });
    setOccTitle('');
    setOccDesc('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="tabs-scroll">
        <button type="button" className={`tab-pill ${tab === 'activities' ? 'active' : ''}`} onClick={() => setTab('activities')}>
          <CheckSquare size={14} /> Atividades ({activities.length})
        </button>
        <button type="button" className={`tab-pill ${tab === 'labor' ? 'active' : ''}`} onClick={() => setTab('labor')}>
          <HardHat size={14} /> Mão de Obra ({professionals.length})
        </button>
        <button type="button" className={`tab-pill ${tab === 'equipments' ? 'active' : ''}`} onClick={() => setTab('equipments')}>
          <Wrench size={14} /> Equipamentos ({equipments.length})
        </button>
        <button type="button" className={`tab-pill ${tab === 'materials' ? 'active' : ''}`} onClick={() => setTab('materials')}>
          <Package size={14} /> Materiais ({balances.length})
        </button>
        <button type="button" className={`tab-pill ${tab === 'occurrences' ? 'active' : ''}`} onClick={() => setTab('occurrences')}>
          <AlertTriangle size={14} /> Ocorrências ({occurrences.length})
        </button>
      </div>

      {tab === 'activities' && (
        <div className="grid-2">
          <form onSubmit={handleAct} className="card">
            <h4 style={{ marginTop: 0 }}>Nova Atividade / Serviço</h4>
            <div className="field">
              <label>Obra</label>
              <select value={actProj || defaultProj} onChange={(e) => setActProj(e.target.value)} required>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Nome da Atividade</label>
              <input value={actName} onChange={(e) => setActName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Responsável</label>
              <input value={actResp} onChange={(e) => setActResp(e.target.value)} />
            </div>
            <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Cadastrar</button>
          </form>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Atividades Cadastradas</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {activities.map((a) => (
                <div key={a.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
                  <div className="row between">
                    <strong>{a.name}</strong>
                    <span className="badge badge-planned">{a.percentComplete}%</span>
                  </div>
                  <div className="muted" style={{ marginBottom: 6 }}>
                    {a.responsibleName ?? 'Sem responsável'} • {a.status}
                  </div>
                  <div className="row">
                    {[25, 50, 75, 100].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className="btn-outline btn-sm"
                        onClick={() =>
                          onUpdateActivity(a.id, {
                            expectedVersion: a.version,
                            percentComplete: pct,
                          })
                        }
                      >
                        {pct}%
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'labor' && (
        <div className="grid-2">
          <form onSubmit={handleProf} className="card">
            <h4 style={{ marginTop: 0 }}>Cadastrar Profissional</h4>
            <div className="field">
              <label>Nome</label>
              <input value={profName} onChange={(e) => setProfName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Função</label>
              <input placeholder="Ex: Pedreiro, Eletricista" value={profFunc} onChange={(e) => setProfFunc(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Salvar</button>
          </form>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Efetivo Cadastrado</h4>
            {professionals.map((p) => (
              <div key={p.id} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
                <strong>{p.name}</strong> <span className="muted">• {p.jobFunction}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'equipments' && (
        <div className="grid-2">
          <form onSubmit={handleEq} className="card">
            <h4 style={{ marginTop: 0 }}>Cadastrar Equipamento</h4>
            <div className="field">
              <label>Nome</label>
              <input placeholder="Ex: Betoneira 400L" value={eqName} onChange={(e) => setEqName(e.target.value)} required />
            </div>
            <div className="field">
              <label>Categoria</label>
              <input value={eqCat} onChange={(e) => setEqCat(e.target.value)} required />
            </div>
            <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Salvar</button>
          </form>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Equipamentos</h4>
            {equipments.map((eq) => (
              <div key={eq.id} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
                <strong>{eq.name}</strong> <span className="muted">• {eq.category} ({eq.condition})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'materials' && (
        <div className="grid-2">
          <form onSubmit={handleMat} className="card">
            <h4 style={{ marginTop: 0 }}>Registrar Movimentação</h4>
            <div className="field">
              <label>Obra</label>
              <select value={matProj || defaultProj} onChange={(e) => setMatProj(e.target.value)} required>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Material</label>
                <input value={matName} onChange={(e) => setMatName(e.target.value)} required />
              </div>
              <div className="field">
                <label>Tipo</label>
                <select value={matType} onChange={(e) => setMatType(e.target.value as any)}>
                  <option value="RECEIPT">Recebimento (+)</option>
                  <option value="CONSUMPTION">Consumo (-)</option>
                  <option value="RETURN">Devolução (-)</option>
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Quantidade</label>
                <input type="number" step="0.1" min="0.1" value={matQty} onChange={(e) => setMatQty(e.target.value)} required />
              </div>
              <div className="field">
                <label>Unidade</label>
                <input value={matUnit} onChange={(e) => setMatUnit(e.target.value)} required />
              </div>
            </div>
            <button type="submit" className="btn-primary btn-sm"><Plus size={14} /> Registrar</button>
          </form>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Saldo Calculado por Material</h4>
            {balances.map((b, idx) => (
              <div key={idx} style={{ borderBottom: '1px solid var(--border)', padding: '8px 0' }}>
                <div className="row between">
                  <strong>{b.materialName}</strong>
                  <strong>{b.balance} {b.unit}</strong>
                </div>
                <div className="muted" style={{ fontSize: 12 }}>
                  Entradas: {b.receipts} • Consumo: {b.consumptions} • Devolução: {b.returns}
                </div>
              </div>
            ))}
            {movements.length === 0 && <p className="muted">Nenhuma movimentação registrada.</p>}
          </div>
        </div>
      )}

      {tab === 'occurrences' && (
        <div className="grid-2">
          <form onSubmit={handleOcc} className="card">
            <h4 style={{ marginTop: 0 }}>Registrar Ocorrência</h4>
            <div className="field">
              <label>Obra</label>
              <select value={occProj || defaultProj} onChange={(e) => setOccProj(e.target.value)} required>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div className="grid-2">
              <div className="field">
                <label>Título</label>
                <input value={occTitle} onChange={(e) => setOccTitle(e.target.value)} required />
              </div>
              <div className="field">
                <label>Gravidade</label>
                <select value={occSev} onChange={(e) => setOccSev(e.target.value as OccurrenceSeverity)}>
                  <option value="LOW">Baixa</option>
                  <option value="MEDIUM">Média</option>
                  <option value="HIGH">Alta</option>
                  <option value="CRITICAL">Crítica</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label>Descrição</label>
              <textarea rows={2} value={occDesc} onChange={(e) => setOccDesc(e.target.value)} />
            </div>
            <button type="submit" className="btn-accent btn-sm"><Plus size={14} /> Registrar</button>
          </form>

          <div className="card">
            <h4 style={{ marginTop: 0 }}>Ocorrências ({occurrences.length})</h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {occurrences.map((o) => (
                <div key={o.id} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
                  <div className="row between">
                    <strong>{o.title}</strong>
                    <span className={`badge ${o.status === 'RESOLVED' ? 'badge-completed' : 'badge-offline'}`}>
                      {o.status} ({o.severity})
                    </span>
                  </div>
                  <p className="muted" style={{ margin: '4px 0 8px' }}>{o.description}</p>
                  {o.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      className="btn-success btn-sm"
                      onClick={() =>
                        onUpdateOccurrence(o.id, {
                          expectedVersion: o.version,
                          status: 'RESOLVED',
                        })
                      }
                    >
                      Marcar como Resolvida
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
