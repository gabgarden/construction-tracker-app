export type UnitOfMeasure =
  | 'un'
  | 'm2'
  | 'm3'
  | 'kg'
  | 'saco'
  | 'lata'
  | 'caixa'
  | 'm'
  | 'diaria';

export type ItemKind = 'MATERIAL' | 'LABOR';

export const DEFAULT_MATERIAL_WASTE_MARGIN = 0.1;
export const DEFAULT_LABOR_WASTE_MARGIN = 0;

const DISCRETE_UNITS: ReadonlySet<UnitOfMeasure> = new Set([
  'un',
  'saco',
  'lata',
  'caixa',
]);

export function isDiscreteUnit(unit: UnitOfMeasure): boolean {
  return DISCRETE_UNITS.has(unit);
}
