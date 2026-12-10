import { ItemKind, UnitOfMeasure } from '../../domain/catalog/UnitOfMeasure.js';
import { PriceEstimateItem, ProductPriceLookupPort } from '../../domain/ports/ExternalPorts.js';
import { Money } from '../../domain/shared/Money.js';

interface ReferenceEntry {
  keywords: string[];
  title: string;
  min: number;
  median: number;
  max: number;
  unit: UnitOfMeasure;
  kind: ItemKind;
}

const REFERENCE_INDEX: ReferenceEntry[] = [
  { keywords: ['cimento', 'cp ii', 'votoran'], title: 'Cimento CP II-E 50kg (Média Mercado)', min: 32, median: 38.9, max: 46, unit: 'saco', kind: 'MATERIAL' },
  { keywords: ['argamassa', 'aciii', 'ac3', 'aci'], title: 'Argamassa AC-III 20kg', min: 28, median: 36.5, max: 45, unit: 'saco', kind: 'MATERIAL' },
  { keywords: ['tinta', 'acrilica', 'suvinil', 'coral', '18l'], title: 'Tinta Acrílica Fosca 18L', min: 260, median: 349.9, max: 490, unit: 'lata', kind: 'MATERIAL' },
  { keywords: ['porcelanato', 'piso', 'ceramica', 'revestimento'], title: 'Porcelanato Retificado 60x60 (m²/caixa)', min: 65, median: 89.9, max: 145, unit: 'm2', kind: 'MATERIAL' },
  { keywords: ['areia', 'media', 'lavada'], title: 'Areia Média Lavada (m³)', min: 110, median: 145, max: 185, unit: 'm3', kind: 'MATERIAL' },
  { keywords: ['brita', 'pedra'], title: 'Brita 1 (m³)', min: 120, median: 155, max: 195, unit: 'm3', kind: 'MATERIAL' },
  { keywords: ['tijolo', 'bloco', 'ceramico'], title: 'Bloco Cerâmico 8 Furos (un)', min: 1.1, median: 1.55, max: 2.2, unit: 'un', kind: 'MATERIAL' },
  { keywords: ['fio', 'cabo', 'eletrico', '2.5'], title: 'Cabo Flexível 2,5mm (metro)', min: 2.2, median: 3.1, max: 4.5, unit: 'm', kind: 'MATERIAL' },
  { keywords: ['tubo', 'pvc', 'cano', 'esgoto'], title: 'Tubo PVC Esgoto 100mm (barra/un)', min: 55, median: 74.9, max: 98, unit: 'un', kind: 'MATERIAL' },
  { keywords: ['massa corrida', 'massa'], title: 'Massa Corrida PVA 25kg (Lata/Barrica)', min: 65, median: 84.9, max: 110, unit: 'lata', kind: 'MATERIAL' },
  { keywords: ['pedreiro', 'diaria', 'alvenaria'], title: 'Mão de Obra - Diária Pedreiro', min: 180, median: 230, max: 300, unit: 'diaria', kind: 'LABOR' },
  { keywords: ['pintor', 'pintura'], title: 'Mão de Obra - Diária Pintor', min: 170, median: 220, max: 280, unit: 'diaria', kind: 'LABOR' },
  { keywords: ['eletricista', 'eletrica'], title: 'Mão de Obra - Diária Eletricista', min: 200, median: 260, max: 350, unit: 'diaria', kind: 'LABOR' },
  { keywords: ['encanador', 'hidraulica'], title: 'Mão de Obra - Diária Encanador', min: 200, median: 250, max: 340, unit: 'diaria', kind: 'LABOR' },
];

/**
 * Infrastructure adapter for ProductPriceLookupPort.
 * Queries Google Shopping via Serper API when SERPER_API_KEY is configured,
 * and falls back to the built-in construction market reference index + cache.
 */
export class WebPriceLookupAdapter implements ProductPriceLookupPort {
  private readonly cache = new Map<string, { expiresAt: number; items: PriceEstimateItem[] }>();

  constructor(private readonly serperApiKey?: string) {}

  async searchEstimates(query: string): Promise<PriceEstimateItem[]> {
    const normalized = query.trim().toLowerCase();
    const cached = this.cache.get(normalized);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.items;
    }

    let items: PriceEstimateItem[] = [];
    if (this.serperApiKey) {
      items = await this.fetchFromSerper(query);
    }

    if (items.length === 0) {
      items = this.searchReferenceIndex(normalized);
    }

    this.cache.set(normalized, {
      expiresAt: Date.now() + 1000 * 60 * 60 * 24,
      items,
    });
    return items;
  }

  private async fetchFromSerper(query: string): Promise<PriceEstimateItem[]> {
    try {
      const res = await fetch('https://google.serper.dev/shopping', {
        method: 'POST',
        headers: {
          'X-API-KEY': this.serperApiKey!,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ q: query, gl: 'br', hl: 'pt-br', num: 8 }),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        shopping?: { title: string; price?: string; source?: string; link?: string }[];
      };
      const parsed = (data.shopping ?? [])
        .map((s) => {
          const num = WebPriceLookupAdapter.parseBrlPrice(s.price);
          if (!num) return null;
          return {
            title: s.title,
            estimatedPrice: Money.fromDecimal(num),
            minPrice: Money.fromDecimal(num * 0.9),
            maxPrice: Money.fromDecimal(num * 1.15),
            suggestedUnit: 'un' as UnitOfMeasure,
            suggestedKind: 'MATERIAL' as ItemKind,
            sourceName: s.source ?? 'Google Shopping',
            sourceUrl: s.link ?? null,
          };
        })
        .filter((x): x is PriceEstimateItem => x !== null);
      return parsed.slice(0, 5);
    } catch {
      return [];
    }
  }

  private searchReferenceIndex(normalized: string): PriceEstimateItem[] {
    const tokens = normalized.split(/\s+/).filter((t) => t.length >= 2);
    const matches = REFERENCE_INDEX.filter((entry) =>
      tokens.some((tok) => entry.keywords.some((kw) => kw.includes(tok) || tok.includes(kw)))
    );

    return matches.map((m) => ({
      title: m.title,
      estimatedPrice: Money.fromDecimal(m.median),
      minPrice: Money.fromDecimal(m.min),
      maxPrice: Money.fromDecimal(m.max),
      suggestedUnit: m.unit,
      suggestedKind: m.kind,
      sourceName: 'Índice Referência Construção (SINAPI/Varejo)',
      sourceUrl: null,
    }));
  }

  private static parseBrlPrice(raw?: string): number | null {
    if (!raw) return null;
    const cleaned = raw.replace(/[^\d,]/g, '').replace(',', '.');
    const val = Number.parseFloat(cleaned);
    return Number.isFinite(val) && val > 0 ? val : null;
  }
}
