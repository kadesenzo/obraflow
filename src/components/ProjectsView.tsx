import React, { useMemo, useState } from "react";
import { ArrowLeft, Plus, Search, Trash2, Edit3, CheckCircle2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  DOCUMENT_CATEGORY_LABELS,
  formatBRL,
  formatDateBR,
  OS_STATUS_META,
  PROJECT_STATUS_META,
  todayISO,
} from "../lib/format";
import type { Project, ProjectStatus } from "../types";
import { EmptyState, Modal, PageHeader, SafeImage } from "./ui";

type ProjectTab =
  | "visao"
  | "cronograma"
  | "diario"
  | "financeiro"
  | "materiais"
  | "equipe"
  | "fotos"
  | "documentos"
  | "notas_os"
  | "ocorrencias"
  | "relatorios";

const PROJECT_TABS: [ProjectTab, string][] = [
  ["visao", "Visão geral"],
  ["cronograma", "Cronograma"],
  ["diario", "Diário de obra"],
  ["financeiro", "Financeiro"],
  ["materiais", "Materiais"],
  ["equipe", "Equipe"],
  ["fotos", "Fotografias"],
  ["documentos", "Documentos"],
  ["notas_os", "Notas & OS"],
  ["ocorrencias", "Ocorrências"],
  ["relatorios", "Relatórios"],
];

export function ProjectsView() {
  const {
    state,
    selectedProjectId,
    setSelectedProjectId,
    setActiveModule,
    addProject,
    updateProject,
    deleteProject,
    addOccurrence,
    updateOccurrence,
  } = useStore();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("todas");
  const [activeTab, setActiveTab] = useState<ProjectTab>("visao");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [showOccModal, setShowOccModal] = useState(false);

  const [form, setForm] = useState({
    code: "",
    name: "",
    address: "",
    city: "São Paulo, SP",
    clientName: "",
    clientEmail: "",
    engineerName: "Eng. Marcelo Duarte",
    startDate: todayISO(),
    expectedEndDate: "2027-06-30",
    initialBudget: 500000,
    contractValue: 680000,
    status: "planejamento" as ProjectStatus,
    description: "",
  });

  const [occForm, setOccForm] = useState({
    title: "",
    severity: "media" as "baixa" | "media" | "alta" | "critica",
    responsible: "Eng. Marcelo Duarte",
    description: "",
  });

  const selectedProject = useMemo(
    () => state.projects.find((p) => p.id === selectedProjectId) || null,
    [selectedProjectId, state.projects]
  );

  const filteredProjects = useMemo(() => {
    return state.projects.filter((p) => {
      if (statusFilter !== "todas" && p.status !== statusFilter) return false;
      if (!query.trim()) return true;
      const q = query.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.clientName.toLowerCase().includes(q) ||
        p.city.toLowerCase().includes(q)
      );
    });
  }, [query, state.projects, statusFilter]);

  function openCreate() {
    setEditing(null);
    setForm({
      code: `OB-2026-${String(state.projects.length + 1).padStart(2, "0")}`,
      name: "",
      address: "",
      city: "São Paulo, SP",
      clientName: "",
      clientEmail: "",
      engineerName: state.company.ownerName,
      startDate: todayISO(),
      expectedEndDate: "2027-08-30",
      initialBudget: 850000,
      contractValue: 1120000,
      status: "planejamento",
      description: "",
    });
    setShowModal(true);
  }

  function openEdit(p: Project) {
    setEditing(p);
    setForm({
      code: p.code,
      name: p.name,
      address: p.address,
      city: p.city,
      clientName: p.clientName,
      clientEmail: p.clientEmail,
      engineerName: p.engineerName,
      startDate: p.startDate,
      expectedEndDate: p.expectedEndDate,
      initialBudget: p.initialBudget,
      contractValue: p.contractValue,
      status: p.status,
      description: p.description,
    });
    setShowModal(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    if (editing) {
      updateProject(editing.id, form);
    } else {
      addProject({
        ...form,
        progress: 0,
        clientPortalEnabled: true,
        clientVisibleSections: {
          progresso: true,
          fotos: true,
          cronograma: true,
          relatorios: true,
          documentos: true,
          os: true,
          comunicados: true,
        },
      });
    }
    setShowModal(false);
  }

  if (selectedProject) {
    const p = selectedProject;
    const pStages = state.scheduleStages
      .filter((s) => s.projectId === p.id)
      .sort((a, b) => a.order - b.order);
    const pDiary = state.diaryEntries.filter((d) => d.projectId === p.id);
    const pTx = state.transactions.filter((t) => t.projectId === p.id);
    const pReceitas = pTx.filter((t) => t.type === "entrada").reduce((s, t) => s + t.amount, 0);
    const pDespesas = pTx.filter((t) => t.type === "saida").reduce((s, t) => s + t.amount, 0);
    const pOs = state.workOrders.filter((w) => w.projectId === p.id);
    const pMovs = state.materialMovements.filter((m) => m.projectId === p.id);
    const pDocs = state.documents.filter((d) => d.projectId === p.id);
    const pTeam = state.employees.filter((e) => e.allocatedProjectIds.includes(p.id));
    const pOcc = state.occurrences.filter((o) => o.projectId === p.id);
    const pPhotos = pDiary.flatMap((d) =>
      d.media.filter((m) => m.type === "foto").map((m) => ({ ...m, date: d.date, diaryTitle: d.title }))
    );
    const st = PROJECT_STATUS_META[p.status];

    return (
      <div className="animate-view-enter">
        <button
          type="button"
          onClick={() => setSelectedProjectId(null)}
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para todas as obras
        </button>

        {/* Project Workspace Hero */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            <div className="aspect-[16/9] lg:aspect-auto lg:col-span-4 bg-slate-100">
              <SafeImage
                src={p.imageUrl}
                alt={p.name}
                fallbackTitle={p.name}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="p-6 lg:col-span-8 flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">{p.code}</span>
                    <span className="mx-1.5">·</span>
                    <span className={`font-medium ${st.color}`}>{st.label}</span>
                    <span className="mx-1.5">·</span>
                    <span>{p.city}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveModule("portal")}
                      className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Abrir portal do cliente
                    </button>
                  </div>
                </div>
                <h1 className="mt-2 text-2xl font-bold text-slate-900">{p.name}</h1>
                <p className="mt-1 text-sm text-slate-600">{p.description || p.address}</p>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-4">
                <div>
                  <div className="text-xs text-slate-500">Orçamento inicial</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatBRL(p.initialBudget)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Valor contratado</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#15803D]">
                    {formatBRL(p.contractValue)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Previsão de conclusão</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatDateBR(p.expectedEndDate)}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Progresso físico</div>
                  <div className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-[#1E40AF]">
                    {p.progress}%
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Tabs inside Project Workspace */}
          <div className="flex overflow-x-auto border-t border-slate-200 bg-slate-50 px-3">
            {PROJECT_TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`border-b-2 px-3.5 py-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  activeTab === id
                    ? "border-[#1E40AF] text-[#1E40AF] bg-white"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Contents */}
        <div className="mt-6">
          {activeTab === "visao" && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-2">
                <h2 className="text-base font-semibold text-slate-900">Dados cadastrais da obra</h2>
                <dl className="mt-4 grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-slate-500">Endereço</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">{p.address}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Cliente responsável</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">{p.clientName}</dd>
                    <dd className="text-xs text-slate-500">{p.clientEmail}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Engenheiro responsável</dt>
                    <dd className="mt-0.5 font-medium text-slate-900">{p.engineerName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Data de início</dt>
                    <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                      {formatDateBR(p.startDate)}
                    </dd>
                  </div>
                </dl>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-base font-semibold text-slate-900">Resumo executivo</h2>
                <div className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Diários registrados</span>
                    <span className="font-mono font-medium tabular-nums">{pDiary.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Entradas lançadas</span>
                    <span className="font-mono font-medium text-[#15803D] tabular-nums">
                      {formatBRL(pReceitas)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Saídas lançadas</span>
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {formatBRL(pDespesas)}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">OS / Notas vinculadas</span>
                    <span className="font-mono font-medium tabular-nums">{pOs.length}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Ocorrências abertas</span>
                    <span className="font-mono font-medium text-[#B91C1C] tabular-nums">
                      {pOcc.filter((o) => o.status !== "resolvida").length}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "cronograma" && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-base font-semibold text-slate-900">Etapas do cronograma</h2>
                <button
                  type="button"
                  onClick={() => setActiveModule("cronograma")}
                  className="text-xs font-medium text-[#1E40AF] hover:underline"
                >
                  Editar no módulo Gantt completo
                </button>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Etapa</th>
                    <th className="px-4 py-2.5 font-medium">Responsável</th>
                    <th className="px-4 py-2.5 font-medium">Prazo previsto</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Conclusão</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pStages.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3 font-medium text-slate-900">
                        {s.order}. {s.name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{s.responsible}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {formatDateBR(s.plannedStart)} — {formatDateBR(s.plannedEnd)}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-700">
                        {s.status === "concluida"
                          ? "Concluída"
                          : s.status === "atrasada"
                            ? "Atrasada"
                            : s.status === "em_andamento"
                              ? "Em andamento"
                              : "Não iniciada"}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{s.progress}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "diario" && (
            <div className="space-y-3">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setActiveModule("diario")}
                  className="rounded-md bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  Abrir Diário Inteligente
                </button>
              </div>
              {pDiary.length === 0 ? (
                <EmptyState title="Sem registros de diário" description="Adicione o primeiro relato desta obra no módulo Diário Inteligente." />
              ) : (
                pDiary.map((d) => (
                  <div key={d.id} className="rounded-lg border border-slate-200 bg-white p-5">
                    <div className="text-xs text-slate-500">
                      <span className="font-mono">{formatDateBR(d.date)}</span> · {d.responsible} ·{" "}
                      <span className="font-medium text-slate-800">{d.status}</span>
                    </div>
                    <h3 className="mt-1 font-semibold text-slate-900">{d.title}</h3>
                    <p className="mt-1.5 text-sm text-slate-600">{d.observations || d.rawText}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "financeiro" && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-base font-semibold text-slate-900">Movimentações da obra</h2>
                <button
                  type="button"
                  onClick={() => setActiveModule("financeiro")}
                  className="text-xs font-medium text-[#1E40AF] hover:underline"
                >
                  Lançar no Financeiro
                </button>
              </div>
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Descrição</th>
                    <th className="px-4 py-2.5 font-medium">Tipo</th>
                    <th className="px-4 py-2.5 font-medium">Vencimento</th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-5 py-2.5 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pTx.map((t) => (
                    <tr key={t.id}>
                      <td className="px-5 py-3 font-medium text-slate-900">{t.description}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {t.type === "entrada" ? "Entrada" : "Saída"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatDateBR(t.dueDate)}</td>
                      <td className="px-4 py-3 text-xs capitalize text-slate-700">{t.status}</td>
                      <td
                        className={`px-5 py-3 text-right font-mono font-medium tabular-nums ${
                          t.type === "entrada" ? "text-[#15803D]" : "text-slate-900"
                        }`}
                      >
                        {t.type === "entrada" ? "+" : "-"} {formatBRL(t.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === "materiais" && (
            <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
                <h2 className="text-base font-semibold text-slate-900">Movimentações nesta obra</h2>
                <button
                  type="button"
                  onClick={() => setActiveModule("materiais")}
                  className="text-xs font-medium text-[#1E40AF] hover:underline"
                >
                  Gerenciar estoque
                </button>
              </div>
              {pMovs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">Nenhuma movimentação vinculada.</div>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="px-5 py-2.5 font-medium">Material</th>
                      <th className="px-4 py-2.5 font-medium">Movimento</th>
                      <th className="px-4 py-2.5 font-medium">Data</th>
                      <th className="px-5 py-2.5 text-right font-medium">Qtd</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pMovs.map((m) => {
                      const mat = state.materials.find((x) => x.id === m.materialId);
                      return (
                        <tr key={m.id}>
                          <td className="px-5 py-3 font-medium text-slate-900">{mat?.name || "Material"}</td>
                          <td className="px-4 py-3 text-xs capitalize">{m.type}</td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums">{formatDateBR(m.date)}</td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums">
                            {m.qty} {mat?.unit}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {activeTab === "equipe" && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {pTeam.length === 0 ? (
                <div className="md:col-span-3">
                  <EmptyState title="Sem profissionais alocados" description="Aloque engenheiros, mestres ou equipes no módulo Equipes." actionLabel="Ir para Equipes" onAction={() => setActiveModule("equipes")} />
                </div>
              ) : (
                pTeam.map((e) => (
                  <div key={e.id} className="rounded-lg border border-slate-200 bg-white p-4">
                    <div className="font-semibold text-slate-900">{e.name}</div>
                    <div className="text-xs text-slate-500">{e.roleTitle} · {e.team}</div>
                    <div className="mt-2 font-mono text-xs text-slate-600">{e.phone}</div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "fotos" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pPhotos.length === 0 && !p.imageUrl ? (
                <div className="sm:col-span-3">
                  <EmptyState title="Galeria vazia" description="Envie fotos no Diário de Obra para acompanhar a evolução visual." />
                </div>
              ) : (
                <>
                  {p.imageUrl && (
                    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <div className="aspect-[4/3] bg-slate-100">
                        <SafeImage src={p.imageUrl} alt={p.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="p-3 text-xs text-slate-600">Foto de capa · {p.code}</div>
                    </div>
                  )}
                  {pPhotos.map((ph) => (
                    <div key={ph.id} className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                      <div className="aspect-[4/3] bg-slate-100">
                        <SafeImage src={ph.url} alt={ph.name} className="h-full w-full object-cover" />
                      </div>
                      <div className="p-3">
                        <div className="text-xs font-medium text-slate-900 truncate">{ph.diaryTitle}</div>
                        <div className="text-xs text-slate-500">{formatDateBR(ph.date)} · {ph.name}</div>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          )}

          {activeTab === "documentos" && (
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
              {pDocs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">Nenhum documento arquivado nesta obra.</div>
              ) : (
                pDocs.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <div className="font-medium text-slate-900 text-sm">{d.name}</div>
                      <div className="text-xs text-slate-500">
                        {DOCUMENT_CATEGORY_LABELS[d.category]} · {d.version} · {d.sizeLabel} · {formatDateBR(d.uploadedAt)}
                      </div>
                    </div>
                    <span className="text-xs text-slate-500">
                      {d.visibleToClient ? "Visível ao cliente" : "Interno"}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "notas_os" && (
            <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
              <div className="flex items-center justify-between px-5 py-3.5">
                <h2 className="text-base font-semibold text-slate-900">Notas e Ordens de Serviço</h2>
                <button
                  type="button"
                  onClick={() => setActiveModule("notas_os")}
                  className="text-xs font-medium text-[#1E40AF] hover:underline"
                >
                  Emitir ou imprimir OS
                </button>
              </div>
              {pOs.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">Nenhuma OS vinculada.</div>
              ) : (
                pOs.map((w) => (
                  <div key={w.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <div>
                      <div className="font-mono text-xs text-slate-500">{w.number}</div>
                      <div className="text-sm font-medium text-slate-900">{w.title}</div>
                    </div>
                    <span className={`text-xs font-medium ${OS_STATUS_META[w.status].color}`}>
                      {OS_STATUS_META[w.status].label}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "ocorrencias" && (
            <div className="space-y-4">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowOccModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Registrar ocorrência
                </button>
              </div>
              {pOcc.length === 0 ? (
                <EmptyState title="Sem ocorrências" description="Registre imprevistos técnicos, atrasos ou apontamentos de campo." />
              ) : (
                pOcc.map((o) => (
                  <div key={o.id} className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-5 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="text-xs text-slate-500">
                        <span className="font-medium text-slate-800 capitalize">{o.severity}</span> ·{" "}
                        {formatDateBR(o.date)} · {o.responsible}
                      </div>
                      <h3 className="mt-1 font-semibold text-slate-900">{o.title}</h3>
                      <p className="mt-1 text-sm text-slate-600">{o.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {o.status !== "resolvida" ? (
                        <button
                          type="button"
                          onClick={() => updateOccurrence(o.id, { status: "resolvida" })}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-3 py-1.5 text-xs font-medium text-[#15803D] hover:bg-emerald-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Marcar resolvida
                        </button>
                      ) : (
                        <span className="text-xs font-medium text-[#15803D]">Resolvida</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === "relatorios" && (
            <EmptyState
              title="Relatórios completos da obra"
              description="Gere relatórios executivos, financeiros, diários, fotográficos ou de cronograma prontos para impressão/PDF."
              actionLabel="Abrir Central de Relatórios"
              onAction={() => setActiveModule("relatorios")}
            />
          )}
        </div>

        <Modal
          open={showOccModal}
          onClose={() => setShowOccModal(false)}
          title="Nova ocorrência"
          subtitle={p.name}
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (!occForm.title.trim()) return;
              addOccurrence({
                projectId: p.id,
                title: occForm.title,
                severity: occForm.severity,
                status: "aberta",
                date: todayISO(),
                responsible: occForm.responsible,
                description: occForm.description,
              });
              setOccForm({ title: "", severity: "media", responsible: p.engineerName, description: "" });
              setShowOccModal(false);
            }}
          >
            <div>
              <label className="block text-xs font-medium text-slate-700">Título</label>
              <input
                required
                value={occForm.title}
                onChange={(e) => setOccForm({ ...occForm, title: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Severidade</label>
                <select
                  value={occForm.severity}
                  onChange={(e) => setOccForm({ ...occForm, severity: e.target.value as any })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="baixa">Baixa</option>
                  <option value="media">Média</option>
                  <option value="alta">Alta</option>
                  <option value="critica">Crítica</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Responsável</label>
                <input
                  value={occForm.responsible}
                  onChange={(e) => setOccForm({ ...occForm, responsible: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Descrição detalhada</label>
              <textarea
                rows={3}
                value={occForm.description}
                onChange={(e) => setOccForm({ ...occForm, description: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowOccModal(false)}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
              >
                Salvar ocorrência
              </button>
            </div>
          </form>
        </Modal>

        <ProjectModal
          open={showModal}
          onClose={() => setShowModal(false)}
          editing={editing}
          form={form}
          setForm={setForm}
          onSubmit={handleSave}
        />
      </div>
    );
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Gestão de Obras"
        description="Cada obra possui ambiente próprio com cronograma, diário, financeiro, materiais, equipe, fotos, documentos, notas e OS."
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Nova obra
          </button>
        }
      />

      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por obra, código, cliente ou cidade..."
            className="h-9 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm focus:border-[#1E40AF] focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-md border border-slate-200 bg-white p-0.5">
          {(
            [
              ["todas", "Todas"],
              ["andamento", "Em andamento"],
              ["atrasada", "Atrasadas"],
              ["concluida", "Concluídas"],
              ["planejamento", "Planejamento"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setStatusFilter(k)}
              className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap ${
                statusFilter === k ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <EmptyState
          title="Nenhuma obra encontrada"
          description="Ajuste os filtros ou cadastre uma nova obra para iniciar o acompanhamento completo."
          actionLabel="Cadastrar obra"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredProjects.map((p) => {
            const st = PROJECT_STATUS_META[p.status];
            return (
              <div
                key={p.id}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-slate-400"
              >
                <div className="grid grid-cols-1 sm:grid-cols-12">
                  <div
                    onClick={() => {
                      setSelectedProjectId(p.id);
                      setActiveTab("visao");
                    }}
                    className="aspect-[16/9] cursor-pointer sm:aspect-auto sm:col-span-5 bg-slate-100"
                  >
                    <SafeImage
                      src={p.imageUrl}
                      alt={p.name}
                      fallbackTitle={p.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-between p-5 sm:col-span-7">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-mono">{p.code}</span>
                        <span className={`font-medium ${st.color}`}>{st.label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setActiveTab("visao");
                        }}
                        className="mt-1 text-left text-lg font-semibold text-slate-900 hover:text-[#1E40AF]"
                      >
                        {p.name}
                      </button>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {p.clientName} · {p.city}
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-slate-500">Contrato {formatBRL(p.contractValue)}</span>
                        <span className="font-mono font-semibold text-slate-900">{p.progress}%</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${
                            p.status === "concluida"
                              ? "bg-[#15803D]"
                              : p.status === "atrasada"
                                ? "bg-[#B91C1C]"
                                : "bg-[#1E40AF]"
                          }`}
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(p.id);
                            setActiveTab("visao");
                          }}
                          className="text-xs font-semibold text-[#1E40AF] hover:underline"
                        >
                          Abrir ambiente da obra
                        </button>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            aria-label="Editar obra"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteProject(p.id)}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                            aria-label="Excluir obra"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProjectModal
        open={showModal}
        onClose={() => setShowModal(false)}
        editing={editing}
        form={form}
        setForm={setForm}
        onSubmit={handleSave}
      />
    </div>
  );
}

function ProjectModal({
  open,
  onClose,
  editing,
  form,
  setForm,
  onSubmit,
}: {
  open: boolean;
  onClose: () => void;
  editing: Project | null;
  form: any;
  setForm: (f: any) => void;
  onSubmit: (e: React.FormEvent) => void;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? "Editar obra" : "Cadastrar nova obra"}
      subtitle="As 9 etapas padrão do cronograma são geradas automaticamente para novas obras."
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Código</label>
            <input
              required
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Nome da obra</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: Residencial Bela Vista"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Endereço</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Cidade / UF</label>
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Cliente</label>
            <input
              required
              value={form.clientName}
              onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">E-mail do cliente</label>
            <input
              type="email"
              value={form.clientEmail}
              onChange={(e) => setForm({ ...form, clientEmail: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Engenheiro responsável</label>
            <input
              value={form.engineerName}
              onChange={(e) => setForm({ ...form, engineerName: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-700">Início</label>
            <input
              type="date"
              value={form.startDate}
              onChange={(e) => setForm({ ...form, startDate: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Previsão</label>
            <input
              type="date"
              value={form.expectedEndDate}
              onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Orçamento inicial</label>
            <input
              type="number"
              value={form.initialBudget}
              onChange={(e) => setForm({ ...form, initialBudget: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Valor contratado</label>
            <input
              type="number"
              value={form.contractValue}
              onChange={(e) => setForm({ ...form, contractValue: Number(e.target.value) })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="planejamento">Planejamento</option>
              <option value="andamento">Em andamento</option>
              <option value="atrasada">Atrasada</option>
              <option value="pausada">Pausada</option>
              <option value="concluida">Concluída</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700">Escopo resumido</label>
            <input
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Tipo de obra, área construída e detalhes principais"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            {editing ? "Salvar alterações" : "Criar obra"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
