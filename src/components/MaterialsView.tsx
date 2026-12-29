import React, { useMemo, useState } from "react";
import { Plus, ArrowUpDown, Download, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { downloadCSV, formatBRL, formatDateBR, todayISO } from "../lib/format";
import { Modal, PageHeader } from "./ui";

export function MaterialsView() {
  const { state, addMaterial, deleteMaterial, addMaterialMovement, notify } = useStore();
  const [filterLow, setFilterLow] = useState(false);
  const [showMatModal, setShowMatModal] = useState(false);
  const [showMovModal, setShowMovModal] = useState(false);

  const [matForm, setMatForm] = useState({
    code: "",
    name: "",
    category: "Básicos",
    unit: "un",
    availableQty: 0,
    minQty: 10,
    unitPrice: 0,
    supplierId: state.suppliers[0]?.id || "",
    location: "Depósito Central",
  });

  const [movForm, setMovForm] = useState({
    materialId: state.materials[0]?.id || "",
    projectId: state.projects[0]?.id || "",
    type: "entrada" as "entrada" | "saida" | "ajuste",
    qty: 1,
    date: todayISO(),
    responsible: state.company.ownerName,
    notes: "",
  });

  const items = useMemo(
    () => (filterLow ? state.materials.filter((m) => m.availableQty <= m.minQty) : state.materials),
    [filterLow, state.materials]
  );

  const lowCount = state.materials.filter((m) => m.availableQty <= m.minQty).length;
  const totalValue = state.materials.reduce((s, m) => s + m.availableQty * m.unitPrice, 0);

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Materiais e Estoque"
        description="Saldo disponível, estoque mínimo, alertas automáticos de reposição, preços e histórico de entradas e saídas por obra."
        actions={
          <>
            <button
              type="button"
              onClick={() =>
                downloadCSV(
                  "buildflow-estoque.csv",
                  ["Código", "Material", "Categoria", "Disponível", "Mínimo", "Unidade", "Preço Unit.", "Local"],
                  state.materials.map((m) => [
                    m.code,
                    m.name,
                    m.category,
                    m.availableQty,
                    m.minQty,
                    m.unit,
                    m.unitPrice.toFixed(2).replace(".", ","),
                    m.location,
                  ])
                )
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              CSV
            </button>
            <button
              type="button"
              onClick={() => setShowMovModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Movimentar
            </button>
            <button
              type="button"
              onClick={() => {
                setMatForm({
                  ...matForm,
                  code: `MAT-${String(state.materials.length + 1).padStart(3, "0")}`,
                });
                setShowMatModal(true);
              }}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Novo material
            </button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Itens cadastrados</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {state.materials.length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Valor total em estoque</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1E40AF] tabular-nums">
            {formatBRL(totalValue)}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setFilterLow(!filterLow)}
          className={`rounded-lg border p-4 text-left transition-colors ${
            filterLow ? "border-[#B91C1C] bg-red-50/40" : "border-slate-200 bg-white hover:border-slate-400"
          }`}
        >
          <div className="text-xs text-slate-500">Alertas de reposição (clique p/ filtrar)</div>
          <div className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${lowCount > 0 ? "text-[#B91C1C]" : "text-[#15803D]"}`}>
            {lowCount}
          </div>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white lg:col-span-8">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-4 py-2.5 font-medium">Material</th>
                <th className="px-4 py-2.5 font-medium">Local</th>
                <th className="px-4 py-2.5 text-right font-medium">Saldo</th>
                <th className="px-4 py-2.5 text-right font-medium">Mín.</th>
                <th className="px-4 py-2.5 text-right font-medium">Unitário</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
                <th className="px-3 py-2.5"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-xs text-slate-500">
                    Nenhum material cadastrado ainda. Clique em "Novo material" para começar.
                  </td>
                </tr>
              ) : (
                items.map((m) => {
                  const low = m.availableQty <= m.minQty;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/80">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">{m.name}</div>
                        <div className="text-xs text-slate-500 font-mono">
                          {m.code} · {m.category}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">{m.location}</td>
                      <td className={`px-4 py-3 text-right font-mono font-semibold tabular-nums ${low ? "text-[#B91C1C]" : "text-slate-900"}`}>
                        {m.availableQty} {m.unit}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                        {m.minQty}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                        {formatBRL(m.unitPrice)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium">
                        <span className={low ? "text-[#B91C1C]" : "text-[#15803D]"}>
                          {low ? "Repor" : "Normal"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => deleteMaterial(m.id)}
                          className="text-slate-300 hover:text-red-600"
                          aria-label="Excluir material"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white lg:col-span-4">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-slate-900">Histórico de movimentações</h2>
          </div>
          <div className="divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
            {state.materialMovements.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-slate-500">
                Nenhuma entrada ou saída registrada.
              </div>
            ) : (
              state.materialMovements.map((mov) => {
              const mat = state.materials.find((x) => x.id === mov.materialId);
              const proj = state.projects.find((x) => x.id === mov.projectId);
              return (
                <div key={mov.id} className="px-5 py-3 text-xs">
                  <div className="flex justify-between">
                    <span className={`font-semibold ${mov.type === "entrada" ? "text-[#15803D]" : mov.type === "saida" ? "text-[#B91C1C]" : "text-slate-700"}`}>
                      {mov.type === "entrada" ? "Entrada" : mov.type === "saida" ? "Saída" : "Ajuste"} · {mov.qty} {mat?.unit}
                    </span>
                    <span className="font-mono text-slate-400 tabular-nums">{formatDateBR(mov.date)}</span>
                  </div>
                  <div className="mt-0.5 font-medium text-slate-800">{mat?.name}</div>
                  <div className="text-slate-500">
                    {proj?.name || "Depósito central"} · {mov.responsible}
                  </div>
                </div>
              );
            })
            )}
          </div>
        </div>
      </div>

      <Modal open={showMatModal} onClose={() => setShowMatModal(false)} title="Cadastrar material">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!matForm.name.trim()) return;
            addMaterial(matForm);
            setShowMatModal(false);
          }}
        >
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Código</label>
              <input value={matForm.code} onChange={(e) => setMatForm({ ...matForm, code: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-slate-700">Nome do material</label>
              <input required value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Categoria</label>
              <input value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Unidade</label>
              <input value={matForm.unit} onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })} placeholder="saco, m³, un" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Preço unitário (R$)</label>
              <input type="number" step="0.01" value={matForm.unitPrice || ""} onChange={(e) => setMatForm({ ...matForm, unitPrice: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Qtd inicial</label>
              <input type="number" value={matForm.availableQty} onChange={(e) => setMatForm({ ...matForm, availableQty: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Estoque mínimo</label>
              <input type="number" value={matForm.minQty} onChange={(e) => setMatForm({ ...matForm, minQty: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Local</label>
              <input value={matForm.location} onChange={(e) => setMatForm({ ...matForm, location: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowMatModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Cadastrar</button>
          </div>
        </form>
      </Modal>

      <Modal open={showMovModal} onClose={() => setShowMovModal(false)} title="Registrar entrada ou saída">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!movForm.materialId || movForm.qty <= 0) {
              notify("Informe material e quantidade válida.", "warning");
              return;
            }
            addMaterialMovement(movForm);
            setShowMovModal(false);
          }}
        >
          <div>
            <label className="block text-xs font-medium text-slate-700">Material</label>
            <select value={movForm.materialId} onChange={(e) => setMovForm({ ...movForm, materialId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
              {state.materials.map((m) => (
                <option key={m.id} value={m.id}>{m.name} (saldo: {m.availableQty} {m.unit})</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Movimento</label>
              <select value={movForm.type} onChange={(e) => setMovForm({ ...movForm, type: e.target.value as any })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="entrada">Entrada</option>
                <option value="saida">Saída / Uso</option>
                <option value="ajuste">Ajuste saldo</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Quantidade</label>
              <input type="number" value={movForm.qty} onChange={(e) => setMovForm({ ...movForm, qty: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Data</label>
              <input type="date" value={movForm.date} onChange={(e) => setMovForm({ ...movForm, date: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra vinculada</label>
              <select value={movForm.projectId} onChange={(e) => setMovForm({ ...movForm, projectId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                <option value="">Depósito Central</option>
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Responsável</label>
              <input value={movForm.responsible} onChange={(e) => setMovForm({ ...movForm, responsible: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Observação</label>
            <input value={movForm.notes} onChange={(e) => setMovForm({ ...movForm, notes: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowMovModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Registrar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
