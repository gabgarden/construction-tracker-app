import { useCallback, useEffect, useState } from 'react';
import { httpRequest } from '../services/httpClient';
import {
  getOutboxMutations,
  removeOutboxMutation,
} from '../services/offlineStore';

export function useOfflineSync(onSynced?: () => void) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncError, setSyncError] = useState<string | null>(null);

  const refreshPending = useCallback(async () => {
    const items = await getOutboxMutations();
    setPendingCount(items.length);
  }, []);

  const flushOutbox = useCallback(async () => {
    if (!navigator.onLine) return;
    const items = await getOutboxMutations();
    if (items.length === 0) return;

    for (const item of items) {
      try {
        await httpRequest(item.url, {
          method: item.method,
          body: item.bodyJson,
        });
        if (item.id !== undefined) {
          await removeOutboxMutation(item.id);
        }
      } catch (e: any) {
        if (e.status === 409) {
          setSyncError(
            'Conflito de versão detectado ao sincronizar alterações offline. Recarregue os dados.'
          );
          if (item.id !== undefined) await removeOutboxMutation(item.id);
        }
        break;
      }
    }
    await refreshPending();
    onSynced?.();
  }, [onSynced, refreshPending]);

  useEffect(() => {
    void refreshPending();
    const handleOnline = () => {
      setIsOnline(true);
      void flushOutbox();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushOutbox, refreshPending]);

  return { isOnline, pendingCount, syncError, clearSyncError: () => setSyncError(null), refreshPending, flushOutbox };
}
