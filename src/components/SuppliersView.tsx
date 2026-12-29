import React, { useState } from "react";
import { Plus, CheckCircle2, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { formatBRL, formatDateBR, generateId, todayISO } from "../lib/format";
import { Modal, PageHeader } from "./ui";

export function SuppliersView() {
  const {
    state,
    addSupplier,
    deleteSupplier,
    addQuote,
    updateQuote,
    addPurchaseOrder,
    receivePurchaseOrder,
  } = useStore();

  const [tab, setTab] = useState<"fornecedores" | "cotacoes" | "pedidos">("cotacoes");
  const [showSupModal, setShowSupModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);

  const [supForm, setSupForm] = useState({
    name: "",
    cnpj: "",
    category: "Materiais básicos",
    contactName: "",
    phone: "",
    email: "",
    city: "São Paulo, SP",
    products: "",
    paymentTerms: "28 dias",
  });

  const [quoteForm, setQuoteForm] = useState({
    projectId: state.projects[0]?.id || "",
    materialName: "",
    qty: 10,
    unit: "un",
    supplier1Id: state.suppliers[0]?.id || "",
    price1: 0,
    days1: 2,
    supplier2Id: state.suppliers[1]?.id || "",
    price2: 0,
    days2: 3,
  });

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Fornecedores e Compras"
        description="Compare propostas lado a lado, emita pedidos de compra e integre entregas diretamente ao estoque e financeiro."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowQuoteModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova cotação
            </button>
            <button
              type="button"
              onClick={() => setShowSupModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Fornecedor
            </button>
          </>
        }
      />

      <div className="mb-5 flex items-center gap-1 border-b border-slate-200">
        {(
          [
            ["cotacoes", "Cotações e comparativo"],
            ["pedidos", "Pedidos de compra"],
            ["fornecedores", "Fornecedores"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === k ? "border-[#1E40AF] text-[#1E40AF]" : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "cotacoes" && (
        state.quotes.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Nenhuma cotação aberta</h3>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre ao menos dois fornecedores e abra uma cotação para comparar propostas lado a lado.
            </p>
          </div>
        ) : (
        <div className="space-y-4">
          {state.quotes.map((q) => {
            const proj = state.projects.find((p) => p.id === q.projectId);
            const bestPrice = Math.min(...q.offers.map((o) => o.unitPrice));
            return (
              <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono text-xs text-slate-500">
                      {q.code} · {proj?.name || "Obra"} · {formatDateBR(q.createdAt)}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {q.materialName} — {q.qty} {q.unit}
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-[#1E40AF] capitalize">
                    {q.status.replace("_", " ")}
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto rounded-md border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-2 font-medium">Fornecedor</th>
                        <th className="px-4 py-2 text-right font-medium">Preço unit.</th>
                        <th className="px-4 py-2 text-right font-medium">Total proposta</th>
                        <th className="px-4 py-2 text-right font-medium">Prazo</th>
                        <th className="px-4 py-2 font-medium">Pagamento</th>
                        <th className="px-4 py-2 text-right font-medium">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {q.offers.map((o) => {
                        const sup = state.suppliers.find((s) => s.id === o.supplierId);
                        const isBest = o.unitPrice === bestPrice;
                        return (
                          <tr key={o.id} className={isBest ? "bg-emerald-50/40" : ""}>
                            <td className="px-4 py-2.5 font-medium text-slate-900">
                              {sup?.name || "Fornecedor"}
                              {isBest && <span className="ml-2 text-[#15803D] font-normal">(menor preço)</span>}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatBRL(o.unitPrice)}</td>
                            <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums">
                              {formatBRL(o.unitPrice * q.qty)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono">{o.deliveryDays}d</td>
                            <td className="px-4 py-2.5 text-slate-600">{o.paymentTerms}</td>
                            <td className="px-4 py-2.5 text-right">
                              {q.status !== "pedido_emitido" && q.status !== "entregue" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const mat = state.materials.find((m) =>
                                      q.materialName.toLowerCase().includes(m.name.toLowerCase().split(" ")[0])
                                    );
                                    addPurchaseOrder({
                                      projectId: q.projectId,
                                      supplierId: o.supplierId,
                                      materialId: mat?.id,
                                      description: `${q.qty} ${q.unit} ${q.materialName}`,
                                      qty: q.qty,
                                      unit: q.unit,
                                      totalAmount: o.unitPrice * q.qty,
                                      expectedDelivery: todayISO(),
                                      status: "emitido",
                                    });
                                    updateQuote(q.id, { status: "pedido_emitido" });
                                    setTab("pedidos");
                                  }}
                                  className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800"
                                >
                                  Gerar pedido
                                </button>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </div>
        )
      )}

      {tab === "pedidos" && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Pedido</th>
                <th className="px-4 py-2.5 font-medium">Fornecedor / Obra</th>
                <th className="px-4 py-2.5 font-medium">Entrega prev.</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-4 py-2.5 text-right font-medium">Total</th>
                <th className="px-5 py-2.5 text-right font-medium">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.purchaseOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                    Nenhum pedido de compra emitido ainda.
                  </td>
                </tr>
              ) : (
                state.purchaseOrders.map((po) => {
                  const sup = state.suppliers.find((s) => s.id === po.supplierId);
                  const proj = state.projects.find((p) => p.id === po.projectId);
                  return (
                    <tr key={po.id}>
                      <td className="px-5 py-3">
                        <div className="font-mono text-xs font-semibold text-slate-800">{po.code}</div>
                        <div className="text-xs text-slate-600">{po.description}</div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="font-medium text-slate-900">{sup?.name || "—"}</div>
                        <div className="text-slate-500">{proj?.name || "—"}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatDateBR(po.expectedDelivery)}</td>
                      <td className="px-4 py-3 text-xs font-medium capitalize">
                        <span className={po.status === "entregue" ? "text-[#15803D]" : "text-[#B45309]"}>
                          {po.status.replace("_", " ")}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-medium tabular-nums">
                        {formatBRL(po.totalAmount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {po.status !== "entregue" ? (
                          <button
                            type="button"
                            onClick={() => receivePurchaseOrder(po.id, true, true)}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-300 px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-emerald-50 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Receber (Estoque + Fin.)
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Integrado</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "fornecedores" && (
        state.suppliers.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Nenhum fornecedor cadastrado</h3>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre seus fornecedores para emitir cotações e pedidos de compra.
            </p>
            <button
              type="button"
              onClick={() => setShowSupModal(true)}
              className="mt-4 rounded-md bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white"
            >
              Cadastrar fornecedor
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {state.suppliers.map((s) => (
            <div key={s.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-slate-900">{s.name}</h3>
                  <div className="text-xs text-slate-500">{s.category} · {s.city}</div>
                </div>
                <button
                  type="button"
                  onClick={() => deleteSupplier(s.id)}
                  className="text-slate-300 hover:text-red-600"
                  aria-label="Excluir fornecedor"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-xs text-slate-600">
                <div>Contato: <strong className="text-slate-800">{s.contactName}</strong> · {s.phone}</div>
                <div className="font-mono text-slate-500">{s.cnpj}</div>
                <div>Produtos: {s.products.join(", ")}</div>
                <div>Pagamento padrão: {s.paymentTerms}</div>
              </div>
            </div>
          ))}
        </div>
        )
      )}

      <Modal open={showSupModal} onClose={() => setShowSupModal(false)} title="Cadastrar fornecedor">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!supForm.name.trim()) return;
            addSupplier({
              name: supForm.name,
              cnpj: supForm.cnpj,
              category: supForm.category,
              contactName: supForm.contactName,
              phone: supForm.phone,
              email: supForm.email,
              city: supForm.city,
              rating: 4.7,
              products: supForm.products.split(",").map((p) => p.trim()).filter(Boolean),
              paymentTerms: supForm.paymentTerms,
            });
            setShowSupModal(false);
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Razão / Nome fantasia</label>
              <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">CNPJ</label>
              <input value={supForm.cnpj} onChange={(e) => setSupForm({ ...supForm, cnpj: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Categoria</label>
              <input value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Contato</label>
              <input value={supForm.contactName} onChange={(e) => setSupForm({ ...supForm, contactName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Telefone</label>
              <input value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Produtos (separados por vírgula)</label>
            <input value={supForm.products} onChange={(e) => setSupForm({ ...supForm, products: e.target.value })} placeholder="Cimento, Areia, Brita" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowSupModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Salvar</button>
          </div>
        </form>
      </Modal>

      <Modal open={showQuoteModal} onClose={() => setShowQuoteModal(false)} title="Nova cotação comparativa">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!quoteForm.materialName.trim()) return;
            addQuote({
              projectId: quoteForm.projectId,
              materialName: quoteForm.materialName,
              qty: quoteForm.qty,
              unit: quoteForm.unit,
              status: "cotando",
              offers: [
                {
                  id: generateId("of"),
                  supplierId: quoteForm.supplier1Id,
                  unitPrice: quoteForm.price1,
                  deliveryDays: quoteForm.days1,
                  paymentTerms: "28 dias",
                  selected: true,
                },
                {
                  id: generateId("of"),
                  supplierId: quoteForm.supplier2Id,
                  unitPrice: quoteForm.price2,
                  deliveryDays: quoteForm.days2,
                  paymentTerms: "21 dias",
                  selected: false,
                },
              ],
            });
            setShowQuoteModal(false);
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra</label>
              <select value={quoteForm.projectId} onChange={(e) => setQuoteForm({ ...quoteForm, projectId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Material</label>
              <input required value={quoteForm.materialName} onChange={(e) => setQuoteForm({ ...quoteForm, materialName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Quantidade</label>
              <input type="number" value={quoteForm.qty} onChange={(e) => setQuoteForm({ ...quoteForm, qty: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Unidade</label>
              <input value={quoteForm.unit} onChange={(e) => setQuoteForm({ ...quoteForm, unit: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3 border-t border-slate-100 pt-3">
            <div>
              <label className="block text-xs text-slate-600">Fornecedor 1</label>
              <select value={quoteForm.supplier1Id} onChange={(e) => setQuoteForm({ ...quoteForm, supplier1Id: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600">Preço unit. (R$)</label>
              <input type="number" step="0.01" value={quoteForm.price1 || ""} onChange={(e) => setQuoteForm({ ...quoteForm, price1: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs text-slate-600">Prazo (dias)</label>
              <input type="number" value={quoteForm.days1} onChange={(e) => setQuoteForm({ ...quoteForm, days1: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-slate-600">Fornecedor 2</label>
              <select value={quoteForm.supplier2Id} onChange={(e) => setQuoteForm({ ...quoteForm, supplier2Id: e.target.value })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                {state.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600">Preço unit. (R$)</label>
              <input type="number" step="0.01" value={quoteForm.price2 || ""} onChange={(e) => setQuoteForm({ ...quoteForm, price2: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs" />
            </div>
            <div>
              <label className="block text-xs text-slate-600">Prazo (dias)</label>
              <input type="number" value={quoteForm.days2} onChange={(e) => setQuoteForm({ ...quoteForm, days2: Number(e.target.value) })} className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 font-mono text-xs" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowQuoteModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Criar cotação</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
