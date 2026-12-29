import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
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

const STORAGE_KEY = "buildflow_ai_state_v2";

export interface ToastMessage {
  id: string;
  text: string;
  tone: "info" | "success" | "warning" | "error";
}

async function hashPassword(password: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(`buildflow:${password}`);
    const digest = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return btoa(unescape(encodeURIComponent(`bf:${password}`)));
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
  activeModule: ModuleId;
  setActiveModule: (m: ModuleId) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  openProjectWorkspace: (id: string) => void;
  toasts: ToastMessage[];
  notify: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;

  // Auth
  registerAccount: (input: RegisterInput) => Promise<{ ok: boolean; error?: string }>;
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

function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    return {
      ...INITIAL_STATE,
      ...parsed,
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      currentUserEmail: parsed.currentUserEmail || null,
      company: { ...INITIAL_STATE.company, ...(parsed.company || {}) },
    };
  } catch {
    return INITIAL_STATE;
  }
}

function recalcProjectProgress(
  projects: Project[],
  stages: ScheduleStage[],
  projectId: string
): Project[] {
  const projectStages = stages.filter((s) => s.projectId === projectId);
  if (projectStages.length === 0) return projects;
  const avg = Math.round(
    projectStages.reduce((acc, s) => acc + s.progress, 0) / projectStages.length
  );
  return projects.map((p) => {
    if (p.id !== projectId) return p;
    const hasLate = projectStages.some((s) => s.status === "atrasada");
    const status =
      avg === 100
        ? "concluida"
        : hasLate
          ? "atrasada"
          : p.status === "concluida"
            ? "andamento"
            : p.status;
    return { ...p, progress: avg, status };
  });
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeModule, setActiveModule] = useState<ModuleId>("dashboard");
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota overflow for large attachments
    }
  }, [state]);

  const currentUser =
    state.accounts.find((a) => a.email === state.currentUserEmail) || null;

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (text: string, tone: ToastMessage["tone"] = "success") => {
      const id = generateId("toast");
      setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
      window.setTimeout(() => dismissToast(id), 3600);
    },
    [dismissToast]
  );

  const openProjectWorkspace = useCallback((id: string) => {
    setSelectedProjectId(id);
    setActiveModule("obras");
  }, []);

  // Auth Actions
  const registerAccount = useCallback(
    async (input: RegisterInput): Promise<{ ok: boolean; error?: string }> => {
      const email = input.email.trim().toLowerCase();
      if (!input.name.trim() || !email || !input.password || !input.companyName.trim()) {
        return { ok: false, error: "Preencha nome, e-mail, senha e nome da construtora." };
      }
      if (input.password.length < 6) {
        return { ok: false, error: "A senha precisa ter pelo menos 6 caracteres." };
      }
      if (state.accounts.some((a) => a.email === email)) {
        return { ok: false, error: "Este e-mail já está cadastrado. Use a aba Entrar." };
      }
      const passwordHash = await hashPassword(input.password);
      const account: UserAccount = {
        id: generateId("usr"),
        name: input.name.trim(),
        email,
        passwordHash,
        companyName: input.companyName.trim(),
        role: "admin",
        createdAt: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        accounts: [...prev.accounts, account],
        currentUserEmail: account.email,
        activeRole: "admin",
        company: {
          ...prev.company,
          name: input.companyName.trim(),
          cnpj: (input.cnpj || "").trim(),
          city: (input.city || "").trim(),
          ownerName: input.name.trim(),
          ownerEmail: email,
          whatsappNumber: (input.whatsappNumber || "").trim(),
          plan: input.plan,
        },
      }));
      setActiveModule("dashboard");
      notify(`Conta criada! Bem-vindo à BuildFlow AI, ${account.name}.`);
      return { ok: true };
    },
    [notify, state.accounts]
  );

  const loginAccount = useCallback(
    async (emailInput: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      const email = emailInput.trim().toLowerCase();
      const account = state.accounts.find((a) => a.email === email);
      if (!account) {
        return { ok: false, error: "Conta não encontrada. Faça seu cadastro na aba Criar conta." };
      }
      const hash = await hashPassword(password);
      if (account.passwordHash !== hash) {
        return { ok: false, error: "Senha incorreta." };
      }
      setState((prev) => ({
        ...prev,
        currentUserEmail: account.email,
        activeRole: account.role,
      }));
      setActiveModule("dashboard");
      notify(`Bem-vindo de volta, ${account.name}.`);
      return { ok: true };
    },
    [notify, state.accounts]
  );

  const logout = useCallback(() => {
    setState((prev) => ({ ...prev, currentUserEmail: null }));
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
      notify(`Perfil alternado para ${role.toUpperCase()}.`, "info");
    },
    [activeModule, notify]
  );

  const updateCompany = useCallback(
    (patch: Partial<CompanySettings>) => {
      setState((prev) => ({ ...prev, company: { ...prev.company, ...patch } }));
      notify("Configurações da construtora salvas.");
    },
    [notify]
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
    notify("Todos os registros operacionais foram zerados.", "info");
  }, [notify]);

  const importStateJson = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (!Array.isArray(parsed.projects)) throw new Error("Formato inválido");
        setState((prev) => ({
          ...INITIAL_STATE,
          ...parsed,
          accounts: parsed.accounts?.length ? parsed.accounts : prev.accounts,
          currentUserEmail: prev.currentUserEmail,
        }));
        notify("Backup importado com sucesso.");
        return true;
      } catch {
        notify("Arquivo de backup inválido.", "error");
        return false;
      }
    },
    [notify]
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
      notify(`Obra "${project.name}" cadastrada com as 9 etapas padrão.`);
      return project;
    },
    [notify]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<Project>) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      notify("Obra atualizada.");
    },
    [notify]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
      }));
      if (selectedProjectId === id) setSelectedProjectId(null);
      notify("Obra removida.", "info");
    },
    [notify, selectedProjectId]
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
      notify("Registro adicionado ao diário de obra.");
      return entry;
    },
    [notify]
  );

  const updateDiaryEntry = useCallback(
    (id: string, patch: Partial<DiaryEntry>) => {
      setState((prev) => ({
        ...prev,
        diaryEntries: prev.diaryEntries.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      notify("Diário atualizado.");
    },
    [notify]
  );

  const deleteDiaryEntry = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        diaryEntries: prev.diaryEntries.filter((d) => d.id !== id),
      }));
      notify("Registro excluído.", "info");
    },
    [notify]
  );

  // Schedule
  const addStage = useCallback(
    (data: Omit<ScheduleStage, "id">) => {
      const stage: ScheduleStage = { ...data, id: generateId("etapa") };
      setState((prev) => {
        const nextStages = [...prev.scheduleStages, stage];
        return {
          ...prev,
          scheduleStages: nextStages,
          projects: recalcProjectProgress(prev.projects, nextStages, stage.projectId),
        };
      });
      notify("Etapa adicionada ao cronograma.");
    },
    [notify]
  );

  const updateStage = useCallback((id: string, patch: Partial<ScheduleStage>) => {
    setState((prev) => {
      const target = prev.scheduleStages.find((s) => s.id === id);
      const nextStages = prev.scheduleStages.map((s) => {
        if (s.id !== id) return s;
        const merged = { ...s, ...patch };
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
        return merged;
      });
      return {
        ...prev,
        scheduleStages: nextStages,
        projects: target
          ? recalcProjectProgress(prev.projects, nextStages, target.projectId)
          : prev.projects,
      };
    });
  }, []);

  const deleteStage = useCallback(
    (id: string) => {
      setState((prev) => {
        const target = prev.scheduleStages.find((s) => s.id === id);
        const nextStages = prev.scheduleStages.filter((s) => s.id !== id);
        return {
          ...prev,
          scheduleStages: nextStages,
          projects: target
            ? recalcProjectProgress(prev.projects, nextStages, target.projectId)
            : prev.projects,
        };
      });
      notify("Etapa removida.", "info");
    },
    [notify]
  );

  // Financial
  const addTransaction = useCallback(
    (data: Omit<FinancialTransaction, "id">) => {
      setState((prev) => ({
        ...prev,
        transactions: [{ ...data, id: generateId("fin") }, ...prev.transactions],
      }));
      notify("Lançamento financeiro registrado.");
    },
    [notify]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<FinancialTransaction>) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      notify("Lançamento atualizado.");
    },
    [notify]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        transactions: prev.transactions.filter((t) => t.id !== id),
      }));
      notify("Lançamento excluído.", "info");
    },
    [notify]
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
      const seq = String(state.workOrders.length + 1).padStart(4, "0");
      const year = new Date().getFullYear();
      const wo: WorkOrder = {
        ...data,
        id: generateId("wo"),
        number: `${prefix}-${year}-${seq}`,
        createdAt: todayISO(),
      };
      setState((prev) => ({ ...prev, workOrders: [wo, ...prev.workOrders] }));
      notify(`${wo.number} criada com sucesso.`);
      return wo;
    },
    [notify, state.workOrders.length]
  );

  const updateWorkOrder = useCallback(
    (id: string, patch: Partial<WorkOrder>) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      }));
      notify("Registro atualizado.");
    },
    [notify]
  );

  const deleteWorkOrder = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        workOrders: prev.workOrders.filter((w) => w.id !== id),
      }));
      notify("Ordem/nota excluída.", "info");
    },
    [notify]
  );

  // Materials
  const addMaterial = useCallback(
    (data: Omit<MaterialItem, "id" | "lastUpdated">) => {
      setState((prev) => ({
        ...prev,
        materials: [
          { ...data, id: generateId("mat"), lastUpdated: todayISO() },
          ...prev.materials,
        ],
      }));
      notify("Material cadastrado no estoque.");
    },
    [notify]
  );

  const updateMaterial = useCallback(
    (id: string, patch: Partial<MaterialItem>) => {
      setState((prev) => ({
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === id ? { ...m, ...patch, lastUpdated: todayISO() } : m
        ),
      }));
      notify("Material atualizado.");
    },
    [notify]
  );

  const deleteMaterial = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        materials: prev.materials.filter((m) => m.id !== id),
      }));
      notify("Material removido.", "info");
    },
    [notify]
  );

  const addMaterialMovement = useCallback(
    (data: Omit<MaterialMovement, "id">) => {
      setState((prev) => {
        const materials = prev.materials.map((m) => {
          if (m.id !== data.materialId) return m;
          const delta =
            data.type === "entrada" ? data.qty : data.type === "saida" ? -data.qty : data.qty;
          return {
            ...m,
            availableQty: data.type === "ajuste" ? data.qty : Math.max(0, m.availableQty + delta),
            unitPrice: data.unitCost && data.unitCost > 0 ? data.unitCost : m.unitPrice,
            lastUpdated: data.date,
          };
        });
        return {
          ...prev,
          materials,
          materialMovements: [{ ...data, id: generateId("mov") }, ...prev.materialMovements],
        };
      });
      notify("Movimentação de estoque registrada.");
    },
    [notify]
  );

  // Employees & Time logs
  const addEmployee = useCallback(
    (data: Omit<Employee, "id">) => {
      setState((prev) => ({
        ...prev,
        employees: [{ ...data, id: generateId("emp") }, ...prev.employees],
      }));
      notify("Funcionário cadastrado.");
    },
    [notify]
  );

  const updateEmployee = useCallback(
    (id: string, patch: Partial<Employee>) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.map((e) => (e.id === id ? { ...e, ...patch } : e)),
      }));
      notify("Dados do funcionário atualizados.");
    },
    [notify]
  );

  const deleteEmployee = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        employees: prev.employees.filter((e) => e.id !== id),
      }));
      notify("Funcionário removido.", "info");
    },
    [notify]
  );

  const addTimeLog = useCallback(
    (data: Omit<TimeLog, "id">) => {
      setState((prev) => ({
        ...prev,
        timeLogs: [{ ...data, id: generateId("tl") }, ...prev.timeLogs],
      }));
      notify("Horas apontadas com sucesso.");
    },
    [notify]
  );

  // Suppliers, Quotes, POs
  const addSupplier = useCallback(
    (data: Omit<Supplier, "id">) => {
      setState((prev) => ({
        ...prev,
        suppliers: [{ ...data, id: generateId("sup") }, ...prev.suppliers],
      }));
      notify("Fornecedor cadastrado.");
    },
    [notify]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<Supplier>) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      notify("Fornecedor atualizado.");
    },
    [notify]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      notify("Fornecedor removido.", "info");
    },
    [notify]
  );

  const addQuote = useCallback(
    (data: Omit<PurchaseQuote, "id" | "code" | "createdAt">) => {
      const year = new Date().getFullYear();
      const code = `COT-${year}-${String(state.quotes.length + 1).padStart(3, "0")}`;
      setState((prev) => ({
        ...prev,
        quotes: [
          { ...data, id: generateId("cot"), code, createdAt: todayISO() },
          ...prev.quotes,
        ],
      }));
      notify(`Cotação ${code} criada.`);
    },
    [notify, state.quotes.length]
  );

  const updateQuote = useCallback(
    (id: string, patch: Partial<PurchaseQuote>) => {
      setState((prev) => ({
        ...prev,
        quotes: prev.quotes.map((q) => (q.id === id ? { ...q, ...patch } : q)),
      }));
      notify("Cotação atualizada.");
    },
    [notify]
  );

  const addPurchaseOrder = useCallback(
    (data: Omit<PurchaseOrder, "id" | "code" | "createdAt">) => {
      const year = new Date().getFullYear();
      const code = `PC-${year}-${String(state.purchaseOrders.length + 1).padStart(3, "0")}`;
      setState((prev) => ({
        ...prev,
        purchaseOrders: [
          { ...data, id: generateId("po"), code, createdAt: todayISO() },
          ...prev.purchaseOrders,
        ],
      }));
      notify(`Pedido de compra ${code} emitido.`);
    },
    [notify, state.purchaseOrders.length]
  );

  const receivePurchaseOrder = useCallback(
    (id: string, syncStock: boolean, syncFinance: boolean) => {
      setState((prev) => {
        const po = prev.purchaseOrders.find((p) => p.id === id);
        if (!po || po.status === "entregue") return prev;

        let nextMaterials = prev.materials;
        let nextMovements = prev.materialMovements;
        if (syncStock && po.materialId) {
          nextMaterials = prev.materials.map((m) =>
            m.id === po.materialId
              ? { ...m, availableQty: m.availableQty + po.qty, lastUpdated: todayISO() }
              : m
          );
          nextMovements = [
            {
              id: generateId("mov"),
              materialId: po.materialId,
              projectId: po.projectId,
              type: "entrada",
              qty: po.qty,
              date: todayISO(),
              responsible: prev.company.ownerName,
              unitCost: po.qty > 0 ? po.totalAmount / po.qty : undefined,
              notes: `Entrega ${po.code}`,
            },
            ...prev.materialMovements,
          ];
        }

        let nextTransactions = prev.transactions;
        if (syncFinance) {
          const supName = prev.suppliers.find((s) => s.id === po.supplierId)?.name;
          nextTransactions = [
            {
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
            },
            ...prev.transactions,
          ];
        }

        return {
          ...prev,
          materials: nextMaterials,
          materialMovements: nextMovements,
          transactions: nextTransactions,
          purchaseOrders: prev.purchaseOrders.map((p) =>
            p.id === id
              ? {
                  ...p,
                  status: "entregue",
                  syncedToStock: syncStock && Boolean(po.materialId),
                  syncedToFinance: syncFinance,
                }
              : p
          ),
        };
      });
      notify("Pedido marcado como entregue e integrado ao estoque/financeiro.");
    },
    [notify]
  );

  // Documents
  const addDocument = useCallback(
    (data: Omit<ProjectDocument, "id">) => {
      setState((prev) => ({
        ...prev,
        documents: [{ ...data, id: generateId("doc") }, ...prev.documents],
      }));
      notify("Documento arquivado.");
    },
    [notify]
  );

  const updateDocument = useCallback(
    (id: string, patch: Partial<ProjectDocument>) => {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.map((d) => (d.id === id ? { ...d, ...patch } : d)),
      }));
      notify("Documento atualizado.");
    },
    [notify]
  );

  const deleteDocument = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        documents: prev.documents.filter((d) => d.id !== id),
      }));
      notify("Documento excluído.", "info");
    },
    [notify]
  );

  // Occurrences & Announcements
  const addOccurrence = useCallback(
    (data: Omit<Occurrence, "id">) => {
      setState((prev) => ({
        ...prev,
        occurrences: [{ ...data, id: generateId("occ") }, ...prev.occurrences],
      }));
      notify("Ocorrência registrada.");
    },
    [notify]
  );

  const updateOccurrence = useCallback(
    (id: string, patch: Partial<Occurrence>) => {
      setState((prev) => ({
        ...prev,
        occurrences: prev.occurrences.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
      notify("Ocorrência atualizada.");
    },
    [notify]
  );

  const addAnnouncement = useCallback(
    (data: Omit<ClientAnnouncement, "id">) => {
      setState((prev) => ({
        ...prev,
        announcements: [{ ...data, id: generateId("com") }, ...prev.announcements],
      }));
      notify("Comunicado publicado no Portal do Cliente.");
    },
    [notify]
  );

  const deleteAnnouncement = useCallback(
    (id: string) => {
      setState((prev) => ({
        ...prev,
        announcements: prev.announcements.filter((a) => a.id !== id),
      }));
      notify("Comunicado removido.", "info");
    },
    [notify]
  );

  // Reports
  const addSavedReport = useCallback(
    (data: Omit<SavedReport, "id">) => {
      setState((prev) => ({
        ...prev,
        savedReports: [{ ...data, id: generateId("rep") }, ...prev.savedReports],
      }));
      notify("Relatório salvo no histórico.");
    },
    [notify]
  );

  const updateSavedReport = useCallback(
    (id: string, patch: Partial<SavedReport>) => {
      setState((prev) => ({
        ...prev,
        savedReports: prev.savedReports.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
      notify("Relatório atualizado.");
    },
    [notify]
  );

  // WhatsApp & AI
  const addWhatsappMessage = useCallback((data: Omit<WhatsappMessage, "id" | "createdAt">) => {
    setState((prev) => ({
      ...prev,
      whatsappMessages: [
        ...prev.whatsappMessages,
        { ...data, id: generateId("wa"), createdAt: new Date().toISOString() },
      ],
    }));
  }, []);

  const addAiMessage = useCallback((data: Omit<AiChatMessage, "id" | "createdAt">) => {
    setState((prev) => ({
      ...prev,
      aiHistory: [
        ...prev.aiHistory,
        { ...data, id: generateId("ai"), createdAt: new Date().toISOString() },
      ],
    }));
  }, []);

  const clearAiHistory = useCallback((agent?: string) => {
    setState((prev) => ({
      ...prev,
      aiHistory: agent ? prev.aiHistory.filter((m) => m.agent !== agent) : [],
    }));
  }, []);

  return (
    <StoreContext.Provider
      value={{
        state,
        currentUser,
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
