import { ChangeEvent, FormEvent, useState } from 'react';
import { Camera, CheckCircle2, Play, Plus, X } from 'lucide-react';
import {
  CatalogProduct,
  PhotoPhaseTag,
  StageDTO,
} from '../services/apiServices';

interface StageDetailModalProps {
  stage: StageDTO;
  catalog: CatalogProduct[];
  phaseName: string;
  roomName: string;
  onClose: () => void;
  onAddItem: (stageId: string, payload: Record<string, unknown>) => Promise<void>;
  onStart: (stageId: string, version: number) => Promise<void>;
  onComplete: (
    stageId: string,
    payload: {
      expectedVersion: number;
      usedEstimatedCost: boolean;
      actualCost?: number;
      varianceNotes?: string;
    }
  ) => Promise<void>;
  onUploadPhoto: (
    stageId: string,
    version: number,
    phaseTag: PhotoPhaseTag,
    file: File
  ) => Promise<void>;
}

export function StageDetailModal({
  stage,
  catalog,
  phaseName,
  roomName,
  onClose,
  onAddItem,
  onStart,
  onComplete,
  onUploadPhoto,
}: StageDetailModalProps) {
  const [selectedProductId, setSelectedProductId] = useState('');
  const [inputMode, setInputMode] = useState<'DIRECT' | 'AREA_MEASURE'>('DIRECT');
  const [inputQuantity, setInputQuantity] = useState('1');
  const [wastePercent, setWastePercent] = useState('10');

  const [showCompleteForm, setShowCompleteForm] = useState(false);
  const [usedEstimated, setUsedEstimated] = useState(true);
  const [actualCost, setActualCost] = useState(String(stage.estimatedTotal));
  const [varianceNotes, setVarianceNotes] = useState('');

  const [photoTag, setPhotoTag] = useState<PhotoPhaseTag>('BEFORE');

  const selectedProduct = catalog.find((c) => c.id === selectedProductId);

  const handleSelectProduct = (id: string) => {
    setSelectedProductId(id);
    const prod = catalog.find((c) => c.id === id);
    if (prod) {
      setWastePercent(prod.kind === 'MATERIAL' ? '10' : '0');
      setInputMode(prod.coveragePerUnit ? 'AREA_MEASURE' : 'DIRECT');
    }
  };

  const handleAddItem = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    await onAddItem(stage.id, {
      expectedVersion: stage.version,
      catalogProductId: selectedProductId,
      inputMode,
      inputQuantity: Number(inputQuantity),
      wasteMarginPercent: Number(wastePercent) / 100,
    });
    setInputQuantity('1');
  };

  const handleCompleteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await onComplete(stage.id, {
      expectedVersion: stage.version,
      usedEstimatedCost: usedEstimated,
      actualCost: usedEstimated ? undefined : Number(actualCost),
      varianceNotes: usedEstimated ? undefined : varianceNotes,
    });
    setShowCompleteForm(false);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await onUploadPhoto(stage.id, stage.version, photoTag, file);
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop">
      <div className="modal-content">
        <div className="row between" style={{ marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>{stage.title}</h3>
            <span className="muted">
              {phaseName} • {roomName}
            </span>
          </div>
          <button type="button" className="btn-outline btn-sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="card" style={{ background: 'var(--surface-alt)', marginBottom: 16 }}>
          <div className="row between">
            <div>
              <div className="muted">Orçamento Estimado da Etapa</div>
              <div style={{ fontSize: 22, fontWeight: 700 }}>
                R$ {stage.estimatedTotal.toFixed(2)}
              </div>
              {stage.status === 'COMPLETED' && stage.actualCost !== null && (
                <div style={{ fontSize: 13, color: 'var(--success)', fontWeight: 600 }}>
                  Gasto Real: R$ {stage.actualCost.toFixed(2)}
                  {stage.varianceNotes && ` (${stage.varianceNotes})`}
                </div>
              )}
            </div>
            <div className="row">
              {stage.status === 'PLANNED' && (
                <button
                  type="button"
                  className="btn-accent btn-sm"
                  onClick={() => onStart(stage.id, stage.version)}
                >
                  <Play size={14} /> Iniciar Etapa
                </button>
              )}
              {stage.status !== 'COMPLETED' && (
                <button
                  type="button"
                  className="btn-success btn-sm"
                  onClick={() => {
                    setActualCost(String(stage.estimatedTotal));
                    setShowCompleteForm(true);
                  }}
                >
                  <CheckCircle2 size={14} /> Concluir Etapa
                </button>
              )}
            </div>
          </div>
        </div>

        {showCompleteForm && (
          <form
            onSubmit={handleCompleteSubmit}
            className="card"
            style={{ borderColor: 'var(--success)', marginBottom: 16 }}
          >
            <h4 style={{ marginTop: 0 }}>Confirmar Custo Final da Etapa</h4>
            <div className="field">
              <label>
                <input
                  type="radio"
                  style={{ width: 'auto', marginRight: 8 }}
                  checked={usedEstimated}
                  onChange={() => setUsedEstimated(true)}
                />
                Gastei exatamente o valor orçado (R$ {stage.estimatedTotal.toFixed(2)})
              </label>
              <label style={{ marginTop: 6 }}>
                <input
                  type="radio"
                  style={{ width: 'auto', marginRight: 8 }}
                  checked={!usedEstimated}
                  onChange={() => setUsedEstimated(false)}
                />
                Houve custo extra / valor diferente
              </label>
            </div>

            {!usedEstimated && (
              <div className="grid-2">
                <div className="field">
                  <label>Valor Real Gasto (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={actualCost}
                    onChange={(e) => setActualCost(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Observação / Motivo</label>
                  <input
                    placeholder="Ex: Precisou de 2 sacos extras"
                    value={varianceNotes}
                    onChange={(e) => setVarianceNotes(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="row">
              <button type="submit" className="btn-success btn-sm">
                Confirmar Conclusão
              </button>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setShowCompleteForm(false)}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        <h4>Materiais e Mão de Obra (Snapshot de Preço)</h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 14 }}>
          {stage.items.map((item) => (
            <div
              key={item.id}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: '8px 12px',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <strong>{item.productName}</strong>{' '}
                <span className="muted">
                  ({item.calculatedQuantity} {item.purchaseUnit} × R$ {item.unitPriceSnapshot.toFixed(2)} • perda {Math.round(item.wasteMarginPercent * 100)}%)
                </span>
              </div>
              <strong>R$ {item.estimatedCost.toFixed(2)}</strong>
            </div>
          ))}
          {stage.items.length === 0 && (
            <p className="muted">Nenhum material ou mão de obra adicionado a esta etapa.</p>
          )}
        </div>

        {stage.status !== 'COMPLETED' && (
          <form onSubmit={handleAddItem} className="card" style={{ marginBottom: 16 }}>
            <div className="grid-2">
              <div className="field">
                <label>Item do Catálogo</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => handleSelectProduct(e.target.value)}
                  required
                >
                  <option value="">Selecione um produto/serviço...</option>
                  {catalog.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — R$ {c.unitPrice.toFixed(2)}/{c.purchaseUnit}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Modo de Cálculo</label>
                <select
                  value={inputMode}
                  onChange={(e) => setInputMode(e.target.value as 'DIRECT' | 'AREA_MEASURE')}
                >
                  <option value="DIRECT">Quantidade Direta ({selectedProduct?.purchaseUnit ?? 'un'})</option>
                  {selectedProduct?.coveragePerUnit && (
                    <option value="AREA_MEASURE">
                      Por Medida ({selectedProduct.applicationUnit}) — Automático
                    </option>
                  )}
                </select>
              </div>
            </div>

            <div className="grid-2">
              <div className="field">
                <label>
                  {inputMode === 'AREA_MEASURE'
                    ? `Medida (${selectedProduct?.applicationUnit ?? 'm2'})`
                    : `Quantidade (${selectedProduct?.purchaseUnit ?? 'un'})`}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={inputQuantity}
                  onChange={(e) => setInputQuantity(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>Margem de Perda (%)</label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="200"
                  value={wastePercent}
                  onChange={(e) => setWastePercent(e.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn-primary btn-sm">
              <Plus size={14} /> Adicionar à Etapa
            </button>
          </form>
        )}

        <h4>Fotos do Local (Referência Visual)</h4>
        <div className="row" style={{ marginBottom: 12 }}>
          <select
            style={{ width: 'auto' }}
            value={photoTag}
            onChange={(e) => setPhotoTag(e.target.value as PhotoPhaseTag)}
          >
            <option value="BEFORE">Antes</option>
            <option value="DURING">Durante</option>
            <option value="AFTER">Depois</option>
            <option value="REFERENCE">Referência</option>
          </select>
          <label className="btn-outline btn-sm" style={{ margin: 0, cursor: 'pointer' }}>
            <Camera size={14} /> Adicionar Foto
            <input
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div className="grid-3">
          {stage.photos.map((p) => (
            <div key={p.id} style={{ border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden' }}>
              <img
                src={p.url}
                alt={p.phaseTag}
                style={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }}
              />
              <div style={{ padding: 6, fontSize: 12, fontWeight: 600 }}>{p.phaseTag}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
