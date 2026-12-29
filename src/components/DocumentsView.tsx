import React, { useMemo, useState } from "react";
import { Plus, FileText, Eye, Trash2, Upload } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { DOCUMENT_CATEGORY_LABELS, formatDateBR, todayISO } from "../lib/format";
import type { DocumentCategory } from "../types";
import { EmptyState, Modal, PageHeader } from "./ui";

export function DocumentsView() {
  const { state, addDocument, updateDocument, deleteDocument } = useStore();
  const [projectFilter, setProjectFilter] = useState("todas");
  const [catFilter, setCatFilter] = useState("todas");
  const [showModal, setShowModal] = useState(false);

  const [form, setForm] = useState({
    projectId: state.projects[0]?.id || "",
    category: "contrato" as DocumentCategory,
    name: "",
    fileType: "PDF",
    sizeLabel: "1,2 MB",
    version: "v1.0",
    visibleToClient: false,
    notes: "",
    dataUrl: "",
  });

  const filtered = useMemo(() => {
    return state.documents.filter((d) => {
      if (projectFilter !== "todas" && d.projectId !== projectFilter) return false;
      if (catFilter !== "todas" && d.category !== catFilter) return false;
      return true;
    });
  }, [catFilter, projectFilter, state.documents]);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const sizeKB = Math.round(file.size / 1024);
    const sizeLabel = sizeKB >= 1024 ? `${(sizeKB / 1024).toFixed(1).replace(".", ",")} MB` : `${sizeKB} KB`;
    const ext = file.name.split(".").pop()?.toUpperCase() || "ARQ";

    setForm((prev) => ({
      ...prev,
      name: prev.name || file.name,
      fileType: ext,
      sizeLabel,
    }));

    if (file.size < 1_200_000) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setForm((prev) => ({ ...prev, dataUrl: String(reader.result || "") }));
      };
      reader.readAsDataURL(file);
    }
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Documentos e Contratos"
        description="Repositório central organizado por obra com controle de versão e liberação individual para o Portal do Cliente."
        actions={
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            <Plus className="h-4 w-4" />
            Arquivar documento
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <select
          value={projectFilter}
          onChange={(e) => setProjectFilter(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="todas">Todas as obras</option>
          {state.projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="todas">Todas as categorias</option>
          {Object.entries(DOCUMENT_CATEGORY_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Nenhum documento encontrado"
          description="Adicione contratos, orçamentos, notas fiscais, plantas, projetos ou aditivos."
          actionLabel="Arquivar primeiro documento"
          onAction={() => setShowModal(true)}
        />
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Documento</th>
                <th className="px-4 py-2.5 font-medium">Obra</th>
                <th className="px-4 py-2.5 font-medium">Categoria</th>
                <th className="px-4 py-2.5 font-medium">Versão / Data</th>
                <th className="px-4 py-2.5 font-medium">Portal</th>
                <th className="px-5 py-2.5 text-right font-medium">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((d) => {
                const proj = state.projects.find((p) => p.id === d.projectId);
                return (
                  <tr key={d.id} className="hover:bg-slate-50/80">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                        <div>
                          <div className="font-medium text-slate-900">{d.name}</div>
                          <div className="text-xs text-slate-500">
                            {d.fileType} · {d.sizeLabel} · por {d.uploadedBy}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">{proj?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {DOCUMENT_CATEGORY_LABELS[d.category]}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {d.version} · {formatDateBR(d.uploadedAt)}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => updateDocument(d.id, { visibleToClient: !d.visibleToClient })}
                        className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-medium ${
                          d.visibleToClient
                            ? "border-[#1E40AF]/40 bg-[#1E40AF]/5 text-[#1E40AF]"
                            : "border-slate-200 text-slate-600"
                        }`}
                      >
                        <Eye className="h-3 w-3" />
                        {d.visibleToClient ? "Liberado" : "Interno"}
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {d.dataUrl && (
                          <a
                            href={d.dataUrl}
                            download={d.name}
                            className="text-xs font-medium text-[#1E40AF] hover:underline"
                          >
                            Baixar
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => deleteDocument(d.id)}
                          className="text-slate-300 hover:text-red-600"
                          aria-label="Excluir documento"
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

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Arquivar documento ou contrato">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            addDocument({
              projectId: form.projectId,
              category: form.category,
              name: form.name,
              fileType: form.fileType,
              sizeLabel: form.sizeLabel,
              uploadedBy: state.company.ownerName,
              uploadedAt: todayISO(),
              version: form.version,
              visibleToClient: form.visibleToClient,
              dataUrl: form.dataUrl || undefined,
              notes: form.notes || undefined,
            });
            setForm({
              projectId: state.projects[0]?.id || "",
              category: "contrato",
              name: "",
              fileType: "PDF",
              sizeLabel: "1,2 MB",
              version: "v1.0",
              visibleToClient: false,
              notes: "",
              dataUrl: "",
            });
            setShowModal(false);
          }}
        >
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-center hover:border-[#1E40AF]">
            <Upload className="h-5 w-5 text-slate-500" />
            <span className="mt-1.5 text-xs font-medium text-slate-700">
              Selecionar arquivo (PDF, imagem, planta ou planilha)
            </span>
            <span className="mt-0.5 text-[11px] text-slate-400">Anexos até 1,2 MB ficam salvos para download direto</span>
            <input type="file" className="hidden" onChange={handleFileChange} />
          </label>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra</label>
              <select value={form.projectId} onChange={(e) => setForm({ ...form, projectId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Categoria</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as DocumentCategory })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {Object.entries(DOCUMENT_CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Nome do arquivo / título</label>
              <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Versão</label>
              <input value={form.version} onChange={(e) => setForm({ ...form, version: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={form.visibleToClient} onChange={(e) => setForm({ ...form, visibleToClient: e.target.checked })} />
            Disponibilizar no Portal do Cliente
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Arquivar</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
