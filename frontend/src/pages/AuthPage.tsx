import { FormEvent, useState } from 'react';
import { Hammer } from 'lucide-react';

interface AuthPageProps {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (name: string, email: string, password: string) => Promise<void>;
  error: string | null;
}

export function AuthPage({ onLogin, onRegister, error }: AuthPageProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isRegister) {
      await onRegister(name, email, password);
    } else {
      await onLogin(email, password);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 420, marginTop: 64 }}>
      <div className="card">
        <div className="row" style={{ marginBottom: 16 }}>
          <Hammer size={28} color="#d97706" />
          <div>
            <h2 style={{ margin: 0 }}>ObraTrack</h2>
            <span className="muted">Organização de Etapas, Materiais e Custos</span>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <div className="field">
              <label>Nome</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
          )}
          <div className="field">
            <label>E-mail</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="field">
            <label>Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          {error && (
            <p style={{ color: 'var(--danger)', fontSize: 13, marginBottom: 12 }}>{error}</p>
          )}

          <button type="submit" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }}>
            {isRegister ? 'Criar Conta' : 'Entrar'}
          </button>
        </form>

        <div style={{ marginTop: 14, textAlign: 'center' }}>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setIsRegister((v) => !v)}
          >
            {isRegister ? 'Já tenho conta — Entrar' : 'Não tem conta? Cadastre-se'}
          </button>
        </div>
      </div>
    </div>
  );
}
