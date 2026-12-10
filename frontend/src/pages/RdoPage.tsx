import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, Download, FileText, MessageSquare, Plus, Send, X, XCircle } from 'lucide-react';
import { ProjectSummary, RoleName } from '../services/apiServices';
import {
  CommentDTO,
  operationalService,
  RdoDTO,
  RdoStatus,
  WeatherCondition,
} from '../services/operationalServices';

interface RdoPageProps {
  rdos: RdoDTO[];
  projects: ProjectSummary[];
  userRole: RoleName;
  defaultProjectId?: string | null;
  onCreateRdo: (payload: Record<string, unknown>) => Promise<void>;
  onSubmitRdo: (id: string, version: number) => Promise<void>;
  onApproveRdo: (id: string, version: number) => Promise<void>;
  onRejectRdo: (id: string, version: number, reason: string) => Promise<void>;
}

const STATUS_META: Record<RdoStatus, { label: string; cls: string }> = {
  DRAFT: { label: 'Rascunho', cls: 'badge-planned' },
  PENDING_APPROVAL: { label: 'Aguardando Aprovação', cls: 'badge-progress' },
  APPROVED: { label: 'Aprovado', cls: 'badge-completed' },
  REJECTED: { label: 'Rejeitado', cls: 'badge-offline' },
  CANCELLED: { label: 'Cancelado', cls: 'badge-planned' },
};

const WEATHER_OPTIONS: { value: WeatherCondition; label: string }[] = [
  { value: 'SUNNY', label: 'Ensolarado' },
  { value: 'PARTLY_CLOUDY', label: 'Parc. Nublado' },
  { value: 'CLOUDY', label: 'Nublado' },
  { value: 'RAINY', label: 'Chuvoso' },
];

export function RdoPage({
  rdos,
  projects,
  userRole,
  defaultProjectId,
  onCreateRdo,
  onSubmitRdo,
  onApproveRdo,
  onRejectRdo,
}: RdoPageProps) {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [selectedRdo, setSelectedRdo] = useState<RdoDTO | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [newComment, setNewComment] = useState('');

  useEffect(() => {
    if (!selectedRdo) {
      setComments([]);
      return;
    }
    void operationalService.listComments('RDO', selectedRdo.id).then(setComments).catch(() => {});
  }, [selectedRdo]);

  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [referenceDate, setReferenceDate] = useState(new Date().toISOString().slice(0, 10));
  const [morning, setMorning] = useState<WeatherCondition>('SUNNY');
  const [afternoon, setAfternoon] = useState<WeatherCondition>('SUNNY');
  const [night, setNight] = useState<WeatherCondition>('CLOUDY');
  const [favorable, setFavorable] = useState(true);
  const [startTime, setStartTime] = useState('07:00');
  const [breakStart, setBreakStart] = useState('11:30');
  const [breakEnd, setBreakEnd] = useState('12:30');
  const [endTime, setEndTime] = useState('17:00');
  const [totalHours, setTotalHours] = useState('9');
  const [stoppageReason, setStoppageReason] = useState('');
  const [laborEntries, setLaborEntries] = useState<
    { id: string; jobFunction: string; quantity: number; contractor: string }[]
  >([{ id: '1', jobFunction: 'Pedreiro', quantity: 2, contractor: 'Própria' }]);
  const [equipmentEntries, setEquipmentEntries] = useState<
    { id: string; equipmentName: string; quantity: number; hoursUsed: number; condition: string }[]
  >([]);
  const [activityEntries, setActivityEntries] = useState<
    { id: string; name: string; executedQty: number; unit: string; percentComplete: number }[]
  >([]);
  const [generalNotes, setGeneralNotes] = useState('');

  const canApprove =
    userRole === 'ADMIN' || userRole === 'ENGINEER' || userRole === 'INSPECTOR';

  const filtered = rdos.filter((r) => {
    if (filterStatus !== 'ALL' && r.status !== filterStatus) return false;
    if (
      search.trim() &&
      !r.authorName.toLowerCase().includes(search.toLowerCase()) &&
      !r.referenceDate.includes(search)
    ) {
      return false;
    }
    return true;
  });

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const targetProject = projectId || projects[0]?.id;
    if (!targetProject) return;
    await onCreateRdo({
      projectId: targetProject,
      referenceDate,
      weather: { morning, afternoon, night, favorable },
      workHours: {
        startTime,
        breakStart,
        breakEnd,
        endTime,
        totalHours: Number(totalHours) || 8,
        stoppageReason: stoppageReason || null,
      },
      laborEntries: laborEntries.map((l) => ({ ...l, teamType: 'Campo', notes: null })),
      equipmentEntries: equipmentEntries.map((eq) => ({ ...eq, notes: null })),
      activityEntries: activityEntries.map((a) => ({
        ...a,
        activityId: null,
        description: null,
        responsible: null,
        status: 'IN_PROGRESS',
        notes: null,
      })),
      generalNotes: generalNotes || null,
    });
    setShowCreate(false);
    setGeneralNotes('');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="row between">
        <div className="row" style={{ flex: 1 }}>
          <input
            style={{ maxWidth: 260 }}
            placeholder="Buscar por data ou responsável..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            style={{ maxWidth: 200 }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">Todos os Status</option>
            <option value="DRAFT">Rascunho</option>
            <option value="PENDING_APPROVAL">Aguardando Aprovação</option>
            <option value="APPROVED">Aprovado</option>
            <option value="REJECTED">Rejeitado</option>
          </select>
        </div>

        <button
          type="button"
          className="btn-accent btn-sm"
          onClick={() => setShowCreate(true)}
          disabled={projects.length === 0}
        >
          <Plus size={15} /> Novo RDO
        </button>
      </div>

      <div className="grid-2">
        {filtered.map((r) => {
          const projName = projects.find((p) => p.id === r.projectId)?.name ?? 'Obra';
          const st = STATUS_META[r.status] ?? STATUS_META.DRAFT;
          return (
            <div
              key={r.id}
              className="card"
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedRdo(r)}
            >
              <div className="row between" style={{ marginBottom: 6 }}>
                <strong>
                  <FileText size={15} style={{ verticalAlign: 'middle', marginRight: 5 }} />
                  RDO #{r.reportNumber} — {r.referenceDate}
                </strong>
                <span className={`badge ${st.cls}`}>{st.label}</span>
              </div>
              <div className="muted">{projName}</div>
              <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
                Responsável: {r.authorName} • {r.laborEntries.length} função(ões) •{' '}
                {r.activityEntries.length} atividade(s)
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="card" style={{ textAlign: 'center', padding: 28 }}>
            <p className="muted" style={{ margin: 0 }}>
              Nenhum RDO registrado ainda. Clique em <strong>Novo RDO</strong> para iniciar.
            </p>
          </div>
        )}
      </div>

      {showCreate && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Novo Diário de Obra (RDO)</h3>
              <button type="button" className="btn-outline btn-sm" onClick={() => setShowCreate(false)}>
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="grid-2">
                <div className="field">
                  <label>Obra</label>
                  <select
                    value={projectId || projects[0]?.id || ''}
                    onChange={(e) => setProjectId(e.target.value)}
                    required
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>{p.name}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Data de Referência</label>
                  <input
                    type="date"
                    value={referenceDate}
                    onChange={(e) => setReferenceDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <h4>1. Condições Climáticas</h4>
              <div className="grid-3">
                <div className="field">
                  <label>Manhã</label>
                  <select value={morning} onChange={(e) => setMorning(e.target.value as WeatherCondition)}>
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Tarde</label>
                  <select value={afternoon} onChange={(e) => setAfternoon(e.target.value as WeatherCondition)}>
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>Noite</label>
                  <select value={night} onChange={(e) => setNight(e.target.value as WeatherCondition)}>
                    {WEATHER_OPTIONS.map((w) => (
                      <option key={w.value} value={w.value}>{w.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <input
                  type="checkbox"
                  style={{ width: 'auto' }}
                  checked={favorable}
                  onChange={(e) => setFavorable(e.target.checked)}
                />
                Condições favoráveis para execução dos serviços
              </label>

              <h4>2. Horários de Trabalho</h4>
              <div className="grid-3">
                <div className="field">
                  <label>Início</label>
                  <input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
                </div>
                <div className="field">
                  <label>Intervalo</label>
                  <div className="row" style={{ gap: 4 }}>
                    <input type="time" value={breakStart} onChange={(e) => setBreakStart(e.target.value)} />
                    <input type="time" value={breakEnd} onChange={(e) => setBreakEnd(e.target.value)} />
                  </div>
                </div>
                <div className="field">
                  <label>Encerramento / Total (h)</label>
                  <div className="row" style={{ gap: 4 }}>
                    <input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
                    <input type="number" step="0.5" value={totalHours} onChange={(e) => setTotalHours(e.target.value)} />
                  </div>
                </div>
              </div>
              <div className="field">
                <label>Paralisações / Motivo (Opcional)</label>
                <input value={stoppageReason} onChange={(e) => setStoppageReason(e.target.value)} />
              </div>

              <h4>3. Mão de Obra Presente</h4>
              {laborEntries.map((l, idx) => (
                <div key={l.id} className="grid-3" style={{ marginBottom: 8 }}>
                  <input
                    placeholder="Função (ex: Pedreiro)"
                    value={l.jobFunction}
                    onChange={(e) =>
                      setLaborEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, jobFunction: e.target.value } : x))
                      )
                    }
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Qtd"
                    value={l.quantity}
                    onChange={(e) =>
                      setLaborEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x))
                      )
                    }
                  />
                  <input
                    placeholder="Empresa / Equipe"
                    value={l.contractor}
                    onChange={(e) =>
                      setLaborEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, contractor: e.target.value } : x))
                      )
                    }
                  />
                </div>
              ))}
              <button
                type="button"
                className="btn-outline btn-sm"
                style={{ marginBottom: 12 }}
                onClick={() =>
                  setLaborEntries((prev) => [
                    ...prev,
                    { id: String(Date.now()), jobFunction: '', quantity: 1, contractor: 'Própria' },
                  ])
                }
              >
                <Plus size={14} /> Adicionar Função
              </button>

              <h4>4. Equipamentos & Atividades</h4>
              {equipmentEntries.map((eq, idx) => (
                <div key={eq.id} className="grid-3" style={{ marginBottom: 8 }}>
                  <input
                    placeholder="Equipamento"
                    value={eq.equipmentName}
                    onChange={(e) =>
                      setEquipmentEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, equipmentName: e.target.value } : x))
                      )
                    }
                  />
                  <input
                    type="number"
                    min="1"
                    placeholder="Qtd"
                    value={eq.quantity}
                    onChange={(e) =>
                      setEquipmentEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, quantity: Number(e.target.value) } : x))
                      )
                    }
                  />
                  <input
                    type="number"
                    step="0.5"
                    placeholder="Horas"
                    value={eq.hoursUsed}
                    onChange={(e) =>
                      setEquipmentEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, hoursUsed: Number(e.target.value) } : x))
                      )
                    }
                  />
                </div>
              ))}
              <button
                type="button"
                className="btn-outline btn-sm"
                style={{ marginRight: 8, marginBottom: 12 }}
                onClick={() =>
                  setEquipmentEntries((prev) => [
                    ...prev,
                    { id: String(Date.now()), equipmentName: '', quantity: 1, hoursUsed: 4, condition: 'Operacional' },
                  ])
                }
              >
                <Plus size={14} /> Equipamento
              </button>

              <button
                type="button"
                className="btn-outline btn-sm"
                style={{ marginBottom: 12 }}
                onClick={() =>
                  setActivityEntries((prev) => [
                    ...prev,
                    { id: String(Date.now()), name: '', executedQty: 1, unit: 'm2', percentComplete: 50 },
                  ])
                }
              >
                <Plus size={14} /> Atividade Executada
              </button>

              {activityEntries.map((a, idx) => (
                <div key={a.id} className="grid-3" style={{ marginBottom: 8 }}>
                  <input
                    placeholder="Atividade executada"
                    value={a.name}
                    onChange={(e) =>
                      setActivityEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x))
                      )
                    }
                  />
                  <input
                    type="number"
                    step="0.1"
                    placeholder="Qtd"
                    value={a.executedQty}
                    onChange={(e) =>
                      setActivityEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, executedQty: Number(e.target.value) } : x))
                      )
                    }
                  />
                  <input
                    placeholder="Unidade (m2, un)"
                    value={a.unit}
                    onChange={(e) =>
                      setActivityEntries((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x))
                      )
                    }
                  />
                </div>
              ))}

              <div className="field">
                <label>Observações Gerais</label>
                <textarea
                  rows={3}
                  value={generalNotes}
                  onChange={(e) => setGeneralNotes(e.target.value)}
                />
              </div>

              <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                Salvar Rascunho do RDO
              </button>
            </form>
          </div>
        </div>
      )}

      {selectedRdo && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="row between" style={{ marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>
                  RDO #{selectedRdo.reportNumber} — {selectedRdo.referenceDate}
                </h3>
                <span className="muted">Responsável: {selectedRdo.authorName}</span>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => setSelectedRdo(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="card" style={{ background: 'var(--surface-alt)', marginBottom: 12 }}>
              <div className="row between">
                <span className={`badge ${STATUS_META[selectedRdo.status]?.cls}`}>
                  {STATUS_META[selectedRdo.status]?.label}
                </span>
                <span className="muted">
                  Jornada: {selectedRdo.workHours.startTime} às {selectedRdo.workHours.endTime} ({selectedRdo.workHours.totalHours}h)
                </span>
              </div>
              {selectedRdo.rejectionReason && (
                <div style={{ color: 'var(--danger)', fontSize: 13, marginTop: 8 }}>
                  <strong>Motivo da rejeição:</strong> {selectedRdo.rejectionReason}
                </div>
              )}
            </div>

            <h4>Mão de Obra ({selectedRdo.laborEntries.length})</h4>
            {selectedRdo.laborEntries.map((l) => (
              <div key={l.id} className="muted">
                • {l.quantity}x {l.jobFunction} ({l.contractor ?? 'Própria'})
              </div>
            ))}

            <h4>Equipamentos ({selectedRdo.equipmentEntries.length})</h4>
            {selectedRdo.equipmentEntries.map((eq) => (
              <div key={eq.id} className="muted">
                • {eq.quantity}x {eq.equipmentName} ({eq.hoursUsed}h)
              </div>
            ))}

            <h4>Atividades Executadas ({selectedRdo.activityEntries.length})</h4>
            {selectedRdo.activityEntries.map((a) => (
              <div key={a.id} className="muted">
                • {a.name} — {a.executedQty} {a.unit}
              </div>
            ))}

            {selectedRdo.generalNotes && (
              <>
                <h4>Observações</h4>
                <p className="muted">{selectedRdo.generalNotes}</p>
              </>
            )}

            <div style={{ marginTop: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <a
                href={`/api/rdos/${selectedRdo.id}/pdf`}
                target="_blank"
                rel="noreferrer"
                className="btn-outline btn-sm"
                style={{ textDecoration: 'none', justifyContent: 'center' }}
              >
                <Download size={15} /> Exportar RDO em PDF
              </a>

              {(selectedRdo.status === 'DRAFT' || selectedRdo.status === 'REJECTED') && (
                <button
                  type="button"
                  className="btn-accent"
                  onClick={async () => {
                    await onSubmitRdo(selectedRdo.id, selectedRdo.version);
                    setSelectedRdo(null);
                  }}
                >
                  <Send size={15} /> Enviar para Aprovação
                </button>
              )}

              {selectedRdo.status === 'PENDING_APPROVAL' && canApprove && (
                <>
                  <button
                    type="button"
                    className="btn-success"
                    onClick={async () => {
                      await onApproveRdo(selectedRdo.id, selectedRdo.version);
                      setSelectedRdo(null);
                    }}
                  >
                    <CheckCircle2 size={15} /> Aprovar RDO
                  </button>
                  <div className="inline-form">
                    <input
                      placeholder="Justificativa para rejeição..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ color: 'var(--danger)', borderColor: 'var(--danger)' }}
                      onClick={async () => {
                        if (!rejectReason.trim()) return;
                        await onRejectRdo(selectedRdo.id, selectedRdo.version, rejectReason);
                        setRejectReason('');
                        setSelectedRdo(null);
                      }}
                    >
                      <XCircle size={15} /> Rejeitar
                    </button>
                  </div>
                </>
              )}
            </div>

            <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '16px 0' }} />
            <h4>
              <MessageSquare size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />
              Comentários ({comments.length})
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 10 }}>
              {comments.map((c) => (
                <div key={c.id} style={{ background: 'var(--surface-alt)', padding: 8, borderRadius: 8, fontSize: 13 }}>
                  <strong>{c.authorName}</strong>{' '}
                  <span className="muted">({new Date(c.createdAt).toLocaleString('pt-BR')})</span>
                  <div>{c.content}</div>
                </div>
              ))}
            </div>
            <form
              className="inline-form"
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newComment.trim()) return;
                const created = await operationalService.createComment({
                  projectId: selectedRdo.projectId,
                  entityType: 'RDO',
                  entityId: selectedRdo.id,
                  content: newComment,
                });
                setComments((prev) => [...prev, created]);
                setNewComment('');
              }}
            >
              <input
                placeholder="Adicionar comentário..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
              />
              <button type="submit" className="btn-primary btn-sm">Enviar</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
