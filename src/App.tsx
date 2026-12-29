import React, { useState } from "react";
import {
  LayoutDashboard,
  Building2,
  NotebookPen,
  CalendarRange,
  Wallet,
  ClipboardList,
  Package,
  Users,
  Truck,
  FolderOpen,
  Bot,
  FileBarChart2,
  Eye,
  MessageSquare,
  Settings,
  BookOpen,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { StoreProvider, useStore } from "./context/StoreContext";
import { ROLE_LABELS, ROLE_PERMISSIONS, type ModuleId, type UserRole } from "./types";
import { ToastHost } from "./components/ui";
import { AuthScreen } from "./components/AuthScreen";
import { DashboardView } from "./components/DashboardView";
import { ProjectsView } from "./components/ProjectsView";
import { DiaryView } from "./components/DiaryView";
import { ScheduleView } from "./components/ScheduleView";
import { FinanceView } from "./components/FinanceView";
import { WorkOrdersView } from "./components/WorkOrdersView";
import { MaterialsView } from "./components/MaterialsView";
import { TeamView } from "./components/TeamView";
import { SuppliersView } from "./components/SuppliersView";
import { DocumentsView } from "./components/DocumentsView";
import { AiAgentsView } from "./components/AiAgentsView";
import { ReportsView } from "./components/ReportsView";
import { ClientPortalView } from "./components/ClientPortalView";
import { WhatsappView } from "./components/WhatsappView";
import { ManualView } from "./components/ManualView";
import { SettingsView } from "./components/SettingsView";

interface NavItem {
  id: ModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Principal" },
  { id: "obras", label: "Obras", icon: Building2, group: "Principal" },
  { id: "diario", label: "Diário inteligente", icon: NotebookPen, group: "Operação" },
  { id: "cronograma", label: "Cronograma", icon: CalendarRange, group: "Operação" },
  { id: "notas_os", label: "Notas & OS", icon: ClipboardList, group: "Operação" },
  { id: "financeiro", label: "Financeiro", icon: Wallet, group: "Gestão" },
  { id: "materiais", label: "Materiais e estoque", icon: Package, group: "Gestão" },
  { id: "fornecedores", label: "Fornecedores e compras", icon: Truck, group: "Gestão" },
  { id: "equipes", label: "Equipes e permissões", icon: Users, group: "Gestão" },
  { id: "documentos", label: "Documentos", icon: FolderOpen, group: "Gestão" },
  { id: "ia", label: "Agentes de IA", icon: Bot, group: "Inteligência" },
  { id: "relatorios", label: "Relatórios", icon: FileBarChart2, group: "Inteligência" },
  { id: "whatsapp", label: "WhatsApp / Campo", icon: MessageSquare, group: "Canais" },
  { id: "portal", label: "Portal do cliente", icon: Eye, group: "Canais" },
  { id: "manual", label: "Guia de uso / PDF", icon: BookOpen, group: "Ajuda" },
  { id: "configuracoes", label: "Configurações e planos", icon: Settings, group: "Sistema" },
];

const MOBILE_TABS: { id: ModuleId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "dashboard", label: "Painel", icon: LayoutDashboard },
  { id: "obras", label: "Obras", icon: Building2 },
  { id: "diario", label: "Diário", icon: NotebookPen },
  { id: "notas_os", label: "OS/Notas", icon: ClipboardList },
  { id: "manual", label: "Manual", icon: BookOpen },
];

function AppShell() {
  const {
    state,
    currentUser,
    activeModule,
    setActiveModule,
    setActiveRole,
    setSelectedProjectId,
    logout,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Separated Registration / Login gate before entering the system
  if (!currentUser) {
    return (
      <>
        <AuthScreen />
        <ToastHost />
      </>
    );
  }

  const allowed = ROLE_PERMISSIONS[state.activeRole];
  const visibleNav = NAV_ITEMS.filter((item) => allowed.includes(item.id));
  const groups = Array.from(new Set(visibleNav.map((i) => i.group)));
  const currentNav = NAV_ITEMS.find((i) => i.id === activeModule) || NAV_ITEMS[0];

  function handleNavigate(id: ModuleId) {
    if (id !== "obras") setSelectedProjectId(null);
    setActiveModule(id);
    setMobileMenuOpen(false);
  }

  function renderView() {
    if (!allowed.includes(activeModule)) {
      return <ClientPortalView />;
    }
    switch (activeModule) {
      case "dashboard":
        return <DashboardView />;
      case "obras":
        return <ProjectsView />;
      case "diario":
        return <DiaryView />;
      case "cronograma":
        return <ScheduleView />;
      case "financeiro":
        return <FinanceView />;
      case "notas_os":
        return <WorkOrdersView />;
      case "materiais":
        return <MaterialsView />;
      case "equipes":
        return <TeamView />;
      case "fornecedores":
        return <SuppliersView />;
      case "documentos":
        return <DocumentsView />;
      case "ia":
        return <AiAgentsView />;
      case "relatorios":
        return <ReportsView />;
      case "portal":
        return <ClientPortalView />;
      case "whatsapp":
        return <WhatsappView />;
      case "manual":
        return <ManualView />;
      case "configuracoes":
        return <SettingsView />;
      default:
        return <DashboardView />;
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#11161F] text-slate-300">
      <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
        <button
          type="button"
          onClick={() => handleNavigate(allowed[0] || "dashboard")}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          BuildFlow AI
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          aria-label="Fechar menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {groups.map((group) => (
          <div key={group}>
            <div className="mb-1.5 px-2.5 text-[11px] font-medium text-slate-500">
              {group}
            </div>
            <div className="space-y-0.5">
              {visibleNav
                .filter((i) => i.group === group)
                .map((item) => {
                  const Icon = item.icon;
                  const active = activeModule === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleNavigate(item.id)}
                      className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium transition-colors whitespace-nowrap ${
                        active
                          ? "bg-[#1E40AF] text-white"
                          : "text-slate-300 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0 opacity-90" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-4 py-3.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-medium text-white truncate">
              {state.company.name || currentUser.companyName}
            </div>
            <div className="mt-0.5 text-slate-400 truncate">{currentUser.name}</div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Sair da conta"
            className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white shrink-0"
            aria-label="Sair da conta"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F5F6F8] text-[#111827]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-[248px] no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-[260px] max-w-[82vw]">{sidebarContent}</div>
          <button
            type="button"
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar navegação"
          />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[248px]">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8 no-print">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline whitespace-nowrap">BuildFlow AI</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="truncate font-semibold text-slate-900 whitespace-nowrap">
                {currentNav.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <select
              value={state.activeRole}
              onChange={(e) => setActiveRole(e.target.value as UserRole)}
              aria-label="Perfil de acesso ativo"
              className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-700 focus:border-[#1E40AF] focus:outline-none"
            >
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <option key={role} value={role}>
                  Perfil: {ROLE_LABELS[role]}
                </option>
              ))}
            </select>

            {allowed.includes("manual") && activeModule !== "manual" && (
              <button
                type="button"
                onClick={() => handleNavigate("manual")}
                className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Manual PDF
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 pb-24 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-[1320px]">{renderView()}</div>
        </main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-20 flex h-14 items-center justify-around border-t border-slate-200 bg-white lg:hidden no-print">
        {MOBILE_TABS.filter((t) => allowed.includes(t.id)).map((t) => {
          const Icon = t.icon;
          const active = activeModule === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => handleNavigate(t.id)}
              className={`flex flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-medium ${
                active ? "text-[#1E40AF]" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      <ToastHost />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
