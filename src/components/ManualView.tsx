import { Download, CheckCircle2, Circle, ArrowRight } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { downloadBuildFlowManualPdf, MANUAL_SECTIONS } from "../lib/manualPdf";
import type { ModuleId } from "../types";
import { PageHeader } from "./ui";

export function ManualView() {
  const { state, setActiveModule, notify } = useStore();

  const checklist: { label: string; done: boolean; module: ModuleId }[] = [
    { label: "Cadastrar dados da construtora", done: Boolean(state.company.name), module: "configuracoes" },
    { label: "Criar a primeira obra", done: state.projects.length > 0, module: "obras" },
    { label: "Cadastrar equipe / funcionário", done: state.employees.length > 0, module: "equipes" },
    { label: "Cadastrar fornecedor", done: state.suppliers.length > 0, module: "fornecedores" },
    { label: "Cadastrar material no estoque", done: state.materials.length > 0, module: "materiais" },
    { label: "Registrar primeiro diário de obra", done: state.diaryEntries.length > 0, module: "diario" },
    { label: "Emitir primeira Nota ou OS", done: state.workOrders.length > 0, module: "notas_os" },
    { label: "Fazer primeiro lançamento financeiro", done: state.transactions.length > 0, module: "financeiro" },
    { label: "Salvar primeiro relatório", done: state.savedReports.length > 0, module: "relatorios" },
  ];

  const completed = checklist.filter((c) => c.done).length;

  function handleDownload() {
    downloadBuildFlowManualPdf(state.company.name || undefined);
    notify("Manual completo baixado em PDF (Manual-BuildFlow-AI.pdf).");
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Guia de Uso e Manual em PDF"
        description="Passo a passo completo para configurar e operar cada módulo da BuildFlow AI começando do zero."
        actions={
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Baixar Manual em PDF
          </button>
        }
      />

      {/* Interactive Setup Progress */}
      <div className="mb-6 rounded-lg border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Checklist de implantação inicial</h2>
            <p className="text-xs text-slate-500">
              Os itens são marcados automaticamente conforme você cadastra seus dados reais.
            </p>
          </div>
          <span className="font-mono text-sm font-semibold text-[#1E40AF] tabular-nums">
            {completed}/{checklist.length} concluídos
          </span>
        </div>

        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#1E40AF] transition-all duration-300"
            style={{ width: `${Math.round((completed / checklist.length) * 100)}%` }}
          />
        </div>

        <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {checklist.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => setActiveModule(item.module)}
              className="flex items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-2.5 text-left text-xs hover:border-[#1E40AF] transition-colors"
            >
              <span className="flex items-center gap-2 min-w-0">
                {item.done ? (
                  <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
                ) : (
                  <Circle className="h-4 w-4 text-slate-300 shrink-0" />
                )}
                <span className={item.done ? "text-slate-500 line-through truncate" : "font-medium text-slate-800 truncate"}>
                  {item.label}
                </span>
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {/* Full Manual Chapters */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {MANUAL_SECTIONS.map((sec) => (
          <div key={sec.title} className="rounded-lg border border-slate-200 bg-white p-5">
            <h3 className="text-sm font-semibold text-slate-900">{sec.title}</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{sec.intro}</p>
            <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-700">
              {sec.bullets.map((b) => (
                <li key={b}>• {b}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
