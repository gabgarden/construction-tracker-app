import { FormEvent, useState } from 'react';
import { LogOut, Plus, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { AuthUser, PhaseCategory } from '../services/apiServices';

interface SettingsPageProps {
  user: AuthUser;
  categories: PhaseCategory[];
  isOnline: boolean;
  pendingCount: number;
  onSyncNow: () => void;
  onCreateCategory: (name: string) => Promise<void>;
  onLogout: () => Promise<void>;
}

export function SettingsPage({
  user,
  categories,
  isOnline,
  pendingCount,
  onSyncNow,
  onCreateCategory,
  onLogout,
}: SettingsPageProps) {
  const [newCatName, setNewCatName] = useState('');

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    await onCreateCategory(newCatName);
    setNewCatName('');
  };

  return (
    <div>
      <header className="top-app-bar">
        <h1 className="top-app-title">Configurações</h1>
      </header>

      <div className="container" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="card">
          <div className="row between">
            <div>
              <strong>{user.name}</strong>
              <div className="muted">{user.email}</div>
            </div>
            <button type="button" className="btn-outline btn-sm" onClick={onLogout}>
              <LogOut size={14} /> Sair
            </button>
          </div>
        </div>

        <div className="card">
          <div className="row between">
            <div>
              <strong>Conexão e Sincronização</strong>
              <div className="muted">
                {pendingCount} alteração(ões) pendente(s) offline
              </div>
            </div>
            <div className="row">
              <span className={`badge ${isOnline ? 'badge-completed' : 'badge-offline'}`}>
                {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                {isOnline ? 'Online' : 'Offline'}
              </span>
              {pendingCount > 0 && isOnline && (
                <button type="button" className="btn-primary btn-sm" onClick={onSyncNow}>
                  <RefreshCw size={14} /> Sincronizar
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="card">
          <h4 style={{ marginTop: 0 }}>Categorias de Fases ({categories.length})</h4>
          <form onSubmit={handleCreate} className="inline-form" style={{ marginBottom: 12 }}>
            <input
              placeholder="Nova categoria de fase..."
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
            />
            <button type="submit" className="btn-primary btn-sm">
              <Plus size={14} /> Adicionar
            </button>
          </form>

          <div className="row" style={{ gap: 6 }}>
            {categories.map((c) => (
              <span key={c.id} className="badge badge-planned">
                {c.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
