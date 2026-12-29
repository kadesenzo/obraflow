import { useMemo, useState } from "react";
import { Printer, Bot, Loader2, Save, Download, Eye } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { askAiAgent } from "../lib/ai";
import {
  buildAiContext,
  downloadCSV,
  formatBRL,
  formatDateBR,
  PROJECT_STATUS_META,
  todayISO,
} from "../lib/format";
import type { SavedReport } from "../types";
import { EmptyState, PageHeader, SafeImage } from "./ui";

const REPORT_TYPES: { id: SavedReport["type"]; label: string; desc: string }[] = [
  { id: "executivo", label: "Executivo", desc: "Resumo para proprietários e investidores" },
  { id: "gerencial", label: "Gerencial", desc: "Situação geral e indicadores da obra" },
  { id: "diario", label: "Diário de obra", desc: "Atividades registradas por data" },
  { id: "financeiro", label: "Financeiro", desc: "Entradas, saídas e resultados" },
  { id: "cronograma", label: "Cronograma", desc: "Planejado x realizado por etapa" },
  { id: "materiais", label: "Materiais", desc: "Estoque, alertas e movimentações" },
  { id: "equipe", label: "Equipe", desc: "Alocação, horas e custo estimado" },
  { id: "fotografico", label: "Fotográfico", desc: "Evolução visual da obra" },
];

export function ReportsView() {
  const { state, addSavedReport, updateSavedReport, setActiveModule, notify } = useStore();
  const [reportType, setReportType] = useState<SavedReport["type"]>("executivo");
  const [projectId, setProjectId] = useState(state.projects[0]?.id || "");
  const [aiSummary, setAiSummary] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  const project = state.projects.find((p) => p.id === projectId) || state.projects[0];
  const pStages = useMemo(
    () =>
      state.scheduleStages
        .filter((s) => s.projectId === projectId)
        .sort((a, b) => a.order - b.order),
    [projectId, state.scheduleStages]
  );
  const pDiary = state.diaryEntries.filter((d) => d.projectId === projectId);
  const pTx = state.transactions.filter((t) => t.projectId === projectId);
  const pMovs = state.materialMovements.filter((m) => m.projectId === projectId);
  const pLogs = state.timeLogs.filter((l) => l.projectId === projectId);
  const pPhotos = pDiary.flatMap((d) =>
    d.media.filter((m) => m.type === "foto").map((m) => ({ ...m, date: d.date, title: d.title }))
  );

  const paidIn = pTx.filter((t) => t.type === "entrada" && t.status === "pago").reduce((s, t) => s + t.amount, 0);
  const paidOut = pTx.filter((t) => t.type === "saida" && t.status === "pago").reduce((s, t) => s + t.amount, 0);

  async function generateAiSummary() {
    setAiLoading(true);
    try {
      const label = REPORT_TYPES.find((r) => r.id === reportType)?.label || reportType;
      const text = await askAiAgent({
        agent: "relatorios",
        prompt: `Escreva uma síntese executiva de 1 a 2 parágrafos para o relatório "${label}" da obra "${project?.name}". Use exclusivamente os números e fatos reais do contexto.`,
        context: buildAiContext(state, projectId),
      });
      setAiSummary(text);
      notify("Síntese executiva gerada pela IA.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erro ao gerar síntese.", "error");
    } finally {
      setAiLoading(false);
    }
  }

  function handleSaveReport() {
    const label = REPORT_TYPES.find((r) => r.id === reportType)?.label || reportType;
    addSavedReport({
      type: reportType,
      title: `Relatório ${label} — ${project?.name || "Obra"}`,
      projectId,
      periodLabel: `Emitido em ${formatDateBR(todayISO())}`,
      createdAt: todayISO(),
      summary:
        aiSummary ||
        `Relatório ${label} com evolução de ${project?.progress ?? 0}%, entradas realizadas de ${formatBRL(paidIn)} e saídas de ${formatBRL(paidOut)}.`,
      visibleToClient: reportType === "executivo" || reportType === "fotografico",
    });
  }

  function exportCsvReport() {
    downloadCSV(
      `buildflow-relatorio-${reportType}-${project?.code || "obra"}.csv`,
      ["Etapa", "Responsável", "Início", "Término", "Status", "Progresso %"],
      pStages.map((s) => [s.name, s.responsible, formatDateBR(s.plannedStart), formatDateBR(s.plannedEnd), s.status, s.progress])
    );
    notify("Dados exportados em CSV.");
  }

  if (!project) {
    return (
      <div className="animate-view-enter">
        <PageHeader
          title="Sistema de Relatórios"
          description="Oito modelos prontos para diretoria, clientes e investidores com exportação em PDF/impressão, CSV e resumo por IA."
        />
        <EmptyState
          title="Nenhuma obra cadastrada"
          description="Cadastre sua primeira obra para gerar relatórios executivos, financeiros, fotográficos e de cronograma."
          actionLabel="Cadastrar primeira obra"
          onAction={() => setActiveModule("obras")}
        />
      </div>
    );
  }

  return (
    <div className="animate-view-enter">
      <div className="no-print">
        <PageHeader
          title="Sistema de Relatórios"
          description="Oito modelos prontos para diretoria, clientes e investidores com exportação em PDF/impressão, CSV e resumo por IA."
          actions={
            <>
              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setAiSummary("");
                }}
                className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
              >
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={generateAiSummary}
                disabled={aiLoading}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5 text-[#1E40AF]" />}
                Resumo IA
              </button>
              <button
                type="button"
                onClick={exportCsvReport}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
              <button
                type="button"
                onClick={handleSaveReport}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <Save className="h-3.5 w-3.5" />
                Salvar
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
              >
                <Printer className="h-4 w-4" />
                Exportar PDF
              </button>
            </>
          }
        />

        <div className="mb-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-8">
          {REPORT_TYPES.map((rt) => (
            <button
              key={rt.id}
              type="button"
              onClick={() => setReportType(rt.id)}
              className={`rounded-md border px-3 py-2 text-left transition-colors ${
                reportType === rt.id
                  ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
              }`}
            >
              <div className="text-xs font-semibold truncate">{rt.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Printable A4 Sheet */}
      <div className="mx-auto max-w-4xl rounded-lg border border-slate-200 bg-white p-8 shadow-sm print-full">
        <div className="flex items-start justify-between border-b border-slate-300 pb-5">
          <div>
            <div className="font-mono text-xs text-slate-500">
              {state.company.name} · CNPJ {state.company.cnpj}
            </div>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Relatório {REPORT_TYPES.find((r) => r.id === reportType)?.label}
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {project?.code} — {project?.name} ({project?.city})
            </p>
          </div>
          <div className="text-right text-xs text-slate-500 font-mono tabular-nums">
            <div>Emissão: {formatDateBR(todayISO())}</div>
            <div>Status: {project ? PROJECT_STATUS_META[project.status].label : "—"}</div>
            <div>Avanço: {project?.progress ?? 0}%</div>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="mt-5 grid grid-cols-2 gap-4 rounded-md bg-slate-50 p-4 sm:grid-cols-4 text-xs">
          <div>
            <div className="text-slate-500">Cliente</div>
            <div className="mt-0.5 font-semibold text-slate-900">{project?.clientName}</div>
          </div>
          <div>
            <div className="text-slate-500">Orçamento inicial</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {formatBRL(project?.initialBudget || 0)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Recebido / Pago</div>
            <div className="mt-0.5 font-mono font-semibold text-[#15803D] tabular-nums">
              {formatBRL(paidIn)} / {formatBRL(paidOut)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Previsão de entrega</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {formatDateBR(project?.expectedEndDate)}
            </div>
          </div>
        </div>

        {aiSummary && (
          <div className="mt-5 border-t border-slate-200 pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Síntese executiva
            </h3>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-slate-800">
              {aiSummary}
            </p>
          </div>
        )}

        {/* Dynamic Body per Report Type */}
        <div className="mt-6 space-y-6">
          {(reportType === "executivo" || reportType === "gerencial" || reportType === "cronograma") && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Andamento do cronograma</h3>
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Etapa</th>
                    <th className="px-3 py-2 font-medium">Previsto</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 text-right font-medium">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pStages.map((s) => (
                    <tr key={s.id}>
                      <td className="px-3 py-2 font-medium text-slate-800">{s.order}. {s.name}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{formatDateBR(s.plannedStart)} — {formatDateBR(s.plannedEnd)}</td>
                      <td className="px-3 py-2 capitalize">{s.status.replace("_", " ")}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums">{s.progress}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(reportType === "executivo" || reportType === "gerencial" || reportType === "financeiro") && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Demonstrativo financeiro da obra</h3>
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Descrição</th>
                    <th className="px-3 py-2 font-medium">Vencimento</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                    <th className="px-3 py-2 text-right font-medium">Valor</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pTx.map((t) => (
                    <tr key={t.id}>
                      <td className="px-3 py-2 text-slate-800">{t.description}</td>
                      <td className="px-3 py-2 font-mono tabular-nums">{formatDateBR(t.dueDate)}</td>
                      <td className="px-3 py-2 capitalize">{t.status}</td>
                      <td className={`px-3 py-2 text-right font-mono tabular-nums ${t.type === "entrada" ? "text-[#15803D]" : "text-slate-900"}`}>
                        {t.type === "entrada" ? "+" : "-"} {formatBRL(t.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(reportType === "diario" || reportType === "gerencial") && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Registros de diário</h3>
              <div className="space-y-3">
                {pDiary.map((d) => (
                  <div key={d.id} className="rounded border border-slate-200 p-3 text-xs">
                    <div className="font-semibold text-slate-900">
                      {formatDateBR(d.date)} — {d.title}
                    </div>
                    <div className="mt-1 text-slate-600">{d.activities.join(" · ")}</div>
                    <div className="mt-1 text-slate-500">Equipe: {d.teamCount} · Clima: {d.weather}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {reportType === "materiais" && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Movimentações de materiais</h3>
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Data</th>
                    <th className="px-3 py-2 font-medium">Material</th>
                    <th className="px-3 py-2 font-medium">Tipo</th>
                    <th className="px-3 py-2 text-right font-medium">Qtd</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pMovs.map((m) => {
                    const mat = state.materials.find((x) => x.id === m.materialId);
                    return (
                      <tr key={m.id}>
                        <td className="px-3 py-2 font-mono">{formatDateBR(m.date)}</td>
                        <td className="px-3 py-2">{mat?.name}</td>
                        <td className="px-3 py-2 capitalize">{m.type}</td>
                        <td className="px-3 py-2 text-right font-mono">{m.qty} {mat?.unit}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {reportType === "equipe" && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Apontamento de equipe</h3>
              <table className="w-full text-left text-xs border border-slate-200">
                <thead className="bg-slate-50 text-slate-500">
                  <tr>
                    <th className="px-3 py-2 font-medium">Data</th>
                    <th className="px-3 py-2 font-medium">Profissional</th>
                    <th className="px-3 py-2 font-medium">Atividade</th>
                    <th className="px-3 py-2 text-right font-medium">Horas</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-3 py-2 font-mono">{formatDateBR(l.date)}</td>
                      <td className="px-3 py-2">{state.employees.find((e) => e.id === l.employeeId)?.name}</td>
                      <td className="px-3 py-2">{l.activity}</td>
                      <td className="px-3 py-2 text-right font-mono">{l.hours}h</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(reportType === "fotografico" || reportType === "executivo") && (
            <div className="print-break-inside-avoid">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Evolução fotográfica</h3>
              <div className="grid grid-cols-2 gap-4">
                {project?.imageUrl && (
                  <div className="overflow-hidden rounded border border-slate-200">
                    <SafeImage src={project.imageUrl} alt={project.name} className="aspect-[16/9] w-full object-cover" />
                    <div className="p-2 text-[11px] text-slate-600">Visão geral — {project.name}</div>
                  </div>
                )}
                {pPhotos.map((ph) => (
                  <div key={ph.id} className="overflow-hidden rounded border border-slate-200">
                    <SafeImage src={ph.url} alt={ph.name} className="aspect-[16/9] w-full object-cover" />
                    <div className="p-2 text-[11px] text-slate-600">{formatDateBR(ph.date)} — {ph.title}</div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Saved reports history */}
      <div className="mt-6 rounded-lg border border-slate-200 bg-white no-print">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Relatórios salvos</h3>
        </div>
        <div className="divide-y divide-slate-100">
          {state.savedReports.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs">
              <div>
                <div className="font-semibold text-slate-900">{r.title}</div>
                <div className="text-slate-500">{r.periodLabel} · {r.summary.slice(0, 90)}...</div>
              </div>
              <button
                type="button"
                onClick={() => updateSavedReport(r.id, { visibleToClient: !r.visibleToClient })}
                className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 font-medium ${
                  r.visibleToClient
                    ? "border-[#1E40AF]/40 bg-[#1E40AF]/5 text-[#1E40AF]"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                <Eye className="h-3 w-3" />
                {r.visibleToClient ? "Liberado ao cliente" : "Interno"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
