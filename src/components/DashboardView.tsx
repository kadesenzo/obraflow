import { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { ArrowRight, Plus, FileText, NotebookPen, Bot } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { formatBRL, formatBRLCompact, formatDateBR, PROJECT_STATUS_META } from "../lib/format";
import { PageHeader, SafeImage } from "./ui";

export function DashboardView() {
  const { state, setActiveModule, openProjectWorkspace } = useStore();
  const [periodFilter, setPeriodFilter] = useState<"todos" | "mes" | "trimestre">("todos");
  const [projectFilter, setProjectFilter] = useState<string>("todas");

  const filteredProjects = useMemo(() => {
    if (projectFilter === "todas") return state.projects;
    return state.projects.filter((p) => p.id === projectFilter);
  }, [projectFilter, state.projects]);

  const filteredTx = useMemo(() => {
    const now = new Date("2026-12-28");
    return state.transactions.filter((t) => {
      if (projectFilter !== "todas" && t.projectId !== projectFilter) return false;
      if (periodFilter === "todos") return true;
      const d = new Date(t.dueDate);
      const diffDays = Math.abs((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
      return periodFilter === "mes" ? diffDays <= 35 : diffDays <= 95;
    });
  }, [periodFilter, projectFilter, state.transactions]);

  const metrics = useMemo(() => {
    const total = filteredProjects.length;
    const andamento = filteredProjects.filter((p) => p.status === "andamento").length;
    const concluidas = filteredProjects.filter((p) => p.status === "concluida").length;
    const atrasadas = filteredProjects.filter((p) => p.status === "atrasada").length;

    const receitas = filteredTx
      .filter((t) => t.type === "entrada" && t.status === "pago")
      .reduce((s, t) => s + t.amount, 0);
    const despesas = filteredTx
      .filter((t) => t.type === "saida" && t.status === "pago")
      .reduce((s, t) => s + t.amount, 0);
    const aReceber = filteredTx
      .filter((t) => t.type === "entrada" && t.status !== "pago")
      .reduce((s, t) => s + t.amount, 0);
    const aPagar = filteredTx
      .filter((t) => t.type === "saida" && t.status !== "pago")
      .reduce((s, t) => s + t.amount, 0);

    return {
      total,
      andamento,
      concluidas,
      atrasadas,
      receitas,
      despesas,
      resultado: receitas - despesas,
      aReceber,
      aPagar,
    };
  }, [filteredProjects, filteredTx]);

  const financialChartData = useMemo(() => {
    return state.projects
      .filter((p) => projectFilter === "todas" || p.id === projectFilter)
      .map((p) => {
        const tx = state.transactions.filter((t) => t.projectId === p.id);
        return {
          name: p.code,
          obra: p.name,
          receitas: tx
            .filter((t) => t.type === "entrada")
            .reduce((s, t) => s + t.amount, 0),
          despesas: tx
            .filter((t) => t.type === "saida")
            .reduce((s, t) => s + t.amount, 0),
        };
      });
  }, [projectFilter, state.projects, state.transactions]);

  const progressChartData = useMemo(
    () =>
      filteredProjects.map((p) => ({
        name: p.code,
        obra: p.name,
        progresso: p.progress,
        status: p.status,
      })),
    [filteredProjects]
  );

  const alerts = useMemo(() => {
    const list: { id: string; category: string; title: string; detail: string; target: () => void; severe: boolean }[] = [];

    const lowStock = state.materials.filter((m) => m.availableQty <= m.minQty);
    lowStock.forEach((m) => {
      list.push({
        id: `stk-${m.id}`,
        category: "Estoque",
        title: `${m.name} abaixo do mínimo`,
        detail: `${m.availableQty} ${m.unit} disponível (mín. ${m.minQty})`,
        target: () => setActiveModule("materiais"),
        severe: m.availableQty <= m.minQty * 0.4,
      });
    });

    state.transactions
      .filter((t) => t.status === "atrasado")
      .forEach((t) => {
        list.push({
          id: `fin-${t.id}`,
          category: "Financeiro",
          title: `Conta atrasada: ${t.description}`,
          detail: `${formatBRL(t.amount)} · venc. ${formatDateBR(t.dueDate)}`,
          target: () => setActiveModule("financeiro"),
          severe: true,
        });
      });

    state.diaryEntries
      .filter((d) => d.status === "revisao")
      .forEach((d) => {
        const proj = state.projects.find((p) => p.id === d.projectId);
        list.push({
          id: `dia-${d.id}`,
          category: "Diário",
          title: `Aguardando aprovação: ${d.title}`,
          detail: `${proj?.name || "Obra"} · ${formatDateBR(d.date)}`,
          target: () => setActiveModule("diario"),
          severe: false,
        });
      });

    state.workOrders
      .filter((w) => w.priority === "urgente" && w.status !== "concluida" && w.status !== "cancelada")
      .forEach((w) => {
        list.push({
          id: `os-${w.id}`,
          category: "Nota / OS",
          title: `${w.number} — ${w.title}`,
          detail: `Prioridade urgente · prazo ${formatDateBR(w.dueDate)}`,
          target: () => setActiveModule("notas_os"),
          severe: true,
        });
      });

    return list.slice(0, 7);
  }, [setActiveModule, state.diaryEntries, state.materials, state.projects, state.transactions, state.workOrders]);

  const recentActivities = useMemo(() => {
    const items: { id: string; date: string; kind: string; title: string; meta: string }[] = [];
    state.diaryEntries.forEach((d) => {
      const p = state.projects.find((x) => x.id === d.projectId);
      items.push({
        id: d.id,
        date: d.date,
        kind: "Diário",
        title: d.title,
        meta: `${p?.code || ""} · ${d.responsible}`,
      });
    });
    state.workOrders.forEach((w) => {
      const p = state.projects.find((x) => x.id === w.projectId);
      items.push({
        id: w.id,
        date: w.createdAt,
        kind: w.type === "nota_fiscal" ? "Nota fiscal" : "OS",
        title: `${w.number} — ${w.title}`,
        meta: `${p?.code || ""} · ${w.responsible}`,
      });
    });
    state.materialMovements.forEach((m) => {
      const mat = state.materials.find((x) => x.id === m.materialId);
      items.push({
        id: m.id,
        date: m.date,
        kind: "Estoque",
        title: `${m.type === "entrada" ? "Entrada" : "Saída"}: ${m.qty} ${mat?.unit || ""} ${mat?.name || ""}`,
        meta: m.responsible,
      });
    });
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 7);
  }, [state.diaryEntries, state.materialMovements, state.materials, state.projects, state.workOrders]);

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Painel Executivo"
        description="Acompanhe obras ativas, fluxo financeiro consolidado, pendências de campo e alertas operacionais."
        actions={
          <>
            <select
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-800 focus:border-[#1E40AF] focus:outline-none"
            >
              <option value="todas">Todas as obras</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
            <div className="flex items-center rounded-md border border-slate-300 bg-white p-0.5">
              {(
                [
                  ["todos", "Todo período"],
                  ["trimestre", "90 dias"],
                  ["mes", "30 dias"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriodFilter(key)}
                  className={`rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    periodFilter === key
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setActiveModule("diario")}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              Novo diário
            </button>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Total de obras</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {metrics.total}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            {metrics.andamento} em andamento · {metrics.concluidas} concluídas ·{" "}
            <span className={metrics.atrasadas > 0 ? "text-[#B91C1C] font-medium" : ""}>
              {metrics.atrasadas} atrasadas
            </span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Faturamento recebido</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#15803D] tabular-nums">
            {formatBRLCompact(metrics.receitas)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            A receber: {formatBRL(metrics.aReceber)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Despesas realizadas</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatBRLCompact(metrics.despesas)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
            A pagar: {formatBRL(metrics.aPagar)}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="text-xs font-medium text-slate-500">Resultado financeiro</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              metrics.resultado >= 0 ? "text-[#1E40AF]" : "text-[#B91C1C]"
            }`}
          >
            {formatBRLCompact(metrics.resultado)}
          </div>
          <div className="mt-1.5 text-xs text-slate-500">
            Caixa realizado no período
          </div>
        </div>
      </div>

      {/* Quick Shortcuts */}
      <div className="mt-4 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-4">
        <span className="mr-2 text-xs font-medium text-slate-500">Ações rápidas:</span>
        <button
          type="button"
          onClick={() => setActiveModule("notas_os")}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
        >
          <FileText className="h-3.5 w-3.5 text-slate-500" />
          Nova OS / Nota
        </button>
        <button
          type="button"
          onClick={() => setActiveModule("diario")}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
        >
          <NotebookPen className="h-3.5 w-3.5 text-slate-500" />
          Diário com IA
        </button>
        <button
          type="button"
          onClick={() => setActiveModule("ia")}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
        >
          <Bot className="h-3.5 w-3.5 text-[#1E40AF]" />
          Perguntar ao Assistente IA
        </button>
        <button
          type="button"
          onClick={() => setActiveModule("relatorios")}
          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-slate-400 hover:text-slate-900 transition-colors"
        >
          Gerar relatório PDF
        </button>
      </div>

      {state.projects.length === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            Sua operação começa do zero por aqui
          </h2>
          <p className="mx-auto mt-1.5 max-w-lg text-sm text-slate-500">
            Nenhum dado de demonstração foi carregado. Cadastre sua primeira obra para liberar os
            gráficos financeiros, cronograma Gantt, diário de obra, notas/OS e portal do cliente.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setActiveModule("obras")}
              className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
            >
              Cadastrar primeira obra
            </button>
            <button
              type="button"
              onClick={() => setActiveModule("manual")}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Abrir guia e baixar PDF
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Receitas x Despesas por obra</h2>
              <p className="text-xs text-slate-500">Valores consolidados lançados (pagos e pendentes)</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule("financeiro")}
              className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Abrir financeiro
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={financialChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "#475569", fontSize: 12 }} axisLine={{ stroke: "#CBD5E1" }} />
                <YAxis
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(value: unknown) => formatBRL(Number(value))}
                  labelFormatter={(label) => {
                    const found = financialChartData.find((x) => x.name === label);
                    return found ? `${label} — ${found.obra}` : String(label);
                  }}
                  contentStyle={{
                    borderRadius: 6,
                    border: "1px solid #E2E8F0",
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="receitas" name="Entradas" fill="#1E40AF" radius={[3, 3, 0, 0]} maxBarSize={38} />
                <Bar dataKey="despesas" name="Saídas" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="mb-4 flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Avanço físico</h2>
              <p className="text-xs text-slate-500">Percentual sincronizado ao cronograma</p>
            </div>
            <button
              type="button"
              onClick={() => setActiveModule("cronograma")}
              className="text-xs font-medium text-[#1E40AF] hover:underline whitespace-nowrap"
            >
              Ver Gantt
            </button>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={progressChartData}
                layout="vertical"
                margin={{ top: 4, right: 24, left: 8, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: "#64748B", fontSize: 11 }}
                  axisLine={{ stroke: "#CBD5E1" }}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={82}
                  tick={{ fill: "#334155", fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  formatter={(v: unknown) => [`${v}%`, "Concluído"]}
                  labelFormatter={(label) => {
                    const found = progressChartData.find((x) => x.name === label);
                    return found ? found.obra : String(label);
                  }}
                  contentStyle={{ borderRadius: 6, border: "1px solid #E2E8F0", fontSize: 12 }}
                />
                <Bar dataKey="progresso" radius={[0, 3, 3, 0]} maxBarSize={22}>
                  {progressChartData.map((entry) => (
                    <Cell
                      key={entry.name}
                      fill={
                        entry.status === "concluida"
                          ? "#15803D"
                          : entry.status === "atrasada"
                            ? "#B91C1C"
                            : "#1E40AF"
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Portfolio Strip */}
      <div className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Obras em acompanhamento</h2>
          <button
            type="button"
            onClick={() => setActiveModule("obras")}
            className="inline-flex items-center gap-1 text-xs font-medium text-[#1E40AF] hover:underline"
          >
            Gerenciar todas <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {filteredProjects.map((p) => {
            const st = PROJECT_STATUS_META[p.status];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => openProjectWorkspace(p.id)}
                className="group overflow-hidden rounded-lg border border-slate-200 bg-white text-left hover:border-slate-400 transition-colors"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-slate-100">
                  <SafeImage
                    src={p.imageUrl}
                    alt={p.name}
                    fallbackTitle={p.name}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-mono">{p.code}</span>
                    <span className={`font-medium ${st.color}`}>{st.label}</span>
                  </div>
                  <h3 className="mt-1 font-semibold text-slate-900 truncate">{p.name}</h3>
                  <div className="mt-0.5 text-xs text-slate-500 truncate">{p.engineerName}</div>
                  <div className="mt-3">
                    <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                      <span className="text-slate-500">Evolução física</span>
                      <span className="font-mono font-medium text-slate-900">{p.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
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
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Alerts & Recent Activity */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-slate-900">Alertas importantes</h2>
            <p className="text-xs text-slate-500">Itens que exigem atenção imediata</p>
          </div>
          <div className="divide-y divide-slate-100">
            {alerts.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-500">
                Nenhum alerta pendente no momento.
              </div>
            ) : (
              alerts.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={a.target}
                  className="flex w-full items-start justify-between gap-4 px-5 py-3 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">
                      <span className={a.severe ? "text-[#B91C1C] font-medium" : "text-[#B45309] font-medium"}>
                        {a.category}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span>{a.detail}</span>
                    </div>
                    <div className="mt-0.5 text-sm font-medium text-slate-900 truncate">
                      {a.title}
                    </div>
                  </div>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                </button>
              ))
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-base font-semibold text-slate-900">Atividades recentes</h2>
            <p className="text-xs text-slate-500">Últimos registros de diário, OS e estoque</p>
          </div>
          <div className="divide-y divide-slate-100">
            {recentActivities.map((item) => (
              <div key={item.id} className="flex items-start justify-between gap-4 px-5 py-3">
                <div className="min-w-0">
                  <div className="text-xs text-slate-500">
                    <span className="font-medium text-slate-700">{item.kind}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.meta}</span>
                  </div>
                  <div className="mt-0.5 text-sm font-medium text-slate-900 truncate">
                    {item.title}
                  </div>
                </div>
                <span className="font-mono text-xs text-slate-500 shrink-0 tabular-nums">
                  {formatDateBR(item.date)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
      )}
    </div>
  );
}
