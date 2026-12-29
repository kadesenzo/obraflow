import React, { useMemo, useState } from "react";
import { Plus, Download, Bot, Loader2, CheckCircle2, Trash2 } from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import { useStore } from "../context/StoreContext";
import { askAiAgent } from "../lib/ai";
import {
  buildAiContext,
  downloadCSV,
  formatBRL,
  formatDateBR,
  todayISO,
  TRANSACTION_CATEGORY_LABELS,
} from "../lib/format";
import type { TransactionCategory, TransactionType } from "../types";
import { EmptyState, Modal, PageHeader } from "./ui";

const EXPENSE_COLORS = ["#1E40AF", "#475569", "#B45309", "#0F766E", "#64748B", "#B91C1C"];

export function FinanceView() {
  const { state, addTransaction, updateTransaction, deleteTransaction, notify } = useStore();
  const [projectFilter, setProjectFilter] = useState("geral");
  const [typeFilter, setTypeFilter] = useState<"todos" | TransactionType>("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [showModal, setShowModal] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);

  const [form, setForm] = useState({
    projectId: state.projects[0]?.id || "",
    type: "saida" as TransactionType,
    category: "materiais" as TransactionCategory,
    description: "",
    amount: 0,
    dueDate: todayISO(),
    status: "pendente" as "pago" | "pendente" | "atrasado",
    supplierOrClient: "",
    documentRef: "",
  });

  const filtered = useMemo(() => {
    return state.transactions
      .filter((t) => {
        if (projectFilter === "corporativo") {
          if (t.projectId !== "") return false;
        } else if (projectFilter !== "geral" && t.projectId !== projectFilter) {
          return false;
        }
        if (typeFilter !== "todos" && t.type !== typeFilter) return false;
        if (statusFilter !== "todos" && t.status !== statusFilter) return false;
        return true;
      })
      .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
  }, [projectFilter, state.transactions, statusFilter, typeFilter]);

  const summary = useMemo(() => {
    const scopeProjects =
      projectFilter === "geral"
        ? state.projects
        : projectFilter === "corporativo"
          ? []
          : state.projects.filter((p) => p.id === projectFilter);
    const initialBudget = scopeProjects.reduce((s, p) => s + p.initialBudget, 0);
    const contractTotal = scopeProjects.reduce((s, p) => s + p.contractValue, 0);

    const paidIn = filtered
      .filter((t) => t.type === "entrada" && t.status === "pago")
      .reduce((s, t) => s + t.amount, 0);
    const paidOut = filtered
      .filter((t) => t.type === "saida" && t.status === "pago")
      .reduce((s, t) => s + t.amount, 0);
    const pendingIn = filtered
      .filter((t) => t.type === "entrada" && t.status !== "pago")
      .reduce((s, t) => s + t.amount, 0);
    const pendingOut = filtered
      .filter((t) => t.type === "saida" && t.status !== "pago")
      .reduce((s, t) => s + t.amount, 0);

    return {
      initialBudget,
      contractTotal,
      paidIn,
      paidOut,
      pendingIn,
      pendingOut,
      realized: paidIn - paidOut,
      projected: paidIn + pendingIn - (paidOut + pendingOut),
    };
  }, [filtered, projectFilter, state.projects]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    filtered
      .filter((t) => t.type === "saida")
      .forEach((t) => {
        map.set(t.category, (map.get(t.category) || 0) + t.amount);
      });
    return Array.from(map.entries()).map(([cat, value]) => ({
      name: TRANSACTION_CATEGORY_LABELS[cat] || cat,
      value,
    }));
  }, [filtered]);

  async function runFinancialAi() {
    setAiLoading(true);
    setAiInsight(null);
    try {
      const text = await askAiAgent({
        agent: "financeiro",
        prompt:
          "Faça uma análise objetiva da saúde financeira usando apenas os números reais do contexto. Aponte contas atrasadas, margem realizada vs prevista, peso das despesas e 3 ações imediatas de caixa.",
        context: buildAiContext(
          state,
          projectFilter !== "geral" && projectFilter !== "corporativo" ? projectFilter : undefined
        ),
      });
      setAiInsight(text);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao consultar Agente Financeiro.", "error");
    } finally {
      setAiLoading(false);
    }
  }

  function exportCsv() {
    downloadCSV(
      "buildflow-financeiro.csv",
      ["Descrição", "Obra", "Tipo", "Categoria", "Vencimento", "Status", "Valor", "Ref"],
      filtered.map((t) => [
        t.description,
        state.projects.find((p) => p.id === t.projectId)?.name || "Geral Construtora",
        t.type === "entrada" ? "Entrada" : "Saída",
        TRANSACTION_CATEGORY_LABELS[t.category] || t.category,
        formatDateBR(t.dueDate),
        t.status,
        t.amount.toFixed(2).replace(".", ","),
        t.documentRef || "",
      ])
    );
    notify("Planilha CSV exportada.");
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Financeiro das Obras e Geral"
        description="Controle independente por obra ou consolidado da construtora com entradas, saídas, pendências e análise de margem."
        actions={
          <>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="geral">Consolidado (Todas)</option>
              <option value="corporativo">Despesas gerais / Escritório</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={runFinancialAi}
              disabled={aiLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5 text-[#1E40AF]" />}
              Analisar com IA
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Novo lançamento
            </button>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Orçamento inicial</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
            {formatBRL(summary.initialBudget)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total recebido</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[#15803D]">
            {formatBRL(summary.paidIn)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Total gasto</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums text-slate-900">
            {formatBRL(summary.paidOut)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Contas pendentes</div>
          <div className="mt-1 font-mono text-base font-semibold tabular-nums text-[#B45309]">
            {formatBRL(summary.pendingOut)}
          </div>
          <div className="text-[11px] text-slate-400 tabular-nums">A receber: {formatBRL(summary.pendingIn)}</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Resultado realizado</div>
          <div className={`mt-1 font-mono text-base font-semibold tabular-nums ${summary.realized >= 0 ? "text-[#1E40AF]" : "text-[#B91C1C]"}`}>
            {formatBRL(summary.realized)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Resultado previsto</div>
          <div className={`mt-1 font-mono text-base font-semibold tabular-nums ${summary.projected >= 0 ? "text-[#15803D]" : "text-[#B91C1C]"}`}>
            {formatBRL(summary.projected)}
          </div>
        </div>
      </div>

      {aiInsight && (
        <div className="mt-5 rounded-lg border border-[#1E40AF]/25 bg-[#1E40AF]/[0.03] p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">Parecer do Agente Financeiro</span>
            <button type="button" onClick={() => setAiInsight(null)} className="text-xs text-slate-500">
              Fechar
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{aiInsight}</div>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Table */}
        <div className="rounded-lg border border-slate-200 bg-white lg:col-span-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-slate-900">Lançamentos</h2>
            <div className="flex items-center gap-2">
              <div className="flex rounded-md border border-slate-200 bg-slate-50 p-0.5 text-xs">
                {(
                  [
                    ["todos", "Todos"],
                    ["entrada", "Entradas"],
                    ["saida", "Saídas"],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTypeFilter(k)}
                    className={`rounded px-2.5 py-1 font-medium ${
                      typeFilter === k ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-7 rounded border border-slate-200 bg-white px-2 text-xs"
              >
                <option value="todos">Todos status</option>
                <option value="pago">Pago / Recebido</option>
                <option value="pendente">Pendente</option>
                <option value="atrasado">Atrasado</option>
              </select>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState title="Sem lançamentos" description="Adicione uma receita ou despesa para acompanhar o caixa." actionLabel="Novo lançamento" onAction={() => setShowModal(true)} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Descrição / Obra</th>
                    <th className="px-4 py-2.5 font-medium">Categoria</th>
                    <th className="px-4 py-2.5 font-medium">Vencimento</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Valor</th>
                    <th className="px-4 py-2.5 text-right font-medium">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((t) => {
                    const proj = state.projects.find((p) => p.id === t.projectId);
                    return (
                      <tr key={t.id} className="hover:bg-slate-50/80">
                        <td className="px-5 py-3">
                          <div className="font-medium text-slate-900">{t.description}</div>
                          <div className="text-xs text-slate-500">
                            {proj?.code || "Geral"} {t.supplierOrClient ? `· ${t.supplierOrClient}` : ""}
                            {t.documentRef ? ` · ${t.documentRef}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {TRANSACTION_CATEGORY_LABELS[t.category] || t.category}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600">
                          {formatDateBR(t.dueDate)}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium">
                          <span
                            className={
                              t.status === "pago"
                                ? "text-[#15803D]"
                                : t.status === "atrasado"
                                  ? "text-[#B91C1C]"
                                  : "text-[#B45309]"
                            }
                          >
                            {t.status === "pago"
                              ? t.type === "entrada"
                                ? "Recebido"
                                : "Pago"
                              : t.status === "atrasado"
                                ? "Atrasado"
                                : "Pendente"}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right font-mono font-medium tabular-nums ${
                            t.type === "entrada" ? "text-[#15803D]" : "text-slate-900"
                          }`}
                        >
                          {t.type === "entrada" ? "+" : "-"} {formatBRL(t.amount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            {t.status !== "pago" && (
                              <button
                                type="button"
                                onClick={() =>
                                  updateTransaction(t.id, { status: "pago", paidDate: todayISO() })
                                }
                                title="Marcar como quitado"
                                className="rounded p-1 text-slate-400 hover:bg-emerald-50 hover:text-[#15803D]"
                              >
                                <CheckCircle2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => deleteTransaction(t.id)}
                              title="Excluir"
                              className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Expense Breakdown */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-semibold text-slate-900">Distribuição de despesas</h2>
          <p className="text-xs text-slate-500">Por categoria no filtro atual</p>
          {expenseBreakdown.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">Sem despesas lançadas.</div>
          ) : (
            <>
              <div className="mt-4 h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={expenseBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={2}
                    >
                      {expenseBreakdown.map((_, idx) => (
                        <Cell key={idx} fill={EXPENSE_COLORS[idx % EXPENSE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v: unknown) => formatBRL(Number(v))} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                {expenseBreakdown.map((item, idx) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-sm"
                        style={{ backgroundColor: EXPENSE_COLORS[idx % EXPENSE_COLORS.length] }}
                      />
                      <span className="truncate text-slate-700">{item.name}</span>
                    </div>
                    <span className="font-mono font-medium tabular-nums text-slate-900">
                      {formatBRL(item.value)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Novo lançamento financeiro">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.description.trim() || form.amount <= 0) return;
            addTransaction({
              ...form,
              paidDate: form.status === "pago" ? todayISO() : undefined,
            });
            setForm({
              projectId: state.projects[0]?.id || "",
              type: "saida",
              category: "materiais",
              description: "",
              amount: 0,
              dueDate: todayISO(),
              status: "pendente",
              supplierOrClient: "",
              documentRef: "",
            });
            setShowModal(false);
          }}
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Tipo</label>
              <select
                value={form.type}
                onChange={(e) => {
                  const t = e.target.value as TransactionType;
                  setForm({
                    ...form,
                    type: t,
                    category: t === "entrada" ? "parcela_contrato" : "materiais",
                  });
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="entrada">Entrada (Receita)</option>
                <option value="saida">Saída (Despesa)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Geral da construtora</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Descrição</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Ex: Compra de concreto usinado 30 m³"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Categoria</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as TransactionCategory })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {form.type === "entrada" ? (
                  <>
                    <option value="pagamento_cliente">Pagamento de cliente</option>
                    <option value="parcela_contrato">Parcela de contrato</option>
                    <option value="receita_adicional">Receita adicional</option>
                  </>
                ) : (
                  <>
                    <option value="materiais">Materiais</option>
                    <option value="mao_de_obra">Mão de obra</option>
                    <option value="equipamentos">Equipamentos</option>
                    <option value="transporte">Transporte</option>
                    <option value="terceirizados">Terceirizados</option>
                    <option value="despesas_operacionais">Despesas operacionais</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                required
                value={form.amount || ""}
                onChange={(e) => setForm({ ...form, amount: Number(e.target.value) })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Vencimento</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="pendente">Pendente</option>
                <option value="pago">Pago / Recebido</option>
                <option value="atrasado">Atrasado</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Fornecedor / Cliente</label>
              <input
                value={form.supplierOrClient}
                onChange={(e) => setForm({ ...form, supplierOrClient: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Nº NF / Referência</label>
              <input
                value={form.documentRef}
                onChange={(e) => setForm({ ...form, documentRef: e.target.value })}
                placeholder="NF-e 45001"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Cancelar
            </button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">
              Salvar lançamento
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
