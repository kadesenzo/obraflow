import React, { useEffect, useState } from "react";
import { Download, Upload, RotateCcw } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { PageHeader } from "./ui";

const PLANS = [
  {
    id: "starter" as const,
    name: "Starter",
    audience: "Para pequenas construtoras",
    price: "R$ 149/mês",
    features: [
      "Até 5 obras simultâneas",
      "Diário digital com fotos",
      "Financeiro básico por obra",
      "Notas, OS e relatórios PDF",
    ],
  },
  {
    id: "professional" as const,
    name: "Professional",
    audience: "Para construtoras em crescimento",
    price: "R$ 299/mês",
    features: [
      "Até 25 obras e 15 usuários",
      "7 agentes de IA integrados",
      "Cronograma Gantt + Estoque",
      "Fornecedores, cotações e compras",
    ],
  },
  {
    id: "enterprise" as const,
    name: "Enterprise",
    audience: "Para operações maiores",
    price: "R$ 599+/mês",
    features: [
      "Obras e usuários ilimitados",
      "Portal do cliente personalizado",
      "Canal WhatsApp e relatórios executivos",
      "Implantação e regras sob medida",
    ],
  },
];

const VERTICALS = [
  { name: "BuildFlow AI", segment: "Construção civil", status: "Ativa (v1.0)" },
  { name: "OficinaOS", segment: "Oficinas mecânicas", status: "Mesma plataforma-base · Planejada" },
  { name: "AgroOS", segment: "Agronegócio", status: "Mesma plataforma-base · Planejada" },
  { name: "EventOS", segment: "Produtoras de eventos", status: "Mesma plataforma-base · Planejada" },
];

const PORTFOLIO = [
  { order: 1, name: "Nexora AI", front: "Agência", segment: "Serviços de IA e automação" },
  { order: 2, name: "BuildFlow AI", front: "Tecnologia", segment: "SaaS B2B Construção civil" },
  { order: 3, name: "App de Vida", front: "Tecnologia", segment: "Finanças pessoais" },
  { order: 4, name: "ProBites", front: "Produtos físicos", segment: "Alimentos proteicos" },
  { order: 5, name: "GrowBox", front: "Produtos físicos", segment: "Cultivo doméstico" },
  { order: 6, name: "SkinLab", front: "Produtos físicos", segment: "Beleza e skincare" },
];

export function SettingsView() {
  const { state, updateCompany, resetAllData, importStateJson, notify } = useStore();
  const [form, setForm] = useState(state.company);

  useEffect(() => {
    setForm(state.company);
  }, [state.company]);

  function exportBackup() {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `buildflow-backup-${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify("Backup JSON exportado.");
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      importStateJson(String(reader.result || ""));
    };
    reader.readAsText(file);
  }

  return (
    <div className="animate-view-enter space-y-6">
      <PageHeader
        title="Configurações, Planos e Plataforma-Base"
        description="Dados da construtora salvos no Supabase, backup e restauração em JSON, planos comerciais e arquitetura multi-vertical."
      />

      {/* Company Settings */}
      <form
        className="rounded-lg border border-slate-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault();
          updateCompany(form);
        }}
      >
        <h2 className="text-base font-semibold text-slate-900">Dados da construtora</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Razão / Nome</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">CNPJ</label>
            <input value={form.cnpj} onChange={(e) => setForm({ ...form, cnpj: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Cidade / UF</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Responsável principal</label>
            <input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">E-mail administrativo</label>
            <input value={form.ownerEmail} onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">WhatsApp integrado</label>
            <input value={form.whatsappNumber} onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
          </div>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={exportBackup}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Exportar JSON
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Importar backup
              <input type="file" accept=".json" className="hidden" onChange={handleImport} />
            </label>
            <button
              type="button"
              onClick={resetAllData}
              className="inline-flex items-center gap-1.5 rounded-md border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Zerar todos os registros
            </button>
          </div>
          <button
            type="submit"
            className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8]"
          >
            Salvar alterações
          </button>
        </div>
      </form>

      {/* Commercial Plans */}
      <div>
        <div className="mb-3">
          <h2 className="text-base font-semibold text-slate-900">Estrutura comercial (planos SaaS)</h2>
          <p className="text-xs text-slate-500">Valores iniciais de planejamento — altere o plano ativo para simulação.</p>
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PLANS.map((plan) => {
            const active = state.company.plan === plan.id;
            return (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-lg border bg-white p-5 ${
                  active ? "border-[#1E40AF]" : "border-slate-200"
                }`}
              >
                <div>
                  <div className="text-xs text-slate-500">{plan.audience}</div>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{plan.name}</h3>
                  <div className="mt-2 font-mono text-2xl font-bold text-slate-900">{plan.price}</div>
                  <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                    {plan.features.map((f) => (
                      <li key={f}>• {f}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => updateCompany({ plan: plan.id })}
                  className={`mt-5 w-full rounded-md py-2 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#1E40AF] text-white"
                      : "border border-slate-300 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {active ? "Plano selecionado" : "Selecionar plano"}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Multi-Vertical & Startup Portfolio */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Plataforma-base e verticais</h2>
          <p className="mt-1 text-xs text-slate-500">
            Núcleo reutilizável: Contas · Permissões · Dashboard · IA · Financeiro · Relatórios · Notificações
          </p>
          <div className="mt-4 divide-y divide-slate-100 text-sm">
            {VERTICALS.map((v) => (
              <div key={v.name} className="flex items-center justify-between py-2.5">
                <div>
                  <div className="font-semibold text-slate-900">{v.name}</div>
                  <div className="text-xs text-slate-500">{v.segment}</div>
                </div>
                <span className="text-xs font-medium text-slate-600">{v.status}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Portfólio empresarial planejado</h2>
          <p className="mt-1 text-xs text-slate-500">
            Três frentes: Agência · Tecnologia (SaaS recorrente) · Produtos físicos
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 font-medium">#</th>
                  <th className="py-2 font-medium">Projeto</th>
                  <th className="py-2 font-medium">Frente</th>
                  <th className="py-2 font-medium">Segmento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {PORTFOLIO.map((p) => (
                  <tr key={p.name}>
                    <td className="py-2 font-mono text-slate-400">{p.order}</td>
                    <td className="py-2 font-semibold text-slate-900">{p.name}</td>
                    <td className="py-2 text-slate-600">{p.front}</td>
                    <td className="py-2 text-slate-600">{p.segment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
