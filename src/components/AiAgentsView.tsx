import { useMemo, useState } from "react";
import { Send, Loader2, RotateCcw } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { askAiAgent } from "../lib/ai";
import { buildAiContext } from "../lib/format";
import { PageHeader } from "./ui";

const AGENTS = [
  {
    id: "assistente",
    name: "Agente Assistente",
    desc: "Consulta geral sobre obras, prazos, caixa, OS e pendências",
    prompts: [
      "Como está a obra Residencial Vista Verde?",
      "Quais são as prioridades urgentes da construtora hoje?",
      "Resumo executivo de todas as obras ativas",
    ],
  },
  {
    id: "obras",
    name: "Agente de Obras",
    desc: "Resumo físico, ocorrências abertas e próximos passos",
    prompts: [
      "Qual obra exige atenção mais urgente e por quê?",
      "Compare o progresso das obras em andamento",
    ],
  },
  {
    id: "financeiro",
    name: "Agente Financeiro",
    desc: "Receitas, despesas reais, atrasos e resultado previsto",
    prompts: [
      "Analise meu resultado realizado e contas atrasadas",
      "Qual obra tem maior pressão de caixa no momento?",
    ],
  },
  {
    id: "cronograma",
    name: "Agente de Cronograma",
    desc: "Divergências planejado x realizado e mitigação de atrasos",
    prompts: [
      "Quais etapas estão atrasadas e como recuperar o prazo?",
      "Existe risco de impacto nas dependências do cronograma?",
    ],
  },
  {
    id: "compras",
    name: "Agente de Compras",
    desc: "Estoque crítico, comparação de cotações e reposição",
    prompts: [
      "O que preciso comprar com urgência esta semana?",
      "Compare as cotações abertas e indique a melhor opção",
    ],
  },
  {
    id: "diario",
    name: "Agente de Diário",
    desc: "Padronização de relatos e leitura de produtividade de campo",
    prompts: [
      "Resuma os últimos registros do diário de obra",
      "Quais ocorrências recorrentes apareceram nos diários?",
    ],
  },
  {
    id: "relatorios",
    name: "Agente de Relatórios",
    desc: "Redação de pareceres executivos prontos para clientes",
    prompts: [
      "Redija um comunicado mensal claro para o cliente do Residencial Vista Verde",
      "Monte um resumo executivo para reunião de diretoria",
    ],
  },
];

export function AiAgentsView() {
  const { state, addAiMessage, clearAiHistory, notify } = useStore();
  const [agentId, setAgentId] = useState("assistente");
  const [projectScope, setProjectScope] = useState("todas");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const activeAgent = AGENTS.find((a) => a.id === agentId) || AGENTS[0];

  const messages = useMemo(
    () => state.aiHistory.filter((m) => m.agent === agentId),
    [agentId, state.aiHistory]
  );

  async function sendPrompt(textToSend?: string) {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || loading) return;

    setInput("");
    addAiMessage({ agent: agentId, role: "user", content: prompt });
    setLoading(true);

    try {
      const reply = await askAiAgent({
        agent: agentId,
        prompt,
        context: buildAiContext(state, projectScope === "todas" ? undefined : projectScope),
        history: messages.map((m) => ({ role: m.role, content: m.content })),
      });
      addAiMessage({ agent: agentId, role: "assistant", content: reply });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Falha ao consultar agente de IA.";
      addAiMessage({ agent: agentId, role: "assistant", content: `Aviso: ${msg}` });
      notify(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Central de Inteligência Artificial"
        description="Sete agentes especializados conectados diretamente aos dados reais de obras, financeiro, estoque, cronograma e OS."
        actions={
          <>
            <select
              value={projectScope}
              onChange={(e) => setProjectScope(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="todas">Contexto: Toda a construtora</option>
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  Contexto: {p.name}
                </option>
              ))}
            </select>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => clearAiHistory(agentId)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Limpar conversa
              </button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Agent selector rail */}
        <div className="space-y-2 lg:col-span-4">
          {AGENTS.map((a) => {
            const active = a.id === agentId;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setAgentId(a.id)}
                className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                  active
                    ? "border-[#1E40AF] bg-[#1E40AF]/[0.04]"
                    : "border-slate-200 bg-white hover:border-slate-400"
                }`}
              >
                <div className={`text-sm font-semibold ${active ? "text-[#1E40AF]" : "text-slate-900"}`}>
                  {a.name}
                </div>
                <div className="mt-0.5 text-xs text-slate-500">{a.desc}</div>
              </button>
            );
          })}
          <p className="pt-2 text-[11px] leading-relaxed text-slate-400">
            Os cálculos usam exclusivamente os registros reais salvos no sistema. Análises técnicas,
            estruturais ou de segurança permanecem sob responsabilidade dos profissionais habilitados.
          </p>
        </div>

        {/* Chat workspace */}
        <div className="flex flex-col rounded-lg border border-slate-200 bg-white lg:col-span-8 min-h-[540px]">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">{activeAgent.name}</h2>
            <p className="text-xs text-slate-500">{activeAgent.desc}</p>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="py-8">
                <p className="text-sm font-medium text-slate-800">Sugestões rápidas para começar:</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {activeAgent.prompts.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => sendPrompt(p)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs font-medium text-slate-700 hover:border-[#1E40AF] hover:text-[#1E40AF] transition-colors"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-800"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))
            )}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#1E40AF]" />
                Consultando dados reais e formulando resposta...
              </div>
            )}
          </div>

          <form
            className="flex items-center gap-2 border-t border-slate-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              sendPrompt();
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Pergunte ao ${activeAgent.name}...`}
              className="h-10 flex-1 rounded-md border border-slate-300 px-3.5 text-sm focus:border-[#1E40AF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Enviar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
