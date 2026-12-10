import { FormEvent, useState } from 'react';
import { Plus, Shield, Users } from 'lucide-react';
import { RoleName, TeamDTO, UserSummaryDTO } from '../services/apiServices';

interface UsersAndTeamsPageProps {
  users: UserSummaryDTO[];
  teams: TeamDTO[];
  currentUserRole: RoleName;
  onCreateUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: RoleName;
  }) => Promise<void>;
  onUpdateUser: (
    id: string,
    payload: { name: string; role: RoleName; isActive: boolean }
  ) => Promise<void>;
  onSaveTeam: (payload: { name: string; memberIds: string[] }) => Promise<void>;
}

const ROLES: { value: RoleName; label: string }[] = [
  { value: 'ADMIN', label: 'Administrador' },
  { value: 'ENGINEER', label: 'Engenheiro' },
  { value: 'MASTER_BUILDER', label: 'Mestre de Obras' },
  { value: 'INSPECTOR', label: 'Fiscal' },
  { value: 'CLIENT', label: 'Cliente' },
];

export function UsersAndTeamsPage({
  users,
  teams,
  currentUserRole,
  onCreateUser,
  onUpdateUser,
  onSaveTeam,
}: UsersAndTeamsPageProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleName>('MASTER_BUILDER');

  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState<string[]>([]);

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    await onCreateUser({ name, email, password, role });
    setName('');
    setEmail('');
    setPassword('');
  };

  const handleCreateTeam = async (e: FormEvent) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    await onSaveTeam({ name: teamName, memberIds: teamMembers });
    setTeamName('');
    setTeamMembers([]);
  };

  return (
    <div className="grid-2">
      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <Shield size={18} color="#0f3d3e" />
          <h3 style={{ margin: 0 }}>Usuários e Permissões</h3>
        </div>

        {currentUserRole === 'ADMIN' ? (
          <>
            <form onSubmit={handleCreateUser} style={{ marginBottom: 16 }}>
              <div className="grid-2">
                <div className="field">
                  <label>Nome</label>
                  <input value={name} onChange={(e) => setName(e.target.value)} required />
                </div>
                <div className="field">
                  <label>E-mail</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Senha inicial</label>
                  <input
                    type="password"
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>Perfil</label>
                  <select value={role} onChange={(e) => setRole(e.target.value as RoleName)}>
                    {ROLES.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button type="submit" className="btn-primary btn-sm">
                <Plus size={14} /> Cadastrar Usuário
              </button>
            </form>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {users.map((u) => (
                <div
                  key={u.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 10,
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div>
                    <strong>{u.name}</strong>
                    <div className="muted">{u.email}</div>
                  </div>
                  <div className="row">
                    <select
                      style={{ width: 'auto' }}
                      value={u.role}
                      onChange={(e) =>
                        onUpdateUser(u.id, {
                          name: u.name,
                          role: e.target.value as RoleName,
                          isActive: u.isActive,
                        })
                      }
                    >
                      {ROLES.map((r) => (
                        <option key={r.value} value={r.value}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className={`btn-sm ${u.isActive ? 'btn-success' : 'btn-outline'}`}
                      onClick={() =>
                        onUpdateUser(u.id, {
                          name: u.name,
                          role: u.role,
                          isActive: !u.isActive,
                        })
                      }
                    >
                      {u.isActive ? 'Ativo' : 'Inativo'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="muted">Somente administradores podem gerenciar usuários.</p>
        )}
      </div>

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <Users size={18} color="#0f3d3e" />
          <h3 style={{ margin: 0 }}>Equipes ({teams.length})</h3>
        </div>

        {currentUserRole === 'ADMIN' && (
          <form onSubmit={handleCreateTeam} className="inline-form" style={{ marginBottom: 16 }}>
            <input
              placeholder="Nome da equipe (ex: Equipe Alvenaria A)"
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              required
            />
            <button type="submit" className="btn-accent btn-sm">
              <Plus size={14} /> Criar
            </button>
          </form>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {teams.map((t) => (
            <div
              key={t.id}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 8,
                padding: 10,
              }}
            >
              <strong>{t.name}</strong>
              <div className="muted">{t.memberIds.length} membro(s)</div>
            </div>
          ))}
          {teams.length === 0 && (
            <p className="muted">Nenhuma equipe cadastrada ainda.</p>
          )}
        </div>
      </div>
    </div>
  );
}
