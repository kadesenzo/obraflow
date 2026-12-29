import React, { useMemo, useState } from "react";
import { Plus, Bot, Loader2, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { askAiAgent } from "../lib/ai";
import { buildAiContext, formatDateBR, todayISO } from "../lib/format";
import { EmptyState, Modal, PageHeader } from "./ui";

const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function getMonthFraction(dateStr: string): number {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return 0;
  const m = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  const d = Math.max(1, Math.min(31, Number(parts[2])));
  return m + (d - 1) / 31;
}

export function ScheduleView() {
  const { state, addStage, updateStage, deleteStage, setActiveModule, notify } = useStore();
  const [projectId, setProjectId] = useState(state.projects[0]?.id || "");
  const [viewMode, setViewMode] = useState<"gantt" | "calendario">("gantt");
  const [showAdd, setShowAdd] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    responsible: state.company.ownerName,
    plannedStart: todayISO(),
    plannedEnd: "2027-02-28",
    dependencyId: "",
  });

  const project = state.projects.find((p) => p.id === projectId) || state.projects[0];
  const activeProjectId = project?.id || "";
  const stages = useMemo(
    () =>
      state.scheduleStages
        .filter((s) => s.projectId === activeProjectId)
        .sort((a, b) => a.order - b.order),
    [activeProjectId, state.scheduleStages]
  );

  const lateCount = stages.filter((s) => s.status === "atrasada").length;

  async function runScheduleAnalysis() {
    if (!project) return;
    setAiLoading(true);
    setAiReport(null);
    try {
      const text = await askAiAgent({
        agent: "cronograma",
        prompt: `Analise o cronograma da obra "${project.name}". Identifique possíveis divergências entre planejado e realizado, gargalos nas dependências e sugira ações objetivas de recuperação de prazo.`,
        context: buildAiContext(state, activeProjectId),
      });
      setAiReport(text);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao analisar cronograma.", "error");
    } finally {
      setAiLoading(false);
    }
  }

  if (!project) {
    return (
      <div className="animate-view-enter">
        <PageHeader
          title="Cronograma Inteligente"
          description="Gráfico de Gantt, calendário de etapas, dependências, percentual de conclusão e detecção de atrasos com IA."
        />
        <EmptyState
          title="Nenhuma obra cadastrada"
          description="Ao cadastrar uma obra, as 9 etapas padrão do cronograma são criadas automaticamente."
          actionLabel="Cadastrar primeira obra"
          onAction={() => setActiveModule("obras")}
        />
      </div>
    );
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Cronograma Inteligente"
        description="Gráfico de Gantt, calendário de etapas, dependências, percentual de conclusão e detecção de atrasos com IA."
        actions={
          <>
            <select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setAiReport(null);
              }}
              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
            <div className="flex rounded-md border border-slate-300 bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("gantt")}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  viewMode === "gantt" ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                Gantt
              </button>
              <button
                type="button"
                onClick={() => setViewMode("calendario")}
                className={`rounded px-3 py-1 text-xs font-medium ${
                  viewMode === "calendario" ? "bg-slate-900 text-white" : "text-slate-600"
                }`}
              >
                Calendário
              </button>
            </div>
            <button
              type="button"
              onClick={runScheduleAnalysis}
              disabled={aiLoading}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5 text-[#1E40AF]" />}
              Analisar atrasos
            </button>
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Nova etapa
            </button>
          </>
        }
      />

      {/* Summary Bar */}
      <div className="mb-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Progresso geral</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#1E40AF] tabular-nums">
            {project?.progress ?? 0}%
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Etapas concluídas</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {stages.filter((s) => s.status === "concluida").length}/{stages.length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Em andamento</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stages.filter((s) => s.status === "em_andamento").length}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Alertas de atraso</div>
          <div className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${lateCount > 0 ? "text-[#B91C1C]" : "text-slate-900"}`}>
            {lateCount}
          </div>
        </div>
      </div>

      {aiReport && (
        <div className="mb-5 rounded-lg border border-[#1E40AF]/25 bg-[#1E40AF]/[0.03] p-5">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-900">Análise do Agente de Cronograma</span>
            <button type="button" onClick={() => setAiReport(null)} className="text-xs text-slate-500 hover:text-slate-900">
              Fechar
            </button>
          </div>
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">{aiReport}</div>
        </div>
      )}

      {stages.length === 0 ? (
        <EmptyState
          title="Nenhuma etapa cadastrada"
          description="Adicione etapas para visualizar o gráfico de Gantt e o calendário da obra."
          actionLabel="Adicionar etapa"
          onAction={() => setShowAdd(true)}
        />
      ) : viewMode === "gantt" ? (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <div className="min-w-[920px]">
            {/* Timeline header */}
            <div className="grid grid-cols-12 border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
              <div className="col-span-4 px-4 py-2.5">Etapa / Responsável / Dependência</div>
              <div className="col-span-6 grid grid-cols-12 border-l border-slate-200">
                {MONTHS.map((m) => (
                  <div key={m} className="py-2.5 text-center border-r border-slate-100 last:border-r-0">
                    {m}
                  </div>
                ))}
              </div>
              <div className="col-span-2 px-4 py-2.5 text-right border-l border-slate-200">
                Progresso / Status
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {stages.map((s) => {
                const startFrac = getMonthFraction(s.plannedStart);
                const endFrac = Math.max(startFrac + 0.45, getMonthFraction(s.plannedEnd));
                const leftPct = (startFrac / 12) * 100;
                const widthPct = Math.min(100 - leftPct, ((endFrac - startFrac) / 12) * 100);
                const dep = stages.find((x) => x.id === s.dependencyId);
                const barColor =
                  s.status === "concluida"
                    ? "bg-[#15803D]"
                    : s.status === "atrasada"
                      ? "bg-[#B91C1C]"
                      : s.status === "em_andamento"
                        ? "bg-[#1E40AF]"
                        : "bg-slate-400";

                return (
                  <div key={s.id} className="grid grid-cols-12 items-center hover:bg-slate-50/70">
                    <div className="col-span-4 px-4 py-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium text-slate-900">
                          {s.order}. {s.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => deleteStage(s.id)}
                          className="text-slate-300 hover:text-red-600"
                          aria-label="Excluir etapa"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {s.responsible}
                        {dep ? ` · após ${dep.name}` : ""}
                      </div>
                    </div>

                    <div className="col-span-6 relative h-12 border-l border-slate-200 px-1 flex items-center">
                      <div className="pointer-events-none absolute inset-0 grid grid-cols-12">
                        {MONTHS.map((m) => (
                          <div key={m} className="border-r border-slate-100 last:border-r-0" />
                        ))}
                      </div>
                      <div
                        className="relative h-5 rounded bg-slate-200 overflow-hidden"
                        style={{ marginLeft: `${leftPct}%`, width: `${Math.max(5, widthPct)}%` }}
                        title={`${formatDateBR(s.plannedStart)} até ${formatDateBR(s.plannedEnd)} (${s.progress}%)`}
                      >
                        <div className={`h-full ${barColor}`} style={{ width: `${s.progress}%` }} />
                      </div>
                    </div>

                    <div className="col-span-2 border-l border-slate-200 px-3 py-2 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={s.progress}
                          onChange={(e) => updateStage(s.id, { progress: Number(e.target.value) })}
                          className="w-16 accent-[#1E40AF]"
                        />
                        <span className="w-9 font-mono text-xs font-medium tabular-nums text-slate-900">
                          {s.progress}%
                        </span>
                      </div>
                      <select
                        value={s.status}
                        onChange={(e) => updateStage(s.id, { status: e.target.value as any })}
                        className="mt-1 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] text-slate-700"
                      >
                        <option value="nao_iniciada">Não iniciada</option>
                        <option value="em_andamento">Em andamento</option>
                        <option value="atrasada">Atrasada</option>
                        <option value="concluida">Concluída</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MONTHS.map((month, idx) => {
            const monthStages = stages.filter((s) => {
              const sm = Number(s.plannedStart.split("-")[1]) - 1;
              const em = Number(s.plannedEnd.split("-")[1]) - 1;
              return idx >= sm && idx <= em;
            });
            return (
              <div key={month} className="rounded-lg border border-slate-200 bg-white p-4">
                <div className="mb-2 flex items-center justify-between border-b border-slate-100 pb-2">
                  <span className="text-sm font-semibold text-slate-900">{month}</span>
                  <span className="font-mono text-xs text-slate-500">{monthStages.length} etapas</span>
                </div>
                {monthStages.length === 0 ? (
                  <p className="text-xs text-slate-400">Sem atividades previstas</p>
                ) : (
                  <div className="space-y-2">
                    {monthStages.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-xs">
                        <span className="font-medium text-slate-800 truncate pr-2">{s.name}</span>
                        <span
                          className={`font-mono shrink-0 tabular-nums ${
                            s.status === "atrasada"
                              ? "text-[#B91C1C]"
                              : s.status === "concluida"
                                ? "text-[#15803D]"
                                : "text-slate-500"
                          }`}
                        >
                          {s.progress}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Adicionar etapa ao cronograma">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            addStage({
              projectId,
              order: stages.length + 1,
              name: form.name,
              responsible: form.responsible,
              plannedStart: form.plannedStart,
              plannedEnd: form.plannedEnd,
              dependencyId: form.dependencyId || undefined,
              progress: 0,
              status: "nao_iniciada",
            });
            setForm({
              name: "",
              responsible: state.company.ownerName,
              plannedStart: todayISO(),
              plannedEnd: "2027-02-28",
              dependencyId: "",
            });
            setShowAdd(false);
          }}
        >
          <div>
            <label className="block text-xs font-medium text-slate-700">Nome da etapa</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ex: Paisagismo externo"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Início previsto</label>
              <input
                type="date"
                value={form.plannedStart}
                onChange={(e) => setForm({ ...form, plannedStart: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Término previsto</label>
              <input
                type="date"
                value={form.plannedEnd}
                onChange={(e) => setForm({ ...form, plannedEnd: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Responsável</label>
              <input
                value={form.responsible}
                onChange={(e) => setForm({ ...form, responsible: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Depende de</label>
              <select
                value={form.dependencyId}
                onChange={(e) => setForm({ ...form, dependencyId: e.target.value })}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Sem dependência</option>
                {stages.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowAdd(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">
              Cancelar
            </button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">
              Adicionar etapa
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
