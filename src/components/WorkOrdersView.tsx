import React, { useMemo, useState } from "react";
import { Plus, Printer, Trash2, CheckSquare, Square, DollarSign, Eye } from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  formatBRL,
  formatDateBR,
  generateId,
  OS_STATUS_META,
  todayISO,
  WORK_ORDER_TYPE_LABELS,
} from "../lib/format";
import type { WorkOrder, WorkOrderItem, WorkOrderStatus } from "../types";
import { EmptyState, Modal, PageHeader } from "./ui";

export function WorkOrdersView() {
  const {
    state,
    addWorkOrder,
    updateWorkOrder,
    deleteWorkOrder,
    addTransaction,
    notify,
  } = useStore();

  const [typeFilter, setTypeFilter] = useState("todos");
  const [statusFilter, setStatusFilter] = useState("todos");
  const [selectedId, setSelectedId] = useState<string>(state.workOrders[0]?.id || "");
  const [showCreate, setShowCreate] = useState(false);

  const [form, setForm] = useState({
    projectId: state.projects[0]?.id || "",
    type: "os" as WorkOrder["type"],
    title: "",
    priority: "media" as WorkOrder["priority"],
    responsible: state.company.ownerName,
    requester: state.company.ownerName,
    dueDate: todayISO(),
    documentNumber: "",
    supplierOrClient: "",
    description: "",
    notes: "",
    items: [{ id: generateId("i"), description: "", qty: 1, unit: "un", unitPrice: 0 }] as WorkOrderItem[],
    checklistText: "",
    visibleToClient: false,
  });

  const filtered = useMemo(() => {
    return state.workOrders.filter((w) => {
      if (typeFilter !== "todos" && w.type !== typeFilter) return false;
      if (statusFilter !== "todos" && w.status !== statusFilter) return false;
      return true;
    });
  }, [state.workOrders, statusFilter, typeFilter]);

  const selected = state.workOrders.find((w) => w.id === selectedId) || filtered[0] || null;
  const selectedTotal = selected
    ? selected.items.reduce((s, i) => s + i.qty * i.unitPrice, 0)
    : 0;

  function handleSendToFinance(w: WorkOrder) {
    const total = w.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    if (total <= 0) {
      notify("Adicione ao menos um item com valor para lançar no financeiro.", "warning");
      return;
    }
    addTransaction({
      projectId: w.projectId,
      type: "saida",
      category: w.type === "nota_fiscal" ? "materiais" : "terceirizados",
      description: `${w.number} — ${w.title}`,
      amount: total,
      dueDate: w.dueDate,
      status: "pendente",
      supplierOrClient: w.supplierOrClient || w.responsible,
      documentRef: w.documentNumber || w.number,
    });
  }

  return (
    <div className="animate-view-enter">
      <div className="no-print">
        <PageHeader
          title="Notas e Ordens de Serviço (OS)"
          description="Emita ordens de serviço, notas fiscais de compra, recibos e notas de obra com itens, checklist, impressão A4 e envio ao financeiro."
          actions={
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Nova OS / Nota
            </button>
          }
        />

        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5 text-xs">
            {(
              [
                ["todos", "Todos"],
                ["os", "Ordens de Serviço"],
                ["nota_fiscal", "Notas Fiscais"],
                ["recibo", "Recibos"],
                ["nota_obra", "Notas de Obra"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={`rounded px-2.5 py-1.5 font-medium whitespace-nowrap ${
                  typeFilter === k ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
          >
            <option value="todos">Todos os status</option>
            <option value="aberta">Abertas</option>
            <option value="em_execucao">Em execução</option>
            <option value="aguardando_material">Aguardando material</option>
            <option value="concluida">Concluídas</option>
            <option value="cancelada">Canceladas</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Nenhuma OS ou nota registrada"
          description="Crie ordens de serviço, notas fiscais ou checklists técnicos vinculados às suas obras."
          actionLabel="Emitir primeira OS / Nota"
          onAction={() => setShowCreate(true)}
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* List */}
          <div className="space-y-2.5 lg:col-span-5 no-print">
            {filtered.map((w) => {
              const proj = state.projects.find((p) => p.id === w.projectId);
              const total = w.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
              const active = selected?.id === w.id;
              return (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => setSelectedId(w.id)}
                  className={`w-full rounded-lg border p-4 text-left transition-colors ${
                    active
                      ? "border-[#1E40AF] bg-[#1E40AF]/[0.03]"
                      : "border-slate-200 bg-white hover:border-slate-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-mono font-semibold text-slate-800">
                      {w.number} · {WORK_ORDER_TYPE_LABELS[w.type]}
                    </span>
                    <span className={`font-medium ${OS_STATUS_META[w.status].color}`}>
                      {OS_STATUS_META[w.status].label}
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-slate-900">{w.title}</div>
                  <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{proj?.name || "Obra"} · prazo {formatDateBR(w.dueDate)}</span>
                    {total > 0 && (
                      <span className="font-mono font-medium text-slate-900 tabular-nums">
                        {formatBRL(total)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Printable Document Detail */}
          {selected && (
            <div className="lg:col-span-7 print-full">
              <div className="rounded-lg border border-slate-200 bg-white p-6 print-full">
                {/* Print Company Header */}
                <div className="mb-4 border-b border-slate-200 pb-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="font-mono text-xs text-slate-500">
                        {state.company.name} · CNPJ {state.company.cnpj}
                      </div>
                      <h2 className="mt-1 text-xl font-bold text-slate-900">
                        {WORK_ORDER_TYPE_LABELS[selected.type]} — {selected.number}
                      </h2>
                      <p className="mt-0.5 text-sm font-medium text-slate-700">{selected.title}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 no-print">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        Imprimir / PDF
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSendToFinance(selected)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <DollarSign className="h-3.5 w-3.5 text-[#15803D]" />
                        Lançar no Financeiro
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateWorkOrder(selected.id, { visibleToClient: !selected.visibleToClient })
                        }
                        className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                          selected.visibleToClient
                            ? "border-[#1E40AF]/40 text-[#1E40AF] bg-[#1E40AF]/5"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        <Eye className="h-3.5 w-3.5" />
                        {selected.visibleToClient ? "No portal" : "Interna"}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteWorkOrder(selected.id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                        aria-label="Excluir OS"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-slate-500">Obra</span>
                    <div className="mt-0.5 font-medium text-slate-900">
                      {state.projects.find((p) => p.id === selected.projectId)?.name || "—"}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Responsável</span>
                    <div className="mt-0.5 font-medium text-slate-900">{selected.responsible}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Prazo / Emissão</span>
                    <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                      {formatDateBR(selected.dueDate)}
                    </div>
                  </div>
                  <div>
                    <span className="text-slate-500">Status</span>
                    <div className="mt-0.5">
                      <select
                        value={selected.status}
                        onChange={(e) => {
                          const s = e.target.value as WorkOrderStatus;
                          updateWorkOrder(selected.id, {
                            status: s,
                            completedAt: s === "concluida" ? todayISO() : undefined,
                          });
                        }}
                        className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs font-medium text-slate-800 no-print"
                      >
                        <option value="aberta">Aberta</option>
                        <option value="em_execucao">Em execução</option>
                        <option value="aguardando_material">Aguardando material</option>
                        <option value="concluida">Concluída</option>
                        <option value="cancelada">Cancelada</option>
                      </select>
                      <span className="print-only font-medium">
                        {OS_STATUS_META[selected.status].label}
                      </span>
                    </div>
                  </div>
                </div>

                {(selected.documentNumber || selected.supplierOrClient) && (
                  <div className="mt-3 flex flex-wrap gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    {selected.documentNumber && (
                      <span>Documento: <strong className="font-mono text-slate-900">{selected.documentNumber}</strong></span>
                    )}
                    {selected.supplierOrClient && (
                      <span>Fornecedor / Cliente: <strong className="text-slate-900">{selected.supplierOrClient}</strong></span>
                    )}
                  </div>
                )}

                <div className="mt-5">
                  <div className="text-xs font-semibold text-slate-500">Descrição / Escopo</div>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{selected.description}</p>
                </div>

                {/* Items */}
                {selected.items.length > 0 && (
                  <div className="mt-5">
                    <div className="mb-2 text-xs font-semibold text-slate-500">Itens / Serviços / Valores</div>
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                          <tr>
                            <th className="px-3 py-2 font-medium">Descrição</th>
                            <th className="px-3 py-2 text-right font-medium">Qtd</th>
                            <th className="px-3 py-2 text-right font-medium">Unit.</th>
                            <th className="px-3 py-2 text-right font-medium">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selected.items.map((item) => (
                            <tr key={item.id}>
                              <td className="px-3 py-2 text-slate-900">{item.description}</td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {item.qty} {item.unit}
                              </td>
                              <td className="px-3 py-2 text-right font-mono tabular-nums">
                                {formatBRL(item.unitPrice)}
                              </td>
                              <td className="px-3 py-2 text-right font-mono font-medium tabular-nums">
                                {formatBRL(item.qty * item.unitPrice)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-slate-200 bg-slate-50 font-semibold">
                            <td colSpan={3} className="px-3 py-2 text-right text-slate-700">
                              Total
                            </td>
                            <td className="px-3 py-2 text-right font-mono text-sm tabular-nums text-slate-900">
                              {formatBRL(selectedTotal)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  </div>
                )}

                {/* Interactive Checklist */}
                {selected.checklist.length > 0 && (
                  <div className="mt-5">
                    <div className="mb-2 text-xs font-semibold text-slate-500">Checklist de execução</div>
                    <div className="space-y-1.5">
                      {selected.checklist.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            updateWorkOrder(selected.id, {
                              checklist: selected.checklist.map((c) =>
                                c.id === item.id ? { ...c, done: !c.done } : c
                              ),
                            });
                          }}
                          className="flex w-full items-center gap-2 rounded-md border border-slate-100 px-3 py-2 text-left text-sm hover:bg-slate-50"
                        >
                          {item.done ? (
                            <CheckSquare className="h-4 w-4 text-[#15803D] shrink-0" />
                          ) : (
                            <Square className="h-4 w-4 text-slate-400 shrink-0" />
                          )}
                          <span className={item.done ? "line-through text-slate-400" : "text-slate-800"}>
                            {item.text}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selected.notes && (
                  <div className="mt-5 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    <strong className="text-slate-800">Observações:</strong> {selected.notes}
                  </div>
                )}

                <div className="print-only mt-12 grid grid-cols-2 gap-10 text-center text-xs text-slate-600">
                  <div className="border-t border-slate-400 pt-2">Responsável Técnico / Emitente</div>
                  <div className="border-t border-slate-400 pt-2">Aceite / Conferência em Obra</div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal open={showCreate} onClose={() => setShowCreate(false)} title="Emitir nova OS / Nota" maxWidth="max-w-3xl">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            const created = addWorkOrder({
              projectId: form.projectId || state.projects[0]?.id || "",
              type: form.type,
              title: form.title,
              priority: form.priority,
              status: "aberta",
              responsible: form.responsible,
              requester: form.requester,
              dueDate: form.dueDate,
              documentNumber: form.documentNumber || undefined,
              supplierOrClient: form.supplierOrClient || undefined,
              description: form.description,
              notes: form.notes,
              items: form.items.filter((i) => i.description.trim()),
              checklist: form.checklistText
                .split("\n")
                .map((s) => s.trim())
                .filter(Boolean)
                .map((text) => ({ id: generateId("chk"), text, done: false })),
              visibleToClient: form.visibleToClient,
            });
            setSelectedId(created.id);
            setShowCreate(false);
            setForm({
              ...form,
              title: "",
              documentNumber: "",
              description: "",
              notes: "",
              checklistText: "",
              items: [{ id: generateId("i"), description: "", qty: 1, unit: "un", unitPrice: 0 }],
            });
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Tipo</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as any })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="os">Ordem de Serviço (OS)</option>
                <option value="nota_fiscal">Nota Fiscal</option>
                <option value="recibo">Recibo</option>
                <option value="nota_obra">Nota de Obra</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra</label>
              <select
                value={form.projectId}
                onChange={(e) => setForm({ ...form, projectId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Prioridade</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as any })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="baixa">Baixa</option>
                <option value="media">Média</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Título</label>
            <input
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Ex: Revisão elétrica do quadro QDC 3º pavimento"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Responsável</label>
              <input
                value={form.responsible}
                onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Prazo / Data</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Nº NF / Recibo (opcional)</label>
              <input
                value={form.documentNumber}
                onChange={(e) => setForm({ ...form, documentNumber: e.target.value })}
                placeholder="NF-e 000.045.100"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Descrição detalhada</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-medium text-slate-700">Itens / Serviços (opcional)</label>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { id: generateId("i"), description: "", qty: 1, unit: "un", unitPrice: 0 }],
                  })
                }
                className="text-xs font-medium text-[#1E40AF] hover:underline"
              >
                + Adicionar item
              </button>
            </div>
            <div className="space-y-2">
              {form.items.map((item, idx) => (
                <div key={item.id} className="grid grid-cols-12 gap-2">
                  <input
                    placeholder="Descrição do item/serviço"
                    value={item.description}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].description = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    className="col-span-6 rounded border border-slate-300 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Qtd"
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].qty = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                    className="col-span-2 rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
                  />
                  <input
                    placeholder="Un"
                    value={item.unit}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].unit = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    className="col-span-1 rounded border border-slate-300 px-2 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    step="0.01"
                    placeholder="R$ unit."
                    value={item.unitPrice || ""}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].unitPrice = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                    className="col-span-3 rounded border border-slate-300 px-2 py-1.5 font-mono text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Checklist (1 tarefa por linha)</label>
            <textarea
              rows={2}
              value={form.checklistText}
              onChange={(e) => setForm({ ...form, checklistText: e.target.value })}
              placeholder={"Conferir material\nExecutar serviço\nRegistrar foto final"}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={form.visibleToClient}
              onChange={(e) => setForm({ ...form, visibleToClient: e.target.checked })}
            />
            Liberar visualização no Portal do Cliente
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowCreate(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Cancelar
            </button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">
              Emitir registro
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
