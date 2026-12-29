export type UserRole =
  | "admin"
  | "engenheiro"
  | "mestre"
  | "financeiro"
  | "almoxarife"
  | "cliente";

export type ModuleId =
  | "dashboard"
  | "obras"
  | "diario"
  | "cronograma"
  | "financeiro"
  | "notas_os"
  | "materiais"
  | "equipes"
  | "fornecedores"
  | "documentos"
  | "ia"
  | "relatorios"
  | "portal"
  | "whatsapp"
  | "manual"
  | "configuracoes";

export type ProjectStatus =
  | "planejamento"
  | "andamento"
  | "atrasada"
  | "pausada"
  | "concluida";

export interface Project {
  id: string;
  code: string;
  name: string;
  address: string;
  city: string;
  clientName: string;
  clientEmail: string;
  engineerName: string;
  startDate: string;
  expectedEndDate: string;
  initialBudget: number;
  contractValue: number;
  status: ProjectStatus;
  progress: number; // 0-100 (auto-synced from schedule if stages exist)
  imageUrl?: string;
  description: string;
  clientPortalEnabled: boolean;
  clientVisibleSections: {
    progresso: boolean;
    fotos: boolean;
    cronograma: boolean;
    relatorios: boolean;
    documentos: boolean;
    os: boolean;
    comunicados: boolean;
  };
}

export interface DiaryMedia {
  id: string;
  type: "foto" | "video" | "anexo" | "audio";
  name: string;
  url: string;
  createdAt: string;
  visibleToClient?: boolean;
}

export interface DiaryEntry {
  id: string;
  projectId: string;
  date: string;
  responsible: string;
  rawText: string;
  title: string;
  weather: string;
  activities: string[];
  teamCount: number;
  teamDetails: string;
  materialsReceived: string[];
  occurrences: string[];
  observations: string;
  nextDaySuggestion?: string;
  media: DiaryMedia[];
  status: "rascunho" | "revisao" | "aprovado";
  aiStructured: boolean;
  approvedBy?: string;
  approvedAt?: string;
  visibleToClient: boolean;
  createdAt: string;
}

export interface ScheduleStage {
  id: string;
  projectId: string;
  order: number;
  name: string;
  responsible: string;
  plannedStart: string;
  plannedEnd: string;
  actualStart?: string;
  actualEnd?: string;
  progress: number; // 0-100
  dependencyId?: string;
  status: "nao_iniciada" | "em_andamento" | "concluida" | "atrasada";
  notes?: string;
}

export type TransactionType = "entrada" | "saida";
export type TransactionCategory =
  | "pagamento_cliente"
  | "parcela_contrato"
  | "receita_adicional"
  | "materiais"
  | "mao_de_obra"
  | "equipamentos"
  | "transporte"
  | "terceirizados"
  | "despesas_operacionais";

export interface FinancialTransaction {
  id: string;
  projectId: string; // "" for corporate general
  type: TransactionType;
  category: TransactionCategory;
  description: string;
  amount: number;
  dueDate: string;
  paidDate?: string;
  status: "pago" | "pendente" | "atrasado";
  supplierOrClient?: string;
  documentRef?: string;
  notes?: string;
}

export interface WorkOrderChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface WorkOrderItem {
  id: string;
  description: string;
  qty: number;
  unit: string;
  unitPrice: number;
}

export type WorkOrderStatus =
  | "aberta"
  | "em_execucao"
  | "aguardando_material"
  | "concluida"
  | "cancelada";

export interface WorkOrder {
  id: string;
  number: string; // e.g. OS-2026-0041
  projectId: string;
  title: string;
  type: "os" | "nota_fiscal" | "recibo" | "nota_obra";
  priority: "baixa" | "media" | "alta" | "urgente";
  status: WorkOrderStatus;
  responsible: string;
  requester: string;
  createdAt: string;
  dueDate: string;
  completedAt?: string;
  description: string;
  documentNumber?: string; // NF-e / recibo
  supplierOrClient?: string;
  items: WorkOrderItem[];
  checklist: WorkOrderChecklistItem[];
  notes: string;
  visibleToClient: boolean;
}

export interface MaterialItem {
  id: string;
  code: string;
  name: string;
  category: string;
  unit: string;
  availableQty: number;
  minQty: number;
  unitPrice: number;
  supplierId?: string;
  location: string;
  lastUpdated: string;
}

export interface MaterialMovement {
  id: string;
  materialId: string;
  projectId: string; // "" for central warehouse
  type: "entrada" | "saida" | "ajuste";
  qty: number;
  date: string;
  responsible: string;
  unitCost?: number;
  notes?: string;
}

export interface Employee {
  id: string;
  name: string;
  roleTitle: string;
  systemRole: UserRole;
  team: string;
  phone: string;
  email: string;
  document: string; // CPF / CREA / ASO
  hourlyRate: number;
  allocatedProjectIds: string[];
  status: "ativo" | "afastado" | "ferias";
  avatarUrl?: string;
  certifications: string[];
}

export interface TimeLog {
  id: string;
  employeeId: string;
  projectId: string;
  date: string;
  hours: number;
  activity: string;
}

export interface Supplier {
  id: string;
  name: string;
  cnpj: string;
  category: string;
  contactName: string;
  phone: string;
  email: string;
  city: string;
  rating: number;
  products: string[];
  paymentTerms: string;
}

export interface QuoteOffer {
  id: string;
  supplierId: string;
  unitPrice: number;
  deliveryDays: number;
  paymentTerms: string;
  selected: boolean;
}

export interface PurchaseQuote {
  id: string;
  code: string;
  projectId: string;
  materialName: string;
  qty: number;
  unit: string;
  status: "cotando" | "aprovada" | "pedido_emitido" | "entregue";
  createdAt: string;
  offers: QuoteOffer[];
  notes?: string;
}

export interface PurchaseOrder {
  id: string;
  code: string;
  projectId: string;
  supplierId: string;
  materialId?: string;
  description: string;
  qty: number;
  unit: string;
  totalAmount: number;
  expectedDelivery: string;
  status: "emitido" | "em_transito" | "entregue" | "cancelado";
  createdAt: string;
  syncedToStock?: boolean;
  syncedToFinance?: boolean;
}

export type DocumentCategory =
  | "contrato"
  | "orcamento"
  | "nota_fiscal"
  | "comprovante"
  | "projeto"
  | "planta"
  | "relatorio"
  | "aditivo"
  | "cliente";

export interface ProjectDocument {
  id: string;
  projectId: string;
  category: DocumentCategory;
  name: string;
  fileType: string;
  sizeLabel: string;
  uploadedBy: string;
  uploadedAt: string;
  version: string;
  visibleToClient: boolean;
  dataUrl?: string;
  notes?: string;
}

export interface Occurrence {
  id: string;
  projectId: string;
  title: string;
  severity: "baixa" | "media" | "alta" | "critica";
  status: "aberta" | "em_tratativa" | "resolvida";
  date: string;
  responsible: string;
  description: string;
  resolution?: string;
}

export interface ClientAnnouncement {
  id: string;
  projectId: string;
  title: string;
  message: string;
  author: string;
  date: string;
}

export interface SavedReport {
  id: string;
  type:
    | "diario"
    | "financeiro"
    | "cronograma"
    | "materiais"
    | "equipe"
    | "fotografico"
    | "gerencial"
    | "executivo";
  title: string;
  projectId: string;
  periodLabel: string;
  createdAt: string;
  summary: string;
  visibleToClient: boolean;
}

export interface WhatsappMessage {
  id: string;
  sender: string;
  phone: string;
  direction: "recebida" | "enviada";
  content: string;
  intent?: "diario" | "os" | "ocorrencia" | "consulta" | "estoque";
  projectId?: string;
  createdAt: string;
  processed?: boolean;
}

export interface AiChatMessage {
  id: string;
  agent: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  companyName: string;
  role: UserRole;
  createdAt: string;
}

export interface CompanySettings {
  name: string;
  cnpj: string;
  city: string;
  plan: "starter" | "professional" | "enterprise";
  ownerName: string;
  ownerEmail: string;
  whatsappNumber: string;
  autoNotifyLowStock: boolean;
  autoNotifyOverdue: boolean;
}

export interface AppState {
  accounts: UserAccount[];
  currentUserEmail: string | null;
  company: CompanySettings;
  activeRole: UserRole;
  projects: Project[];
  diaryEntries: DiaryEntry[];
  scheduleStages: ScheduleStage[];
  transactions: FinancialTransaction[];
  workOrders: WorkOrder[];
  materials: MaterialItem[];
  materialMovements: MaterialMovement[];
  employees: Employee[];
  timeLogs: TimeLog[];
  suppliers: Supplier[];
  quotes: PurchaseQuote[];
  purchaseOrders: PurchaseOrder[];
  documents: ProjectDocument[];
  occurrences: Occurrence[];
  announcements: ClientAnnouncement[];
  savedReports: SavedReport[];
  whatsappMessages: WhatsappMessage[];
  aiHistory: AiChatMessage[];
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrador",
  engenheiro: "Engenheiro",
  mestre: "Mestre de Obras",
  financeiro: "Financeiro",
  almoxarife: "Almoxarife",
  cliente: "Cliente",
};

export const ROLE_PERMISSIONS: Record<UserRole, ModuleId[]> = {
  admin: [
    "dashboard",
    "obras",
    "diario",
    "cronograma",
    "financeiro",
    "notas_os",
    "materiais",
    "equipes",
    "fornecedores",
    "documentos",
    "ia",
    "relatorios",
    "portal",
    "whatsapp",
    "manual",
    "configuracoes",
  ],
  engenheiro: [
    "dashboard",
    "obras",
    "diario",
    "cronograma",
    "notas_os",
    "materiais",
    "equipes",
    "documentos",
    "ia",
    "relatorios",
    "portal",
    "whatsapp",
    "manual",
  ],
  mestre: [
    "dashboard",
    "obras",
    "diario",
    "cronograma",
    "notas_os",
    "materiais",
    "equipes",
    "whatsapp",
    "manual",
  ],
  financeiro: [
    "dashboard",
    "obras",
    "financeiro",
    "notas_os",
    "fornecedores",
    "documentos",
    "ia",
    "relatorios",
    "manual",
  ],
  almoxarife: [
    "dashboard",
    "obras",
    "materiais",
    "fornecedores",
    "notas_os",
    "documentos",
    "manual",
  ],
  cliente: ["portal", "manual"],
};
