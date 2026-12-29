import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";
import { INITIAL_STATE, STANDARD_STAGES } from "../data/seed";
import type {
  AiChatMessage,
  AppState,
  ClientAnnouncement,
  CompanySettings,
  DiaryEntry,
  Employee,
  FinancialTransaction,
  MaterialItem,
  MaterialMovement,
  ModuleId,
  Occurrence,
  Project,
  ProjectDocument,
  PurchaseOrder,
  PurchaseQuote,
  SavedReport,
  ScheduleStage,
  Supplier,
  TimeLog,
  UserAccount,
  UserRole,
  WhatsappMessage,
  WorkOrder,
} from "../types";
import { generateId, todayISO } from "../lib/format";
import { getApiAuthToken, setApiAuthToken } from "../lib/ai";

export interface ToastMessage {
  id: string;
  text: string;
  tone: "info" | "success" | "warning" | "error";
}

export interface SupabaseStatus {
  checked: boolean;
  backendReachable: boolean;
  configured: boolean;
  schemaReady: boolean;
  aiConfigured: boolean;
  loadingWorkspace: boolean;
}

interface RegisterInput {
  name: string;
  email: string;
  password: string;
  companyName: string;
  cnpj?: string;
  city?: string;
  whatsappNumber?: string;
  plan: CompanySettings["plan"];
}

interface StoreContextValue {
  state: AppState;
  currentUser: UserAccount | null;
  supabaseStatus: SupabaseStatus;
  refreshHealth: () => Promise<void>;
  refreshWorkspace: () => Promise<void>;
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  openProjectWorkspace: (id: string) => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;

  // Auth
  registerAccount: (
    input: RegisterInput
  ) => Promise<{ ok: boolean; error?: string; message?: string; needsEmailConfirmation?: boolean }>;
  loginAccount: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  // Company & RBAC
  setActiveRole: (role: UserRole) => void;
  updateCompany: (patch: Partial<CompanySettings>) => void;
  resetAllData: () => void;
  importStateJson: (raw: string) => boolean;

  // Projects
  addProject: (data: Omit<Project, "id">) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  // Diary
  addDiaryEntry: (data: Omit<DiaryEntry, "id" | "createdAt">) => DiaryEntry;
  updateDiaryEntry: (id: string, patch: Partial<DiaryEntry>) => void;
  deleteDiaryEntry: (id: string) => void;

  // Schedule
  addStage: (data: Omit<ScheduleStage, "id">) => void;
  updateStage: (id: string, patch: Partial<ScheduleStage>) => void;
  deleteStage: (id: string) => void;

  // Financial
  addTransaction: (data: Omit<FinancialTransaction, "id">) => void;
  updateTransaction: (id: string, patch: Partial<FinancialTransaction>) => void;
  deleteTransaction: (id: string) => void;

  // Work Orders & Notes
  addWorkOrder: (data: Omit<WorkOrder, "id" | "number" | "createdAt">) => WorkOrder;
  updateWorkOrder: (id: string, patch: Partial<WorkOrder>) => void;
  deleteWorkOrder: (id: string) => void;

  // Materials & Stock
  addMaterial: (data: Omit<MaterialItem, "id" | "lastUpdated">) => void;
  updateMaterial: (id: string, patch: Partial<MaterialItem>) => void;
  deleteMaterial: (id: string) => void;
  addMaterialMovement: (data: Omit<MaterialMovement, "id">) => void;

  // Employees & Time logs
  addEmployee: (data: Omit<Employee, "id">) => void;
  updateEmployee: (id: string, patch: Partial<Employee>) => void;
  deleteEmployee: (id: string) => void;
  addTimeLog: (data: Omit<TimeLog, "id">) => void;

  // Suppliers, Quotes & POs
  addSupplier: (data: Omit<Supplier, "id">) => void;
  updateSupplier: (id: string, patch: Partial<Supplier>) => void;
  deleteSupplier: (id: string) => void;
  addQuote: (data: Omit<PurchaseQuote, "id" | "code" | "createdAt">) => void;
  updateQuote: (id: string, patch: Partial<PurchaseQuote>) => void;
  addPurchaseOrder: (data: Omit<PurchaseOrder, "id" | "code" | "createdAt">) => void;
  receivePurchaseOrder: (id: string, syncStock: boolean, syncFinance: boolean) => void;

  // Documents
  addDocument: (data: Omit<ProjectDocument, "id">) => void;
  updateDocument: (id: string, patch: Partial<ProjectDocument>) => void;
  deleteDocument: (id: string) => void;

  // Occurrences & Announcements
  addOccurrence: (data: Omit<Occurrence, "id">) => void;
  updateOccurrence: (id: string, patch: Partial<Occurrence>) => void;
  addAnnouncement: (data: Omit<ClientAnnouncement, "id">) => void;
  deleteAnnouncement: (id: string) => void;

  // Reports
  addSavedReport: (data: Omit<SavedReport, "id">) => void;
  updateSavedReport: (id: string, patch: Partial<SavedReport>) => void;

  // WhatsApp & AI
  addWhatsappMessage: (data: Omit<WhatsappMessage, "id" | "createdAt">) => void;
  addAiMessage: (data: Omit<AiChatMessage, "id" | "createdAt">) => void;
  clearAiHistory: (agent?: string) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

async function apiRequest<T = unknown>(
  url: string,
  options: { method?: string; body?: unknown; token?: string | null } = {}
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  const token = options.token !== undefined ? options.token : getApiAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method || "GET",
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new Error(
      "Sem conexão com o servidor do aplicativo. Recarregue a página e tente novamente."
    );
  }
  const contentType = res.headers.get("content-type") || "";
  const isJson = contentType.includes("application/json");
  const data = isJson ? await res.json().catch(() => ({})) : {};
  if (!res.ok) {
    const serverError =
      data && typeof data.error === "string" && data.error.trim().length > 0
        ? data.error.trim()
        : "";
    const message =
      serverError ||
      (isJson
        ? `Erro ao comunicar com o banco de dados (HTTP ${res.status}).`
        : `Resposta inesperada do servidor (HTTP ${res.status}). Recarregue a página ou tente novamente.`);
    const err = new Error(message);
    (err as Error & { code?: string; status?: number }).code = data?.code;
    (err as Error & { code?: string; status?: number }).status = res.status;
    throw err;
  }
  return data as T;
}

function recalcProjectProgress(
  projects: Project[],
  stages: ScheduleStage[],
  projectId: string
): { projects: Project[]; changedProject?: Project } {
  const projectStages = stages.filter((s) => s.projectId === projectId);
  if (projectStages.length === 0) return { projects };
  const avg = Math.round(
    projectStages.reduce((acc, s) => acc + s.progress, 0) / projectStages.length
  );
  let changedProject: Project | undefined;
  const nextProjects = projects.map((p) => {
    if (p.id !== projectId) return p;
    const hasLate = projectStages.some((s) => s.status === "atrasada");
    const status: Project["status"] =
      avg === 100
        ? "concluida"
        : hasLate
          ? "atrasada"
          : p.status === "concluida"
            ? "andamento"
            : p.status;
    const updated: Project = { ...p, progress: avg, status };
    if (updated.progress !== p.progress || updated.status !== p.status) {
      changedProject = updated;
    }
    return updated;
  });
  return { projects: nextProjects, changedProject };
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(INITIAL_STATE);
  const stateRef = useRef<AppState>(INITIAL_STATE);
  stateRef.current = state;

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeModule, setActiveModule] = useState<ModuleId>("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseStatus>({
    checked: false,
    backendReachable: true,
    configured: false,
    schemaReady: false,
    aiConfigured: false,
    loadingWorkspace: false,
  });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = generateId("toast");
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      window.setTimeout(() => dismissToast(id), 4000);
    },
    [dismissToast]
  );

  const reportSyncError = useCallback(
    (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Erro ao salvar alterações no Supabase.";
      notify(msg, "error");
    },
    [notify]
  );

  const refreshHealth = useCallback(async () => {
    try {
      const info = await apiRequest<{
        aiConfigured: boolean;
        supabaseConfigured: boolean;
        schemaReady: boolean;
      }>("/api/health", { token: null });
      setSupabaseStatus((prev) => ({
        ...prev,
        checked: true,
        backendReachable: true,
        configured: Boolean(info.supabaseConfigured),
        schemaReady: Boolean(info.schemaReady),
        aiConfigured: Boolean(info.aiConfigured),
      }));
    } catch {
      setSupabaseStatus((prev) => ({
        ...prev,
        checked: true,
        backendReachable: false,
      }));
    }
  }, []);

  useEffect(() => {
    void refreshHealth();
  }, [refreshHealth]);

  const loadWorkspace = useCallback(
    async (token: string, userOverride?: UserAccount) => {
      setSupabaseStatus((prev) => ({ ...prev, loadingWorkspace: true }));
      try {
        const res = await apiRequest<{
          company: CompanySettings;
          role: UserRole;
          entities: Partial<AppState>;
        }>("/api/workspace", { token });

        const nextState: AppState = {
          ...INITIAL_STATE,
          accounts: userOverride ? [userOverride] : stateRef.current.accounts,
          currentUserEmail: userOverride?.email || stateRef.current.currentUserEmail,
          company: { ...INITIAL_STATE.company, ...res.company },
          activeRole: res.role || "admin",
          projects: (res.entities.projects as Project[]) || [],
          diaryEntries: (res.entities.diaryEntries as DiaryEntry[]) || [],
          scheduleStages: (res.entities.scheduleStages as ScheduleStage[]) || [],
          transactions: (res.entities.transactions as FinancialTransaction[]) || [],
          workOrders: (res.entities.workOrders as WorkOrder[]) || [],
          materials: (res.entities.materials as MaterialItem[]) || [],
          materialMovements: (res.entities.materialMovements as MaterialMovement[]) || [],
          employees: (res.entities.employees as Employee[]) || [],
          timeLogs: (res.entities.timeLogs as TimeLog[]) || [],
          suppliers: (res.entities.suppliers as Supplier[]) || [],
          quotes: (res.entities.quotes as PurchaseQuote[]) || [],
          purchaseOrders: (res.entities.purchaseOrders as PurchaseOrder[]) || [],
          documents: (res.entities.documents as ProjectDocument[]) || [],
          occurrences: (res.entities.occurrences as Occurrence[]) || [],
          announcements: (res.entities.announcements as ClientAnnouncement[]) || [],
          savedReports: (res.entities.savedReports as SavedReport[]) || [],
          whatsappMessages: (res.entities.whatsappMessages as WhatsappMessage[]) || [],
          aiHistory: (res.entities.aiHistory as AiChatMessage[]) || [],
        };
        setState(nextState);
        setSupabaseStatus((prev) => ({
          ...prev,
          configured: true,
          schemaReady: true,
          loadingWorkspace: false,
        }));
        return true;
      } catch (err) {
        setSupabaseStatus((prev) => ({ ...prev, loadingWorkspace: false }));
        reportSyncError(err);
        return false;
      }
    },
    [reportSyncError]
  );

  const refreshWorkspace = useCallback(async () => {
    const token = getApiAuthToken();
    if (!token) return;
    await loadWorkspace(token);
  }, [loadWorkspace]);

  // Persistence helpers
  const persistInsert = useCallback(
    (entity: string, itemOrItems: unknown) => {
      const body = Array.isArray(itemOrItems)
        ? { items: itemOrItems }
        : { item: itemOrItems };
      void apiRequest(`/api/entities/${entity}`, { method: "POST", body }).catch(
        reportSyncError
      );
    },
    [reportSyncError]
  );

  const persistUpdate = useCallback(
    (entity: string, id: string, patch: unknown) => {
      void apiRequest(`/api/entities/${entity}/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: { patch },
      }).catch(reportSyncError);
    },
    [reportSyncError]
  );

  const persistDelete = useCallback(
    (entity: string, id: string) => {
      void apiRequest(`/api/entities/${entity}/${encodeURIComponent(id)}`, {
        method: "DELETE",
      }).catch(reportSyncError);
    },
    [reportSyncError]
  );

  const openProjectWorkspace = useCallback((id: string) => {
    setSelectedProjectId(id);
    setActiveModule("obras");
  }, []);

  // Auth Actions (Supabase Auth — token kept strictly in JS memory)
  const registerAccount = useCallback(
    async (
      input: RegisterInput
    ): Promise<{ ok: boolean; error?: string; message?: string; needsEmailConfirmation?: boolean }> => {
      try {
        const data = await apiRequest<{
          ok: boolean;
          needsEmailConfirmation: boolean;
          message?: string;
          accessToken?: string;
          user?: UserAccount;
        }>("/api/auth/register", { method: "POST", body: input, token: null });

        if (data.needsEmailConfirmation) {
          notify(data.message || "Verifique seu e-mail para confirmar o cadastro.", "info");
          return {
            ok: true,
            needsEmailConfirmation: true,
            message: data.message,
          };
        }

        if (!data.accessToken || !data.user) {
          return { ok: false, error: "Não foi possível iniciar a sessão após o cadastro." };
        }

        setApiAuthToken(data.accessToken);
        setCurrentUser(data.user);
        setActiveModule("dashboard");
        await loadWorkspace(data.accessToken, data.user);
        notify(`Conta criada no Supabase! Bem-vindo à BuildFlow AI, ${data.user.name}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Erro ao criar conta.";
        return { ok: false, error: msg };
      }
    },
    [loadWorkspace, notify]
  );

  const loginAccount = useCallback(
    async (email: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const data = await apiRequest<{
          ok: boolean;
          accessToken: string;
          user: UserAccount;
        }>("/api/auth/login", {
          method: "POST",
          body: { email, password },
          token: null,
        });

        setApiAuthToken(data.accessToken);
        setCurrentUser(data.user);
        setActiveModule("dashboard");
        await loadWorkspace(data.accessToken, data.user);
        notify(`Bem-vindo de volta, ${data.user.name}.`);
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Credenciais inválidas.";
        return { ok: false, error: msg };
      }
    },
    [loadWorkspace, notify]
  );

  const logout = useCallback(() => {
    const token = getApiAuthToken();
    if (token) {
      void apiRequest("/api/auth/logout", { method: "POST", token }).catch(() => undefined);
    }
    setApiAuthToken(null);
    setCurrentUser(null);
    setState(INITIAL_STATE);
    setSelectedProjectId(null);
    setActiveModule("dashboard");
    notify("Sessão encerrada com segurança.", "info");
  }, [notify]);

  const setActiveRole = useCallback(
    (role: UserRole) => {
      setState((prev) => ({ ...prev, activeRole: role }));
      if (role === "cliente") {
        setActiveModule("portal");
      } else if (activeModule === "portal" && role === "mestre") {
        setActiveModule("dashboard");
      }
      notify(`Visualização alternada para ${role.toUpperCase()}.`, "info");
    },
    [activeModule, notify]
  );

  const updateCompany = useCallback(
    (patch: Partial<CompanySettings>) => {
      setState((prev) => ({ ...prev, company: { ...prev.company, ...patch } }));
      void apiRequest("/api/company", { method: "PATCH", body: patch })
        .then(() => notify("Configurações da construtora salvas no Supabase."))
        .catch(reportSyncError);
    },
    [notify, reportSyncError]
  );

  const resetAllData = useCallback(() => {
    setState((prev) => ({
      ...INITIAL_STATE,
      accounts: prev.accounts,
      currentUserEmail: prev.currentUserEmail,
      company: prev.company,
      activeRole: prev.activeRole,
    }));
    setSelectedProjectId(null);
    setActiveModule("dashboard");
    void apiRequest("/api/workspace/reset", { method: "POST" })
      .then(() => notify("Todos os registros operacionais foram zerados no banco.", "info"))
      .catch(reportSyncError);
  }, [notify, reportSyncError]);

  const importStateJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (!Array.isArray(parsed.projects)) throw new Error("Formato inválido");
        void apiRequest("/api/workspace/import", { method: "POST", body: parsed })
          .then(async () => {
            await refreshWorkspace();
            notify("Backup importado para o Supabase com sucesso.");
          })
          .catch(reportSyncError);
        return true;
      } catch {
        notify("Arquivo de backup inválido.", "error");
        return false;
      }
    },
    [notify, refreshWorkspace, reportSyncError]
  );

  // Projects
  const addProject = useCallback(
    (data: Omit<Project, "id">) => {
      const project: Project = { ...data, id: generateId("obra") };
      const initialStages: ScheduleStage[] = STANDARD_STAGES.map((name, i) => ({
        id: generateId("etapa"),
        projectId: project.id,
        order: i + 1,
        name,
        responsible: project.engineerName,
        plannedStart: project.startDate,
        plannedEnd: project.expectedEndDate,
        progress: 0,
        status: "nao_iniciada",
      }));
      setState((prev) => ({
        ...prev,
        projects: [project, ...prev.projects],
        scheduleStages: [...prev.scheduleStages, ...initialStages],
      }));
      persistInsert("projects", project);
      persistInsert("scheduleStages", initialStages);
      notify(`Obra "${project.name}" cadastrada com as 9 etapas padrão.`);
      return project;
    },
    [notify, persistInsert]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<Project>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      persistUpdate("projects", id, patch);
      notify("Obra atualizada.");
    },
    [notify, persistUpdate]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
      persistDelete("projects", id);
      if (selectedProjectId === id) setSelectedProjectId(null);
      notify("Obra removida.", "info");
    },
    [notify, persistDelete, selectedProjectId]
  );

  // Diary
  const addDiaryEntry = useCallback(
    (data: Omit<DiaryEntry, "id" | "createdAt">) => {
      const entry: DiaryEntry = {
        ...data,
        id: generateId("diario"),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        diaryEntries: [entry, ...prev.diaryEntries],
      }));
      persistInsert("diaryEntries", entry);
      notify("Registro adicionado ao diário de obra.");
      return entry;
    },
    [notify, persistInsert]
  );

  const updateDiaryEntry = useCallback(
    (id: string, patch: Partial<DiaryEntry>) => {
      setState((prev) => ({
        ...prev,
        diaryEntries: prev.diaryEntries.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      persistUpdate("diaryEntries", id, patch);
      notify("Diário atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteDiaryEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        diaryEntries: prev.diaryEntries.filter((d) => d.id !== id),
      }));
      persistDelete("diaryEntries", id);
      notify("Registro excluído.", "info");
    },
    [notify, persistDelete]
  );

  // Schedule
  const addStage = useCallback(
    (data: Omit<ScheduleStage, "id">) => {
      const stage: ScheduleStage = { ...data, id: generateId("etapa") };
      const nextStages = [...stateRef.current.scheduleStages, stage];
      const { projects, changedProject } = recalcProjectProgress(
        stateRef.current.projects,
        nextStages,
        stage.projectId
      );
      setState((prev) => ({
        ...prev,
        scheduleStages: [...prev.scheduleStages, stage],
        projects,
      }));
      persistInsert("scheduleStages", stage);
      if (changedProject) {
        persistUpdate("projects", changedProject.id, {
          progress: changedProject.progress,
          status: changedProject.status,
        });
      }
      notify("Etapa adicionada ao cronograma.");
    },
    [notify, persistInsert, persistUpdate]
  );

  const updateStage = useCallback(
    (id: string, patch: Partial<ScheduleStage>) => {
      const target = stateRef.current.scheduleStages.find((s) => s.id === id);
      if (!target) return;
      const merged: ScheduleStage = { ...target, ...patch };
      if (patch.progress !== undefined && patch.status === undefined) {
        merged.status =
          merged.progress === 100
            ? "concluida"
            : merged.progress === 0
              ? "nao_iniciada"
              : merged.status === "concluida" || merged.status === "nao_iniciada"
                ? "em_andamento"
                : merged.status;
      }
      const nextStages = stateRef.current.scheduleStages.map((s) => (s.id === id ? merged : s));
      const { projects, changedProject } = recalcProjectProgress(
        stateRef.current.projects,
        nextStages,
        target.projectId
      );
      setState((prev) => ({
        ...prev,
        scheduleStages: nextStages,
        projects,
      }));
      persistUpdate("scheduleStages", id, { ...patch, status: merged.status });
      if (changedProject) {
        persistUpdate("projects", changedProject.id, {
          progress: changedProject.progress,
          status: changedProject.status,
        });
      }
    },
    [persistUpdate]
  );

  const deleteStage = useCallback(
    (id: string) => {
      const target = stateRef.current.scheduleStages.find((s) => s.id === id);
      const nextStages = stateRef.current.scheduleStages.filter((s) => s.id !== id);
      const { projects, changedProject } = target
        ? recalcProjectProgress(stateRef.current.projects, nextStages, target.projectId)
        : { projects: stateRef.current.projects, changedProject: undefined };
      setState((prev) => ({
        ...prev,
        scheduleStages: nextStages,
        projects,
      }));
      persistDelete("scheduleStages", id);
      if (changedProject) {
        persistUpdate("projects", changedProject.id, {
          progress: changedProject.progress,
          status: changedProject.status,
        });
      }
      notify("Etapa removida.", "info");
    },
    [notify, persistDelete, persistUpdate]
  );

  // Financial
  const addTransaction = useCallback(
    (data: Omit<FinancialTransaction, "id">) => {
      const tx: FinancialTransaction = { ...data, id: generateId("fin") };
      setState((prev) => ({ ...prev, transactions: [tx, ...prev.transactions] }));
      persistInsert("transactions", tx);
      notify("Lançamento financeiro registrado.");
    },
    [notify, persistInsert]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<FinancialTransaction>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      persistUpdate("transactions", id, patch);
      notify("Lançamento atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      persistDelete("transactions", id);
      notify("Lançamento excluído.", "info");
    },
    [notify, persistDelete]
  );

  // Work Orders & Notes
  const addWorkOrder = useCallback(
    (data: Omit<WorkOrder, "id" | "number" | "createdAt">) => {
      const prefix =
        data.type === "nota_fiscal"
          ? "NF"
          : data.type === "recibo"
            ? "REC"
            : data.type === "nota_obra"
              ? "NT"
              : "OS";
      const seq = String(stateRef.current.workOrders.length + 1).padStart(4, "0");
      const year = new Date().getFullYear();
      const wo: WorkOrder = {
        ...data,
        id: generateId("wo"),
        number: `${prefix}-${year}-${seq}`,
        createdAt: todayISO(),
      };
      setState((prev) => ({ ...prev, workOrders: [wo, ...prev.workOrders] }));
      persistInsert("workOrders", wo);
      notify(`${wo.number} criada com sucesso.`);
      return wo;
    },
    [notify, persistInsert]
  );

  const updateWorkOrder = useCallback(
    (id: string, patch: Partial<WorkOrder>) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      }));
      persistUpdate("workOrders", id, patch);
      notify("Registro atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteWorkOrder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.filter((w) => w.id !== id),
      }));
      persistDelete("workOrders", id);
      notify("Ordem/nota excluída.", "info");
    },
    [notify, persistDelete]
  );

  // Materials
  const addMaterial = useCallback(
    (data: Omit<MaterialItem, "id" | "lastUpdated">) => {
      const mat: MaterialItem = { ...data, id: generateId("mat"), lastUpdated: todayISO() };
      setState((prev) => ({ ...prev, materials: [mat, ...prev.materials] }));
      persistInsert("materials", mat);
      notify("Material cadastrado no estoque.");
    },
    [notify, persistInsert]
  );

  const updateMaterial = useCallback(
    (id: string, patch: Partial<MaterialItem>) => {
      const fullPatch = { ...patch, lastUpdated: todayISO() };
      setState((prev) => ({
        ...prev,
        materials: prev.materials.map((m) => (m.id === id ? { ...m, ...fullPatch } : m)),
      }));
      persistUpdate("materials", id, fullPatch);
      notify("Material atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteMaterial = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        materials: prev.materials.filter((m) => m.id !== id),
      }));
      persistDelete("materials", id);
      notify("Material removido.", "info");
    },
    [notify, persistDelete]
  );

  const addMaterialMovement = useCallback(
    (data: Omit<MaterialMovement, "id">) => {
      const mov: MaterialMovement = { ...data, id: generateId("mov") };
      const target = stateRef.current.materials.find((m) => m.id === data.materialId);
      let updatedMatPatch: Partial<MaterialItem> | undefined;
      if (target) {
        const delta =
          data.type === "entrada" ? data.qty : data.type === "saida" ? -data.qty : data.qty;
        updatedMatPatch = {
          availableQty:
            data.type === "ajuste" ? data.qty : Math.max(0, target.availableQty + delta),
          unitPrice: data.unitCost && data.unitCost > 0 ? data.unitCost : target.unitPrice,
          lastUpdated: data.date,
        };
      }
      setState((prev) => ({
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === data.materialId && updatedMatPatch ? { ...m, ...updatedMatPatch } : m
        ),
        materialMovements: [mov, ...prev.materialMovements],
      }));
      persistInsert("materialMovements", mov);
      if (target && updatedMatPatch) {
        persistUpdate("materials", target.id, updatedMatPatch);
      }
      notify("Movimentação de estoque registrada.");
    },
    [notify, persistInsert, persistUpdate]
  );

  // Employees & Time logs
  const addEmployee = useCallback(
    (data: Omit<Employee, "id">) => {
      const emp: Employee = { ...data, id: generateId("emp") };
      setState((prev) => ({ ...prev, employees: [emp, ...prev.employees] }));
      persistInsert("employees", emp);
      notify("Funcionário cadastrado.");
    },
    [notify, persistInsert]
  );

  const updateEmployee = useCallback(
    (id: string, patch: Partial<Employee>) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
      persistUpdate("employees", id, patch);
      notify("Dados do funcionário atualizados.");
    },
    [notify, persistUpdate]
  );

  const deleteEmployee = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== id),
      }));
      persistDelete("employees", id);
      notify("Funcionário removido.", "info");
    },
    [notify, persistDelete]
  );

  const addTimeLog = useCallback(
    (data: Omit<TimeLog, "id">) => {
      const log: TimeLog = { ...data, id: generateId("tl") };
      setState((prev) => ({ ...prev, timeLogs: [log, ...prev.timeLogs] }));
      persistInsert("timeLogs", log);
      notify("Horas apontadas com sucesso.");
    },
    [notify, persistInsert]
  );

  // Suppliers, Quotes, POs
  const addSupplier = useCallback(
    (data: Omit<Supplier, "id">) => {
      const sup: Supplier = { ...data, id: generateId("sup") };
      setState((prev) => ({ ...prev, suppliers: [sup, ...prev.suppliers] }));
      persistInsert("suppliers", sup);
      notify("Fornecedor cadastrado.");
    },
    [notify, persistInsert]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<Supplier>) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      persistUpdate("suppliers", id, patch);
      notify("Fornecedor atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      persistDelete("suppliers", id);
      notify("Fornecedor removido.", "info");
    },
    [notify, persistDelete]
  );

  const addQuote = useCallback(
    (data: Omit<PurchaseQuote, "id" | "code" | "createdAt">) => {
      const year = new Date().getFullYear();
      const code = `COT-${year}-${String(stateRef.current.quotes.length + 1).padStart(3, "0")}`;
      const quote: PurchaseQuote = { ...data, id: generateId("cot"), code, createdAt: todayISO() };
      setState((prev) => ({ ...prev, quotes: [quote, ...prev.quotes] }));
      persistInsert("quotes", quote);
      notify(`Cotação ${code} criada.`);
    },
    [notify, persistInsert]
  );

  const updateQuote = useCallback(
    (id: string, patch: Partial<PurchaseQuote>) => {
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      }));
      persistUpdate("quotes", id, patch);
      notify("Cotação atualizada.");
    },
    [notify, persistUpdate]
  );

  const addPurchaseOrder = useCallback(
    (data: Omit<PurchaseOrder, "id" | "code" | "createdAt">) => {
      const year = new Date().getFullYear();
      const code = `PC-${year}-${String(stateRef.current.purchaseOrders.length + 1).padStart(3, "0")}`;
      const po: PurchaseOrder = { ...data, id: generateId("po"), code, createdAt: todayISO() };
      setState((prev) => ({ ...prev, purchaseOrders: [po, ...prev.purchaseOrders] }));
      persistInsert("purchaseOrders", po);
      notify(`Pedido de compra ${code} emitido.`);
    },
    [notify, persistInsert]
  );

  const receivePurchaseOrder = useCallback(
    (id: string, syncStock: boolean, syncFinance: boolean) => {
      const cur = stateRef.current;
      const po = cur.purchaseOrders.find((p) => p.id === id);
      if (!po || po.status === "entregue") return;

      let nextMaterials = cur.materials;
      let nextMovements = cur.materialMovements;
      let newMov: MaterialMovement | undefined;
      let updatedMat: MaterialItem | undefined;

      if (syncStock && po.materialId) {
        const mat = cur.materials.find((m) => m.id === po.materialId);
        if (mat) {
          updatedMat = {
            ...mat,
            availableQty: mat.availableQty + po.qty,
            lastUpdated: todayISO(),
          };
          nextMaterials = cur.materials.map((m) => (m.id === mat.id ? updatedMat! : m));
        }
        newMov = {
          id: generateId("mov"),
          materialId: po.materialId,
          projectId: po.projectId,
          type: "entrada",
          qty: po.qty,
          date: todayISO(),
          responsible: cur.company.ownerName,
          unitCost: po.qty > 0 ? po.totalAmount / po.qty : undefined,
          notes: `Entrega ${po.code}`,
        };
        nextMovements = [newMov, ...cur.materialMovements];
      }

      let nextTransactions = cur.transactions;
      let newTx: FinancialTransaction | undefined;
      if (syncFinance) {
        const supName = cur.suppliers.find((s) => s.id === po.supplierId)?.name;
        newTx = {
          id: generateId("fin"),
          projectId: po.projectId,
          type: "saida",
          category: "materiais",
          description: `Compra ${po.code} — ${po.description}`,
          amount: po.totalAmount,
          dueDate: todayISO(),
          status: "pendente",
          supplierOrClient: supName,
          documentRef: po.code,
        };
        nextTransactions = [newTx, ...cur.transactions];
      }

      const poPatch: Partial<PurchaseOrder> = {
        status: "entregue",
        syncedToStock: syncStock && Boolean(po.materialId),
        syncedToFinance: syncFinance,
      };

      setState((prev) => ({
        ...prev,
        materials: nextMaterials,
        materialMovements: nextMovements,
        transactions: nextTransactions,
        purchaseOrders: prev.purchaseOrders.map((p) => (p.id === id ? { ...p, ...poPatch } : p)),
      }));

      persistUpdate("purchaseOrders", id, poPatch);
      if (updatedMat) {
        persistUpdate("materials", updatedMat.id, {
          availableQty: updatedMat.availableQty,
          lastUpdated: updatedMat.lastUpdated,
        });
      }
      if (newMov) persistInsert("materialMovements", newMov);
      if (newTx) persistInsert("transactions", newTx);

      notify("Pedido marcado como entregue e integrado ao estoque/financeiro.");
    },
    [notify, persistInsert, persistUpdate]
  );

  // Documents
  const addDocument = useCallback(
    (data: Omit<ProjectDocument, "id">) => {
      const doc: ProjectDocument = { ...data, id: generateId("doc") };
      setState((prev) => ({ ...prev, documents: [doc, ...prev.documents] }));
      persistInsert("documents", doc);
      notify("Documento arquivado.");
    },
    [notify, persistInsert]
  );

  const updateDocument = useCallback(
    (id: string, patch: Partial<ProjectDocument>) => {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      persistUpdate("documents", id, patch);
      notify("Documento atualizado.");
    },
    [notify, persistUpdate]
  );

  const deleteDocument = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
      }));
      persistDelete("documents", id);
      notify("Documento excluído.", "info");
    },
    [notify, persistDelete]
  );

  // Occurrences & Announcements
  const addOccurrence = useCallback(
    (data: Omit<Occurrence, "id">) => {
      const occ: Occurrence = { ...data, id: generateId("occ") };
      setState((prev) => ({ ...prev, occurrences: [occ, ...prev.occurrences] }));
      persistInsert("occurrences", occ);
      notify("Ocorrência registrada.");
    },
    [notify, persistInsert]
  );

  const updateOccurrence = useCallback(
    (id: string, patch: Partial<Occurrence>) => {
      setState((prev) => ({
        ...prev,
        occurrences: prev.occurrences.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
      persistUpdate("occurrences", id, patch);
      notify("Ocorrência atualizada.");
    },
    [notify, persistUpdate]
  );

  const addAnnouncement = useCallback(
    (data: Omit<ClientAnnouncement, "id">) => {
      const item: ClientAnnouncement = { ...data, id: generateId("com") };
      setState((prev) => ({ ...prev, announcements: [item, ...prev.announcements] }));
      persistInsert("announcements", item);
      notify("Comunicado publicado no Portal do Cliente.");
    },
    [notify, persistInsert]
  );

  const deleteAnnouncement = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
      }));
      persistDelete("announcements", id);
      notify("Comunicado removido.", "info");
    },
    [notify, persistDelete]
  );

  // Reports
  const addSavedReport = useCallback(
    (data: Omit<SavedReport, "id">) => {
      const rep: SavedReport = { ...data, id: generateId("rep") };
      setState((prev) => ({ ...prev, savedReports: [rep, ...prev.savedReports] }));
      persistInsert("savedReports", rep);
      notify("Relatório salvo no histórico.");
    },
    [notify, persistInsert]
  );

  const updateSavedReport = useCallback(
    (id: string, patch: Partial<SavedReport>) => {
      setState((prev) => ({
        ...prev,
        savedReports: prev.savedReports.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
      persistUpdate("savedReports", id, patch);
      notify("Relatório atualizado.");
    },
    [notify, persistUpdate]
  );

  // WhatsApp & AI
  const addWhatsappMessage = useCallback(
    (data: Omit<WhatsappMessage, "id" | "createdAt">) => {
      const msg: WhatsappMessage = {
        ...data,
        id: generateId("wa"),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, whatsappMessages: [...prev.whatsappMessages, msg] }));
      persistInsert("whatsappMessages", msg);
    },
    [persistInsert]
  );

  const addAiMessage = useCallback(
    (data: Omit<AiChatMessage, "id" | "createdAt">) => {
      const msg: AiChatMessage = {
        ...data,
        id: generateId("ai"),
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({ ...prev, aiHistory: [...prev.aiHistory, msg] }));
      persistInsert("aiHistory", msg);
    },
    [persistInsert]
  );

  const clearAiHistory = useCallback(
    (agent?: string) => {
      const toDelete = agent
        ? stateRef.current.aiHistory.filter((m) => m.agent === agent)
        : stateRef.current.aiHistory;
      setState((prev) => ({
        ...prev,
        aiHistory: agent ? prev.aiHistory.filter((m) => m.agent !== agent) : [],
      }));
      for (const m of toDelete) {
        persistDelete("aiHistory", m.id);
      }
    },
    [persistDelete]
  );

  return (
    <StoreContext.Provider
      value={{
        state,
        currentUser,
        supabaseStatus,
        refreshHealth,
        refreshWorkspace,
        activeModule,
        setActiveModule,
        selectedProjectId,
        setSelectedProjectId,
        openProjectWorkspace,
        toasts,
        notify,
        dismissToast,
        registerAccount,
        loginAccount,
        logout,
        setActiveRole,
        updateCompany,
        resetAllData,
        importStateJson,
        addProject,
        updateProject,
        deleteProject,
        addDiaryEntry,
        updateDiaryEntry,
        deleteDiaryEntry,
        addStage,
        updateStage,
        deleteStage,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addWorkOrder,
        updateWorkOrder,
        deleteWorkOrder,
        addMaterial,
        updateMaterial,
        deleteMaterial,
        addMaterialMovement,
        addEmployee,
        updateEmployee,
        deleteEmployee,
        addTimeLog,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addQuote,
        updateQuote,
        addPurchaseOrder,
        receivePurchaseOrder,
        addDocument,
        updateDocument,
        deleteDocument,
        addOccurrence,
        updateOccurrence,
        addAnnouncement,
        deleteAnnouncement,
        addSavedReport,
        updateSavedReport,
        addWhatsappMessage,
        addAiMessage,
        clearAiHistory,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
