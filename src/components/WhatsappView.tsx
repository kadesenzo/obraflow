import { useState } from "react";
import { Send, Loader2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { askAiAgent, parseWhatsappWithAi } from "../lib/ai";
import { buildAiContext, todayISO } from "../lib/format";
import { PageHeader } from "./ui";

const QUICK_EXAMPLES = [
  "Hoje finalizamos a concretagem da laje do 7º pavimento na Residencial Vista Verde com 9 funcionários.",
  "Abrir OS urgente na Norte Tower: vazamento no registro da cobertura bloco B.",
  "Como está o andamento e o caixa da obra Alto dos Jardins?",
];

export function WhatsappView() {
  const {
    state,
    addWhatsappMessage,
    addDiaryEntry,
    addWorkOrder,
    addOccurrence,
    notify,
  } = useStore();
  const [sender, setSender] = useState("João Carlos (Mestre de Obras)");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function processIncoming(textOverride?: string) {
    const content = (textOverride ?? message).trim();
    if (!content || loading) return;
    setMessage("");
    setLoading(true);

    addWhatsappMessage({
      sender,
      phone: state.company.whatsappNumber,
      direction: "recebida",
      content,
    });

    try {
      const parsed = await parseWhatsappWithAi(
        content,
        state.projects.map((p) => ({ id: p.id, name: p.name }))
      );

      const targetProjectId =
        state.projects.find((p) => p.id === parsed.projectId)?.id || state.projects[0]?.id || "";
      let reply = parsed.replyMessage;

      if (parsed.intent === "diario") {
        addDiaryEntry({
          projectId: targetProjectId,
          date: todayISO(),
          responsible: sender,
          rawText: content,
          title: parsed.title,
          weather: "Não informado",
          activities: [parsed.summary],
          teamCount: 0,
          teamDetails: "Recebido via canal WhatsApp",
          materialsReceived: [],
          occurrences: [],
          observations: "Aguardando revisão do engenheiro responsável.",
          media: [],
          status: "revisao",
          aiStructured: true,
          visibleToClient: false,
        });
      } else if (parsed.intent === "os") {
        const wo = addWorkOrder({
          projectId: targetProjectId,
          type: "os",
          title: parsed.title,
          priority: "alta",
          status: "aberta",
          responsible: state.company.ownerName,
          requester: sender,
          dueDate: todayISO(),
          description: content,
          items: [],
          checklist: [],
          notes: "Aberta automaticamente via WhatsApp.",
          visibleToClient: false,
        });
        reply = `${parsed.replyMessage} (Número: ${wo.number})`;
      } else if (parsed.intent === "ocorrencia") {
        addOccurrence({
          projectId: targetProjectId,
          title: parsed.title,
          severity: "alta",
          status: "aberta",
          date: todayISO(),
          responsible: state.company.ownerName,
          description: content,
        });
      } else if (parsed.intent === "consulta") {
        reply = await askAiAgent({
          agent: "assistente",
          prompt: content,
          context: buildAiContext(state, targetProjectId || undefined),
        });
      }

      addWhatsappMessage({
        sender: "BuildFlow AI",
        phone: "Sistema",
        direction: "enviada",
        content: reply,
        intent: parsed.intent,
        projectId: targetProjectId,
        processed: true,
      });
      notify(`Mensagem processada como "${parsed.intent.toUpperCase()}".`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao processar mensagem.";
      addWhatsappMessage({
        sender: "BuildFlow AI",
        phone: "Sistema",
        direction: "enviada",
        content: `Não foi possível processar automaticamente: ${msg}`,
      });
      notify(msg, "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Central WhatsApp & Campo Mobile"
        description="Simule e opere o canal de campo: mensagens livres viram registros no Diário, Ordens de Serviço, Ocorrências ou respostas instantâneas."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Como funciona o roteador IA</h2>
            <ul className="mt-2.5 space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>• Relato de campo cria rascunho em revisão no <strong>Diário de Obra</strong>.</li>
              <li>• Pedido de reparo ou serviço abre uma <strong>Ordem de Serviço (OS)</strong>.</li>
              <li>• Imprevisto registra uma <strong>Ocorrência</strong> na obra correta.</li>
              <li>• Perguntas retornam status e financeiro usando dados reais.</li>
            </ul>
            <div className="mt-4 border-t border-slate-100 pt-3">
              <div className="text-xs font-medium text-slate-700 mb-2">Exemplos rápidos:</div>
              <div className="space-y-2">
                {QUICK_EXAMPLES.map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => processIncoming(ex)}
                    disabled={loading}
                    className="w-full rounded-md border border-slate-200 bg-slate-50 p-2.5 text-left text-xs text-slate-700 hover:border-[#1E40AF] hover:text-[#1E40AF] transition-colors"
                  >
                    {ex}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-5 text-xs text-slate-600">
            <div className="font-semibold text-slate-900">Número conectado</div>
            <div className="mt-1 font-mono text-slate-700">{state.company.whatsappNumber}</div>
            <div className="mt-2 text-slate-500">
              Pronto para plugar webhook oficial (WhatsApp Business Cloud API / Evolution API) quando o backend de produção for ativado.
            </div>
          </div>
        </div>

        <div className="flex flex-col rounded-lg border border-slate-200 bg-white lg:col-span-8 min-h-[520px]">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Fluxo de mensagens de campo</h2>
              <p className="text-xs text-slate-500">Tudo que for criado aqui já aparece nos outros módulos</p>
            </div>
            <input
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              className="w-52 rounded border border-slate-200 px-2.5 py-1 text-xs"
              aria-label="Remetente simulado"
            />
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-5">
            {state.whatsappMessages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.direction === "enviada" ? "justify-start" : "justify-end"}`}
              >
                <div
                  className={`max-w-[82%] rounded-lg px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    m.direction === "recebida"
                      ? "bg-[#1E40AF] text-white"
                      : "border border-slate-200 bg-white text-slate-800"
                  }`}
                >
                  <div
                    className={`mb-1 text-[11px] font-medium ${
                      m.direction === "recebida" ? "text-blue-100" : "text-slate-500"
                    }`}
                  >
                    {m.sender}
                    {m.intent ? ` · ação: ${m.intent}` : ""}
                  </div>
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin text-[#1E40AF]" />
                Classificando mensagem e executando ação no sistema...
              </div>
            )}
          </div>

          <form
            className="flex items-center gap-2 border-t border-slate-200 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              processIncoming();
            }}
          >
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Simular mensagem recebida pelo WhatsApp da obra..."
              className="h-10 flex-1 rounded-md border border-slate-300 px-3.5 text-sm focus:border-[#1E40AF] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !message.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50"
            >
              <Send className="h-4 w-4" />
              Processar
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
