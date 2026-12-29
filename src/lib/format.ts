import type { AppState, ProjectStatus, WorkOrderStatus } from "../types";

export function formatBRL(value: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatBRLCompact(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1_000_000) {
    return `${sign}R$ ${(abs / 1_000_000).toFixed(2).replace(".", ",")}M`;
  }
  if (abs >= 1_000) {
    return `${sign}R$ ${(abs / 1_000).toFixed(1).replace(".", ",")}k`;
  }
  return formatBRL(value);
}

export function formatDateBR(dateStr?: string): string {
  if (!dateStr) return "—";
  const clean = dateStr.split("T")[0];
  const parts = clean.split("-");
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function todayISO(): string {
  return new Date().toISOString().split("T")[0];
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; color: string; dot: string }
> = {
  planejamento: { label: "Planejamento", color: "text-slate-600", dot: "bg-slate-400" },
  andamento: { label: "Em andamento", color: "text-[#1E40AF]", dot: "bg-[#1E40AF]" },
  atrasada: { label: "Atrasada", color: "text-[#B91C1C]", dot: "bg-[#B91C1C]" },
  pausada: { label: "Pausada", color: "text-[#B45309]", dot: "bg-[#B45309]" },
  concluida: { label: "Concluída", color: "text-[#15803D]", dot: "bg-[#15803D]" },
};

export const OS_STATUS_META: Record<
  WorkOrderStatus,
  { label: string; color: string }
> = {
  aberta: { label: "Aberta", color: "text-[#1E40AF]" },
  em_execucao: { label: "Em execução", color: "text-[#B45309]" },
  aguardando_material: { label: "Aguardando material", color: "text-[#B91C1C]" },
  concluida: { label: "Concluída", color: "text-[#15803D]" },
  cancelada: { label: "Cancelada", color: "text-slate-500" },
};

export const TRANSACTION_CATEGORY_LABELS: Record<string, string> = {
  pagamento_cliente: "Pagamento de cliente",
  parcela_contrato: "Parcela de contrato",
  receita_adicional: "Receita adicional",
  materiais: "Materiais",
  mao_de_obra: "Mão de obra",
  equipamentos: "Equipamentos",
  transporte: "Transporte",
  terceirizados: "Terceirizados",
  despesas_operacionais: "Despesas operacionais",
};

export const DOCUMENT_CATEGORY_LABELS: Record<string, string> = {
  contrato: "Contratos",
  orcamento: "Orçamentos",
  nota_fiscal: "Notas fiscais",
  comprovante: "Comprovantes",
  projeto: "Projetos",
  planta: "Plantas",
  relatorio: "Relatórios",
  aditivo: "Aditivos",
  cliente: "Documentos de clientes",
};

export const WORK_ORDER_TYPE_LABELS: Record<string, string> = {
  os: "Ordem de Serviço",
  nota_fiscal: "Nota Fiscal",
  recibo: "Recibo",
  nota_obra: "Nota de Obra",
};

export function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (cell: string | number) => {
    const s = String(cell ?? "").replace(/"/g, '""');
    return `"${s}"`;
  };
  const csv = [headers.map(escapeCell).join(";"), ...rows.map((r) => r.map(escapeCell).join(";"))].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/** Build a compact, accurate JSON snapshot of real system data for the Gemini AI agents */
export function buildAiContext(state: AppState, projectId?: string) {
  const projects = projectId
    ? state.projects.filter((p) => p.id === projectId)
    : state.projects;

  const pIds = new Set(projects.map((p) => p.id));

  const tx = state.transactions.filter((t) =>
    projectId ? t.projectId === projectId : true
  );
  const totalEntradas = tx
    .filter((t) => t.type === "entrada" && t.status === "pago")
    .reduce((s, t) => s + t.amount, 0);
  const totalSaidas = tx
    .filter((t) => t.type === "saida" && t.status === "pago")
    .reduce((s, t) => s + t.amount, 0);
  const aReceber = tx
    .filter((t) => t.type === "entrada" && t.status !== "pago")
    .reduce((s, t) => s + t.amount, 0);
  const aPagar = tx
    .filter((t) => t.type === "saida" && t.status !== "pago")
    .reduce((s, t) => s + t.amount, 0);

  return {
    construtora: state.company.name,
    obras: projects.map((p) => ({
      id: p.id,
      codigo: p.code,
      nome: p.name,
      status: p.status,
      progressoPercentual: p.progress,
      orcamentoInicial: p.initialBudget,
      valorContratado: p.contractValue,
      previsaoConclusao: p.expectedEndDate,
      engenheiro: p.engineerName,
      cliente: p.clientName,
    })),
    resumoFinanceiro: {
      recebidoPago: totalEntradas,
      despesasPagas: totalSaidas,
      resultadoRealizado: totalEntradas - totalSaidas,
      contasAReceber: aReceber,
      contasAPagar: aPagar,
      lancamentosAtrasados: tx
        .filter((t) => t.status === "atrasado")
        .map((t) => ({ descricao: t.description, valor: t.amount, vencimento: t.dueDate })),
    },
    ultimosDiarios: state.diaryEntries
      .filter((d) => pIds.has(d.projectId))
      .slice(0, 6)
      .map((d) => ({
        obra: state.projects.find((p) => p.id === d.projectId)?.name,
        data: d.date,
        titulo: d.title,
        status: d.status,
        equipe: d.teamCount,
        atividades: d.activities,
        ocorrencias: d.occurrences,
      })),
    etapasAtrasadasOuEmAndamento: state.scheduleStages
      .filter((s) => pIds.has(s.projectId) && s.status !== "concluida" && s.status !== "nao_iniciada")
      .map((s) => ({
        obra: state.projects.find((p) => p.id === s.projectId)?.name,
        etapa: s.name,
        status: s.status,
        progresso: s.progress,
        prazo: s.plannedEnd,
        responsavel: s.responsible,
      })),
    ordensServicoENotas: state.workOrders
      .filter((w) => pIds.has(w.projectId))
      .map((w) => ({
        numero: w.number,
        tipo: w.type,
        titulo: w.title,
        status: w.status,
        prioridade: w.priority,
        prazo: w.dueDate,
        totalItens: w.items.reduce((s, i) => s + i.qty * i.unitPrice, 0),
      })),
    materiaisCriticos: state.materials
      .filter((m) => m.availableQty <= m.minQty)
      .map((m) => ({
        nome: m.name,
        disponivel: m.availableQty,
        minimo: m.minQty,
        unidade: m.unit,
        precoUnitario: m.unitPrice,
      })),
    cotacoesAbertas: state.quotes
      .filter((q) => q.status !== "entregue")
      .map((q) => ({
        codigo: q.code,
        material: q.materialName,
        quantidade: q.qty,
        status: q.status,
        propostas: q.offers.map((o) => ({
          fornecedor: state.suppliers.find((s) => s.id === o.supplierId)?.name,
          precoUnitario: o.unitPrice,
          prazoDias: o.deliveryDays,
        })),
      })),
    ocorrenciasAbertas: state.occurrences
      .filter((o) => pIds.has(o.projectId) && o.status !== "resolvida")
      .map((o) => ({
        obra: state.projects.find((p) => p.id === o.projectId)?.name,
        titulo: o.title,
        severidade: o.severity,
        responsavel: o.responsible,
      })),
  };
}
