import { ChangeEvent, useEffect, useState } from 'react';
import { Download, FileText, Trash2, Upload, Video, X } from 'lucide-react';
import { ProjectSummary } from '../services/apiServices';
import { AttachmentDTO, operationalService } from '../services/operationalServices';

interface DocumentsPageProps {
  projects: ProjectSummary[];
  defaultProjectId?: string | null;
}

export function DocumentsPage({ projects, defaultProjectId }: DocumentsPageProps) {
  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [category, setCategory] = useState('Planta / Projeto');
  const [caption, setCaption] = useState('');
  const [items, setItems] = useState<AttachmentDTO[]>([]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const reload = async () => {
    try {
      const list = await operationalService.listAttachments(projectId || undefined);
      setItems(list);
    } catch {
      // ignore offline
    }
  };

  useEffect(() => {
    void reload();
  }, [projectId]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetProj = projectId || projects[0]?.id;
    if (!file || !targetProj) return;

    const form = new FormData();
    form.append('projectId', targetProj);
    form.append('entityType', 'PROJECT');
    form.append('entityId', targetProj);
    form.append('category', category);
    if (caption) form.append('caption', caption);
    form.append('file', file);

    await operationalService.uploadAttachment(form);
    setCaption('');
    e.target.value = '';
    await reload();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente excluir este arquivo?')) return;
    await operationalService.deleteAttachment(id);
    await reload();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div className="card">
        <h4 style={{ marginTop: 0 }}>Enviar Foto, Vídeo ou Documento</h4>
        <div className="grid-3" style={{ marginBottom: 10 }}>
          <select value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            <option value="">Todas as obras</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Planta / Projeto">Planta / Projeto</option>
            <option value="Nota Fiscal">Nota Fiscal</option>
            <option value="Ordem de Serviço">Ordem de Serviço</option>
            <option value="Evidência Fotográfica">Evidência Fotográfica</option>
            <option value="Vídeo de Campo">Vídeo de Campo</option>
          </select>
          <input
            placeholder="Legenda (opcional)"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>
        <label className="btn-primary btn-sm" style={{ margin: 0, cursor: 'pointer', display: 'inline-flex' }}>
          <Upload size={14} /> Selecionar Arquivo
          <input
            type="file"
            accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx"
            style={{ display: 'none' }}
            onChange={handleUpload}
          />
        </label>
      </div>

      <div className="grid-3">
        {items.map((item) => (
          <div key={item.id} className="card" style={{ padding: 0, overflow: 'hidden' }}>
            {item.mediaType === 'IMAGE' ? (
              <img
                src={item.url}
                alt={item.fileName}
                style={{ width: '100%', height: 160, objectFit: 'cover', cursor: 'pointer', display: 'block' }}
                onClick={() => setLightboxUrl(item.url)}
              />
            ) : (
              <div
                style={{
                  height: 160,
                  background: 'var(--surface-alt)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {item.mediaType === 'VIDEO' ? <Video size={36} color="#0f3d3e" /> : <FileText size={36} color="#0f3d3e" />}
              </div>
            )}
            <div style={{ padding: 12 }}>
              <strong style={{ fontSize: 13 }}>{item.fileName}</strong>
              <div className="muted" style={{ fontSize: 12 }}>
                {item.category} • {item.uploadedBy}
              </div>
              {item.caption && <div className="muted" style={{ fontSize: 12 }}>{item.caption}</div>}
              <div className="row" style={{ marginTop: 8 }}>
                <a href={item.url} download={item.fileName} className="btn-outline btn-sm" style={{ textDecoration: 'none' }}>
                  <Download size={13} /> Baixar
                </a>
                <button type="button" className="btn-outline btn-sm" onClick={() => void handleDelete(item.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: 28 }}>
            <p className="muted" style={{ margin: 0 }}>Nenhum documento ou mídia cadastrado.</p>
          </div>
        )}
      </div>

      {lightboxUrl && (
        <div className="modal-backdrop" onClick={() => setLightboxUrl(null)}>
          <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
            <button
              type="button"
              className="btn-primary btn-sm"
              style={{ position: 'absolute', top: 8, right: 8 }}
              onClick={() => setLightboxUrl(null)}
            >
              <X size={16} />
            </button>
            <img src={lightboxUrl} alt="Preview" style={{ maxWidth: '90vw', maxHeight: '85vh', borderRadius: 8 }} />
          </div>
        </div>
      )}
    </div>
  );
}
