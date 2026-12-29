import type { AppState } from "../types";

export const STANDARD_STAGES = [
  "Terraplanagem",
  "Fundação",
  "Estrutura",
  "Alvenaria",
  "Instalações",
  "Cobertura",
  "Revestimento",
  "Acabamento",
  "Entrega",
];

/** Clean zero-data starting state — no demo records preloaded */
export const INITIAL_STATE: AppState = {
  accounts: [],
  currentUserEmail: null,
  company: {
    name: "",
    cnpj: "",
    city: "",
    plan: "professional",
    ownerName: "",
    ownerEmail: "",
    whatsappNumber: "",
    autoNotifyLowStock: true,
    autoNotifyOverdue: true,
  },
  activeRole: "admin",
  projects: [],
  diaryEntries: [],
  scheduleStages: [],
  transactions: [],
  workOrders: [],
  materials: [],
  materialMovements: [],
  employees: [],
  timeLogs: [],
  suppliers: [],
  quotes: [],
  purchaseOrders: [],
  documents: [],
  occurrences: [],
  announcements: [],
  savedReports: [],
  whatsappMessages: [],
  aiHistory: [],
};
