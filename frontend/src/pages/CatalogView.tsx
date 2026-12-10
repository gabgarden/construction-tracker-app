import { FormEvent, useState } from 'react';
import { Globe, Plus, Search } from 'lucide-react';
import {
  CatalogProduct,
  ItemKind,
  PriceEstimate,
  UnitOfMeasure,
} from '../services/apiServices';

interface CatalogViewProps {
  products: CatalogProduct[];
  estimates: PriceEstimate[];
  searchingWeb: boolean;
  onLookupWeb: (q: string) => Promise<void>;
  onCreateProduct: (payload: Omit<CatalogProduct, 'id' | 'version'>) => Promise<void>;
}

const UNITS: UnitOfMeasure[] = ['un', 'saco', 'lata', 'caixa', 'm2', 'm3', 'kg', 'm', 'diaria'];

export function CatalogView({
  products,
  estimates,
  searchingWeb,
  onLookupWeb,
  onCreateProduct,
}: CatalogViewProps) {
  const [webQuery, setWebQuery] = useState('');
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ItemKind>('MATERIAL');
  const [purchaseUnit, setPurchaseUnit] = useState<UnitOfMeasure>('un');
  const [unitPrice, setUnitPrice] = useState('');
  const [coveragePerUnit, setCoveragePerUnit] = useState('');
  const [applicationUnit, setApplicationUnit] = useState<UnitOfMeasure>('m2');
  const [sourceRef, setSourceRef] = useState('');

  const applyEstimate = (est: PriceEstimate) => {
    setName(est.title);
    setKind(est.suggestedKind);
    setPurchaseUnit(est.suggestedUnit);
    setUnitPrice(String(est.estimatedPrice));
    setSourceRef(est.sourceName);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateProduct({
      name,
      kind,
      purchaseUnit,
      unitPrice: Number(unitPrice),
      coveragePerUnit: coveragePerUnit ? Number(coveragePerUnit) : null,
      applicationUnit: coveragePerUnit ? applicationUnit : null,
      sourceReference: sourceRef || null,
    });
    setName('');
    setUnitPrice('');
    setCoveragePerUnit('');
    setSourceRef('');
  };

  return (
    <div className="grid-2">
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Buscar Estimativa na Internet</h3>
        <p className="muted">
          Pesquise materiais ou mão de obra antes de comprar para estimar o orçamento da obra.
        </p>
        <div className="row" style={{ marginBottom: 12 }}>
          <input
            style={{ flex: 1 }}
            placeholder="Ex: Cimento 50kg, Tinta acrílica, Porcelanato, Pedreiro..."
            value={webQuery}
            onChange={(e) => setWebQuery(e.target.value)}
          />
          <button
            type="button"
            className="btn-accent"
            onClick={() => onLookupWeb(webQuery)}
            disabled={searchingWeb}
          >
            <Search size={16} />
            {searchingWeb ? 'Buscando...' : 'Pesquisar'}
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {estimates.map((est, idx) => (
            <div
              key={idx}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 10,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{est.title}</div>
                <div className="muted">
                  Estimativa: <strong>R$ {est.estimatedPrice.toFixed(2)}</strong> / {est.suggestedUnit} (Faixa: R$ {est.minPrice.toFixed(2)} – R$ {est.maxPrice.toFixed(2)})
                </div>
                <div className="muted">
                  <Globe size={12} style={{ verticalAlign: 'middle' }} /> {est.sourceName}
                </div>
              </div>
              <button type="button" className="btn-outline btn-sm" onClick={() => applyEstimate(est)}>
                Usar no Cadastro
              </button>
            </div>
          ))}
        </div>

        <hr style={{ border: 0, borderTop: '1px solid var(--border)', margin: '18px 0' }} />

        <h4>Cadastrar no Catálogo Próprio</h4>
        <form onSubmit={handleCreate}>
          <div className="field">
            <label>Nome do Produto / Serviço</label>
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="grid-3">
            <div className="field">
              <label>Tipo</label>
              <select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
                <option value="MATERIAL">Material</option>
                <option value="LABOR">Mão de Obra</option>
              </select>
            </div>
            <div className="field">
              <label>Unidade Compra</label>
              <select
                value={purchaseUnit}
                onChange={(e) => setPurchaseUnit(e.target.value as UnitOfMeasure)}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Preço Unit. (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={unitPrice}
                onChange={(e) => setUnitPrice(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="grid-2">
            <div className="field">
              <label>Rendimento por Unidade (Opcional)</label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 100 (m² por lata)"
                value={coveragePerUnit}
                onChange={(e) => setCoveragePerUnit(e.target.value)}
              />
            </div>
            <div className="field">
              <label>Unidade de Aplicação</label>
              <select
                value={applicationUnit}
                onChange={(e) => setApplicationUnit(e.target.value as UnitOfMeasure)}
              >
                <option value="m2">m²</option>
                <option value="m">m (linear)</option>
                <option value="m3">m³</option>
              </select>
            </div>
          </div>

          <button type="submit" className="btn-primary">
            <Plus size={16} /> Salvar no Catálogo
          </button>
        </form>
      </div>

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Produtos e Serviços Cadastrados ({products.length})</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {products.map((p) => (
            <div
              key={p.id}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 10,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <strong>{p.name}</strong>{' '}
                <span className="badge badge-planned">
                  {p.kind === 'MATERIAL' ? 'Material' : 'Mão de Obra'}
                </span>
                <div className="muted">
                  R$ {p.unitPrice.toFixed(2)} / {p.purchaseUnit}
                  {p.coveragePerUnit && ` • Rende ${p.coveragePerUnit} ${p.applicationUnit}`}
                </div>
              </div>
            </div>
          ))}
          {products.length === 0 && (
            <p className="muted">Nenhum produto cadastrado ainda. Use a busca ao lado ou cadastre manualmente.</p>
          )}
        </div>
      </div>
    </div>
  );
}
