import { FormEvent, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FolderOpen,
  Hammer,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Settings,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { StageDetailModal } from './components/StageDetailModal';
import { useAuth } from './hooks/useAuth';
import { useCatalog } from './hooks/useCatalog';
import { useManagement } from './hooks/useManagement';
import { useOfflineSync } from './hooks/useOfflineSync';
import { useOperations } from './hooks/useOperations';
import { useProjectStages } from './hooks/useProjectStages';
import { useProjects } from './hooks/useProjects';
import { AnalysisPage } from './pages/AnalysisPage';
import { AuditLogsPage } from './pages/AuditLogsPage';
import { AuthPage } from './pages/AuthPage';
import { CatalogView } from './pages/CatalogView';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentsPage } from './pages/DocumentsPage';
import { OperationsPage } from './pages/OperationsPage';
import { ProjectDetailPage } from './pages/ProjectDetailPage';
import { ProjectsListPage } from './pages/ProjectsListPage';
import { RdoPage } from './pages/RdoPage';
import { SettingsPage } from './pages/SettingsPage';
import { UsersAndTeamsPage } from './pages/UsersAndTeamsPage';
import { ProjectStatus } from './services/apiServices';
import { NotificationDTO, operationalService } from './services/operationalServices';

type NavSection =
  | 'dashboard'
  | 'projects'
  | 'users'
  | 'rdo'
  | 'operations'
  | 'catalog'
  | 'documents'
  | 'analysis'
  | 'audit'
  | 'settings';

export function App() {
  const { user, loading: authLoading, error: authError, login, register, logout } = useAuth();
  const [section, setSection] = useState<NavSection>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeStageId, setActiveStageId] = useState<string | null>(null);

  const [showCreateModal, setShowCreateModal] = useState<'project' | 'stage' | null>(null);
  const [notifications, setNotifications] = useState<NotificationDTO[]>([]);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [newProjCode, setNewProjCode] = useState('');
  const [newProjClient, setNewProjClient] = useState('');
  const [newProjCity, setNewProjCity] = useState('');
  const [newProjStatus, setNewProjStatus] = useState<ProjectStatus>('IN_PROGRESS');

  const [newStageTitle, setNewStageTitle] = useState('');
  const [newStagePhaseId, setNewStagePhaseId] = useState('');
  const [newStageRoomId, setNewStageRoomId] = useState('');

  const {
    projects,
    categories,
    reload: reloadProjects,
    createProject,
    updateProject,
    updateProjectMembers,
    addRoom,
    createCategory,
  } = useProjects(Boolean(user));

  const currentProject = projects.find((p) => p.id === selectedProjectId) ?? null;

  const {
    dashboard,
    users,
    teams,
    auditLogs,
    reloadDashboard,
    reloadOrg,
    createUser,
    updateUser,
    saveTeam,
  } = useManagement(Boolean(user), user?.role, currentProject?.id ?? null);

  const {
    stages,
    reload: reloadStages,
    createStage,
    addItem,
    startStage,
    completeStage,
    uploadPhoto,
  } = useProjectStages(currentProject?.id ?? null, () => {
    void reloadProjects();
    void reloadDashboard();
  });

  const { products, estimates, searchingWeb, createProduct, lookupWebPrices } = useCatalog(
    Boolean(user)
  );

  const ops = useOperations(Boolean(user), currentProject?.id ?? null);

  useEffect(() => {
    if (!user) return;
    void operationalService.listNotifications().then(setNotifications).catch(() => {});
  }, [user, section]);

  const { isOnline, pendingCount, syncError, clearSyncError, flushOutbox } = useOfflineSync(() => {
    void reloadProjects();
    void reloadStages();
    void reloadDashboard();
  });

  if (authLoading) return <div className="container">Carregando...</div>;
  if (!user) return <AuthPage onLogin={login} onRegister={register} error={authError} />;

  const activeStage = stages.find((s) => s.id === activeStageId) ?? null;

  const navigate = (target: NavSection, projectId: string | null = null) => {
    setSection(target);
    setSelectedProjectId(projectId);
    setMobileMenuOpen(false);
  };

  const handleFabClick = () => {
    if (section === 'projects' && currentProject) {
      setShowCreateModal('stage');
    } else {
      setShowCreateModal('project');
    }
  };

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProjName.trim()) return;
    await createProject({
      name: newProjName,
      code: newProjCode || undefined,
      clientName: newProjClient || undefined,
      city: newProjCity || undefined,
      status: newProjStatus,
    });
    setNewProjName('');
    setNewProjCode('');
    setNewProjClient('');
    setNewProjCity('');
    setShowCreateModal(null);
    void reloadDashboard();
    void reloadOrg();
  };

  const handleCreateStage = async (e: FormEvent) => {
    e.preventDefault();
    if (!currentProject) return;
    const phaseId = newStagePhaseId || categories[0]?.id;
    const roomId = newStageRoomId || currentProject.rooms[0]?.id;
    if (!phaseId || !roomId || !newStageTitle.trim()) return;
    await createStage({ phaseCategoryId: phaseId, roomId, title: newStageTitle });
    setNewStageTitle('');
    setShowCreateModal(null);
  };

  const sectionTitle: Record<NavSection, string> = {
    dashboard: 'Dashboard',
    projects: currentProject ? currentProject.name : 'Obras',
    users: 'Usuários & Equipes',
    rdo: 'Diário de Obra (RDO)',
    operations: 'Operação em Campo',
    catalog: 'Catálogo & Preços',
    documents: 'Documentos & Mídia',
    analysis: 'Relatórios & Análise',
    audit: 'Histórico de Auditoria',
    settings: 'Cadastros & Ajustes',
  };

  const unreadNotifs = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="saas-layout">
      <aside
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileMenuOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="sidebar-brand">
          <div className="row" style={{ gap: 8 }}>
            <Hammer size={22} color="#f59e0b" />
            {!sidebarCollapsed && <strong style={{ fontSize: 17 }}>ObraTrack</strong>}
          </div>
          <button
            type="button"
            className="icon-btn desktop-only"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-label="Recolher menu"
          >
            {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
          </button>
          <button
            type="button"
            className="icon-btn mobile-only"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div className="sidebar-group-label">VISÃO GERAL</div>
        <button
          type="button"
          className={`sidebar-item ${section === 'dashboard' ? 'active' : ''}`}
          onClick={() => navigate('dashboard')}
        >
          <LayoutDashboard size={18} />
          <span className="sidebar-label">Dashboard</span>
        </button>

        <div className="sidebar-group-label">GESTÃO</div>
        <button
          type="button"
          className={`sidebar-item ${section === 'projects' ? 'active' : ''}`}
          onClick={() => navigate('projects', null)}
        >
          <Building2 size={18} />
          <span className="sidebar-label">Obras</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'users' ? 'active' : ''}`}
          onClick={() => navigate('users')}
        >
          <Users size={18} />
          <span className="sidebar-label">Usuários & Equipes</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'settings' ? 'active' : ''}`}
          onClick={() => navigate('settings')}
        >
          <Settings size={18} />
          <span className="sidebar-label">Cadastros Auxiliares</span>
        </button>

        <div className="sidebar-group-label">OPERAÇÃO</div>
        <button
          type="button"
          className={`sidebar-item ${section === 'rdo' ? 'active' : ''}`}
          onClick={() => navigate('rdo')}
        >
          <ClipboardList size={18} />
          <span className="sidebar-label">Diário de Obra (RDO)</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'operations' ? 'active' : ''}`}
          onClick={() => navigate('operations')}
        >
          <Hammer size={18} />
          <span className="sidebar-label">Operação & Campo</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'catalog' ? 'active' : ''}`}
          onClick={() => navigate('catalog')}
        >
          <Package size={18} />
          <span className="sidebar-label">Catálogo & Preços</span>
        </button>

        <div className="sidebar-group-label">ACOMPANHAMENTO</div>
        <button
          type="button"
          className={`sidebar-item ${section === 'documents' ? 'active' : ''}`}
          onClick={() => navigate('documents')}
        >
          <FolderOpen size={18} />
          <span className="sidebar-label">Documentos & Mídia</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'analysis' ? 'active' : ''}`}
          onClick={() => navigate('analysis')}
        >
          <BarChart3 size={18} />
          <span className="sidebar-label">Relatórios</span>
        </button>
        <button
          type="button"
          className={`sidebar-item ${section === 'audit' ? 'active' : ''}`}
          onClick={() => navigate('audit')}
        >
          <History size={18} />
          <span className="sidebar-label">Histórico</span>
        </button>
      </aside>

      <div className="main-area">
        <header className="saas-header">
          <div className="row" style={{ gap: 10 }}>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu"
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumbs">
              <span>ObraTrack</span>
              <span>/</span>
              <strong>{sectionTitle[section]}</strong>
            </div>
          </div>

          <div className="row" style={{ gap: 8 }}>
            <select
              className="desktop-only"
              style={{ width: 200 }}
              value={selectedProjectId ?? ''}
              onChange={(e) => {
                const val = e.target.value || null;
                setSelectedProjectId(val);
                if (val && section === 'projects') setSection('projects');
              }}
            >
              <option value="">Todas as obras</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <span className={`badge ${isOnline ? 'badge-completed' : 'badge-offline'}`}>
              {isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
              {isOnline ? 'Online' : 'Offline'}
              {pendingCount > 0 && ` (${pendingCount})`}
            </span>

            <button
              type="button"
              className="icon-btn"
              title="Notificações"
              style={{ position: 'relative' }}
              onClick={() => setShowNotifPanel((v) => !v)}
            >
              <Bell size={18} color="#64748b" />
              {unreadNotifs > 0 && (
                <span
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    background: 'var(--danger)',
                    color: '#fff',
                    fontSize: 10,
                    borderRadius: 999,
                    padding: '1px 5px',
                  }}
                >
                  {unreadNotifs}
                </span>
              )}
            </button>

            <span className="desktop-only badge badge-planned">
              {user.name} ({user.role})
            </span>

            <button type="button" className="btn-outline btn-sm" onClick={logout} title="Sair">
              <LogOut size={14} />
            </button>
          </div>
        </header>

        <main className="main-content">
          {syncError && (
            <div
              className="card"
              style={{ marginBottom: 14, background: 'var(--danger-bg)', color: 'var(--danger)' }}
            >
              <div className="row between">
                <span>{syncError}</span>
                <button type="button" className="btn-outline btn-sm" onClick={clearSyncError}>
                  Fechar
                </button>
              </div>
            </div>
          )}

          {section === 'dashboard' && (
            <DashboardPage
              dashboard={dashboard}
              onSelectProject={(id) => navigate('projects', id)}
            />
          )}

          {section === 'projects' && !currentProject && (
            <ProjectsListPage
              projects={projects}
              onSelectProject={(id) => setSelectedProjectId(id)}
              onNewProject={() => setShowCreateModal('project')}
            />
          )}

          {section === 'projects' && currentProject && (
            <ProjectDetailPage
              project={currentProject}
              stages={stages}
              categories={categories}
              users={users}
              auditLogs={auditLogs}
              onBack={() => setSelectedProjectId(null)}
              onSelectStage={(id) => setActiveStageId(id)}
              onNewStage={() => setShowCreateModal('stage')}
              onAddRoom={addRoom}
              onUpdateProject={async (pid, payload) => {
                await updateProject(pid, payload);
                void reloadDashboard();
                void reloadOrg();
              }}
              onUpdateMembers={updateProjectMembers}
            />
          )}

          {section === 'users' && (
            <UsersAndTeamsPage
              users={users}
              teams={teams}
              currentUserRole={user.role}
              onCreateUser={createUser}
              onUpdateUser={updateUser}
              onSaveTeam={saveTeam}
            />
          )}

          {section === 'rdo' && (
            <RdoPage
              rdos={ops.rdos}
              projects={projects}
              userRole={user.role}
              defaultProjectId={currentProject?.id ?? null}
              onCreateRdo={ops.createRdo}
              onSubmitRdo={ops.submitRdo}
              onApproveRdo={ops.approveRdo}
              onRejectRdo={ops.rejectRdo}
            />
          )}

          {section === 'operations' && (
            <OperationsPage
              projects={projects}
              activities={ops.activities}
              professionals={ops.professionals}
              equipments={ops.equipments}
              movements={ops.movements}
              balances={ops.balances}
              occurrences={ops.occurrences}
              onCreateActivity={ops.createActivity}
              onUpdateActivity={ops.updateActivity}
              onCreateProfessional={ops.createProfessional}
              onCreateEquipment={ops.createEquipment}
              onRecordMovement={ops.recordMaterialMovement}
              onCreateOccurrence={ops.createOccurrence}
              onUpdateOccurrence={ops.updateOccurrenceStatus}
            />
          )}

          {section === 'catalog' && (
            <CatalogView
              products={products}
              estimates={estimates}
              searchingWeb={searchingWeb}
              onLookupWeb={lookupWebPrices}
              onCreateProduct={createProduct}
            />
          )}

          {section === 'documents' && (
            <DocumentsPage
              projects={projects}
              defaultProjectId={currentProject?.id ?? null}
            />
          )}

          {section === 'analysis' && (
            <AnalysisPage projects={projects} categories={categories} />
          )}

          {section === 'audit' && <AuditLogsPage logs={auditLogs} />}

          {section === 'settings' && (
            <SettingsPage
              user={user}
              categories={categories}
              isOnline={isOnline}
              pendingCount={pendingCount}
              onSyncNow={() => void flushOutbox()}
              onCreateCategory={createCategory}
              onLogout={logout}
            />
          )}
        </main>
      </div>

      <nav className="bottom-nav">
        <button
          type="button"
          className={`bottom-nav-item ${section === 'dashboard' ? 'active' : ''}`}
          onClick={() => navigate('dashboard')}
        >
          <LayoutDashboard size={19} />
          <span>Início</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${section === 'projects' ? 'active' : ''}`}
          onClick={() => navigate('projects', null)}
        >
          <ClipboardList size={19} />
          <span>Obras</span>
        </button>

        <div className="row" style={{ justifyContent: 'center' }}>
          <button
            type="button"
            className="fab-center"
            onClick={handleFabClick}
            aria-label="Adicionar"
          >
            <Plus size={26} />
          </button>
        </div>

        <button
          type="button"
          className={`bottom-nav-item ${section === 'rdo' ? 'active' : ''}`}
          onClick={() => navigate('rdo')}
        >
          <ClipboardList size={19} />
          <span>RDO</span>
        </button>

        <button
          type="button"
          className={`bottom-nav-item ${section === 'settings' ? 'active' : ''}`}
          onClick={() => navigate('settings')}
        >
          <Settings size={19} />
          <span>Ajustes</span>
        </button>
      </nav>

      {showCreateModal === 'project' && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Nova Obra</h3>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setShowCreateModal(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateProject}>
              <div className="grid-2">
                <div className="field">
                  <label>Nome da Obra</label>
                  <input
                    placeholder="Ex: Residencial Parque Sul"
                    value={newProjName}
                    onChange={(e) => setNewProjName(e.target.value)}
                    required
                    autoFocus
                  />
                </div>
                <div className="field">
                  <label>Código (Opcional)</label>
                  <input
                    placeholder="Ex: OBR-001"
                    value={newProjCode}
                    onChange={(e) => setNewProjCode(e.target.value)}
                  />
                </div>
              </div>
              <div className="grid-2">
                <div className="field">
                  <label>Cliente / Contratante</label>
                  <input
                    value={newProjClient}
                    onChange={(e) => setNewProjClient(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>Cidade</label>
                  <input
                    value={newProjCity}
                    onChange={(e) => setNewProjCity(e.target.value)}
                  />
                </div>
              </div>
              <div className="field">
                <label>Status Inicial</label>
                <select
                  value={newProjStatus}
                  onChange={(e) => setNewProjStatus(e.target.value as ProjectStatus)}
                >
                  <option value="PLANNING">Planejamento</option>
                  <option value="NOT_STARTED">Não iniciada</option>
                  <option value="IN_PROGRESS">Em andamento</option>
                </select>
              </div>
              <button type="submit" className="btn-primary" style={{ width: '100%' }}>
                Cadastrar Obra
              </button>
            </form>
          </div>
        </div>
      )}

      {showCreateModal === 'stage' && currentProject && (
        <div className="modal-backdrop">
          <div className="modal-content">
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Nova Etapa</h3>
              <button
                type="button"
                className="btn-outline btn-sm"
                onClick={() => setShowCreateModal(null)}
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateStage}>
              <div className="field">
                <label>Título da Etapa</label>
                <input
                  placeholder="Ex: Troca de piso"
                  value={newStageTitle}
                  onChange={(e) => setNewStageTitle(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="field">
                <label>Fase / Categoria</label>
                <select
                  value={newStagePhaseId || categories[0]?.id || ''}
                  onChange={(e) => setNewStagePhaseId(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>Cômodo / Ambiente</label>
                <select
                  value={newStageRoomId || currentProject.rooms[0]?.id || ''}
                  onChange={(e) => setNewStageRoomId(e.target.value)}
                >
                  {currentProject.rooms.map((r) => (
                    <option key={r.id} value={r.id}>{r.name}</option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn-accent" style={{ width: '100%' }}>
                Adicionar Etapa
              </button>
            </form>
          </div>
        </div>
      )}

      {activeStage && currentProject && (
        <StageDetailModal
          stage={activeStage}
          catalog={products}
          phaseName={
            categories.find((c) => c.id === activeStage.phaseCategoryId)?.name ?? 'Fase'
          }
          roomName={
            currentProject.rooms.find((r) => r.id === activeStage.roomId)?.name ?? 'Cômodo'
          }
          onClose={() => setActiveStageId(null)}
          onAddItem={addItem}
          onStart={startStage}
          onComplete={completeStage}
          onUploadPhoto={uploadPhoto}
        />
      )}

      {showNotifPanel && (
        <div className="modal-backdrop" onClick={() => setShowNotifPanel(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="row between" style={{ marginBottom: 12 }}>
              <h3 style={{ margin: 0 }}>Notificações ({unreadNotifs} não lidas)</h3>
              <div className="row">
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={async () => {
                    await operationalService.markAllNotificationsRead();
                    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
                  }}
                >
                  Marcar todas como lidas
                </button>
                <button
                  type="button"
                  className="btn-outline btn-sm"
                  onClick={() => setShowNotifPanel(false)}
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {notifications.map((n) => (
                <div
                  key={n.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 10,
                    background: n.isRead ? 'var(--surface)' : '#f0fdf4',
                    cursor: 'pointer',
                  }}
                  onClick={async () => {
                    await operationalService.markNotificationRead(n.id);
                    setNotifications((prev) =>
                      prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x))
                    );
                    setShowNotifPanel(false);
                    if (n.linkSection === 'rdo') navigate('rdo');
                    if (n.linkSection === 'operations') navigate('operations');
                  }}
                >
                  <strong>{n.title}</strong>
                  <div className="muted">{n.message}</div>
                  <div className="muted" style={{ fontSize: 11 }}>
                    {new Date(n.createdAt).toLocaleString('pt-BR')}
                  </div>
                </div>
              ))}
              {notifications.length === 0 && (
                <p className="muted">Nenhuma notificação no momento.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default App;
