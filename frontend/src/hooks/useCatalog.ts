import { useCallback, useEffect, useState } from 'react';
import {
  CatalogProduct,
  catalogService,
  PriceEstimate,
} from '../services/apiServices';
import { loadCache, saveCache } from '../services/offlineStore';

export function useCatalog(enabled: boolean) {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [estimates, setEstimates] = useState<PriceEstimate[]>([]);
  const [searchingWeb, setSearchingWeb] = useState(false);

  const reload = useCallback(async (search?: string) => {
    if (!enabled) return;
    try {
      const list = await catalogService.list(search);
      setProducts(list);
      if (!search) await saveCache('catalog', list);
    } catch {
      const cached = await loadCache<CatalogProduct[]>('catalog');
      if (cached) setProducts(cached);
    }
  }, [enabled]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const createProduct = async (payload: Omit<CatalogProduct, 'id' | 'version'>) => {
    await catalogService.create(payload);
    await reload();
  };

  const lookupWebPrices = async (query: string) => {
    if (!query || query.trim().length < 2) {
      setEstimates([]);
      return;
    }
    setSearchingWeb(true);
    try {
      const res = await catalogService.lookupPrice(query);
      setEstimates(res);
    } finally {
      setSearchingWeb(false);
    }
  };

  return { products, estimates, searchingWeb, reload, createProduct, lookupWebPrices };
}
