import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createServer as createViteServer } from "vite";

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function handleAiError(res: express.Response, err: unknown) {
  const message =
    err instanceof Error ? err.message : "Erro interno ao consultar o serviço de IA.";
  const status = message.includes("API_KEY_INVALID") || message.includes("400")
    ? 400
    : message.includes("PERMISSION_DENIED") || message.includes("403")
      ? 403
      : message.includes("RESOURCE_EXHAUSTED") || message.includes("429")
        ? 429
        : 500;

  let friendly = message;
  if (!process.env.GEMINI_API_KEY) {
    friendly =
      "Chave GEMINI_API_KEY não configurada no ambiente. Configure-a no painel Settings > Secrets para ativar os agentes de IA.";
  } else if (status === 403 || message.includes("API_KEY_INVALID")) {
    friendly =
      "A chave de API do Gemini está inválida ou sem permissão. Verifique em Settings > Secrets.";
  } else if (status === 429) {
    friendly =
      "Limite temporário de requisições da API atingido. Aguarde alguns instantes e tente novamente.";
  }

  console.error("[BuildFlow AI API Error]", err);
  res.status(status).json({ error: friendly });
}

const AGENT_INSTRUCTIONS: Record<string, string> = {
  diario:
    "Você é o Agente de Diário de Obra da BuildFlow AI. Sua função é organizar relatos de campo em linguagem natural em registros técnicos claros, objetivos e profissionais em português do Brasil. Não invente dados ausentes.",
  financeiro:
    "Você é o Agente Financeiro da BuildFlow AI. Analise exclusivamente os números reais fornecidos no contexto JSON. Destaque desvios de orçamento, fluxo de caixa, contas pendentes, margem e ações práticas de controle. Nunca invente valores.",
  obras:
    "Você é o Agente de Obras da BuildFlow AI. Resuma o andamento físico e financeiro das obras, apontando gargalos, prioridades imediatas e próximos passos objetivos. Decisões estruturais ou de segurança permanecem sob responsabilidade do engenheiro habilitado.",
  cronograma:
    "Você é o Agente de Cronograma da BuildFlow AI. Analise etapas planejadas versus realizadas, dependências e atrasos registrados. Sugira medidas de recuperação de prazo e replanejamento realista.",
  compras:
    "Você é o Agente de Compras e Estoque da BuildFlow AI. Analise materiais abaixo do estoque mínimo, cotações comparadas e fornecedores. Recomende compras priorizadas por criticidade e melhor custo-benefício com base nos dados reais.",
  relatorios:
    "Você é o Agente de Relatórios da BuildFlow AI. Redija sínteses executivas prontas para diretoria, proprietários e clientes em português claro, formal e preciso, usando exclusivamente os dados fornecidos.",
  assistente:
    "Você é o Agente Assistente Executivo da BuildFlow AI, plataforma brasileira de gestão de construtoras e obras. Responda perguntas usando rigorosamente os dados reais enviados no contexto do sistema (obras, diários, cronograma, financeiro, notas/OS, materiais, equipes, fornecedores e ocorrências). Formate a resposta de forma clara e escaneável. Sempre deixe claro quando um dado não estiver registrado e lembre que decisões técnicas/segurança cabem aos profissionais habilitados.",
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));

  // Health endpoint
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  // 1. Structured Daily Diary parser
  app.post("/api/ai/diary-parse", async (req, res) => {
    try {
      const { rawText, projectName, date, responsible } = req.body ?? {};
      if (!rawText || typeof rawText !== "string") {
        res.status(400).json({ error: "Informe o texto do relato de campo." });
        return;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: AGENT_INSTRUCTIONS.diario,
        input: `Obra: ${projectName || "Não informada"}\nData: ${date || "Hoje"}\nResponsável: ${responsible || "Não informado"}\n\nRelato bruto:\n${rawText}`,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              titulo: { type: "string", description: "Resumo curto do registro do dia." },
              clima: { type: "string", description: "Condição climática se mencionada, senão 'Não informado'." },
              atividades: {
                type: "array",
                items: { type: "string" },
                description: "Lista objetiva das atividades executadas.",
              },
              equipeQuantidade: {
                type: "integer",
                description: "Quantidade total de trabalhadores mencionados, 0 se não informado.",
              },
              equipeDetalhes: {
                type: "string",
                description: "Detalhes sobre equipe presente e funções mencionadas.",
              },
              materiaisRecebidos: {
                type: "array",
                items: { type: "string" },
                description: "Lista de materiais entregues ou recebidos.",
              },
              ocorrencias: {
                type: "array",
                items: { type: "string" },
                description: "Imprevistos, chuvas, acidentes, atrasos ou pendências.",
              },
              observacoes: {
                type: "string",
                description: "Observações complementares organizadas.",
              },
              sugestaoProximoDia: {
                type: "string",
                description: "Próximo passo lógico sugerido para o dia seguinte.",
              },
            },
            required: [
              "titulo",
              "clima",
              "atividades",
              "equipeQuantidade",
              "equipeDetalhes",
              "materiaisRecebidos",
              "ocorrencias",
              "observacoes",
              "sugestaoProximoDia",
            ],
          },
        },
      });

      const raw = interaction.output_text?.trim() || "{}";
      const parsed = JSON.parse(raw);
      res.json({ parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Audio transcription using gemini-3.5-transcribe
  app.post("/api/ai/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body ?? {};
      if (!audioBase64 || typeof audioBase64 !== "string") {
        res.status(400).json({ error: "Áudio inválido para transcrição." });
        return;
      }

      const interaction = await audioAi.interactions.create({
        model: "gemini-3.5-transcribe",
        input: [
          {
            type: "audio",
            data: audioBase64,
            mime_type: typeof mimeType === "string" ? mimeType : "audio/webm",
          },
          {
            type: "text",
            text: "Transcreva fielmente este áudio em português do Brasil, preservando termos de construção civil e números mencionados.",
          },
        ],
        store: false,
      });

      res.json({ text: interaction.output_text?.trim() || "" });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. WhatsApp Command Parser
  app.post("/api/ai/whatsapp-parse", async (req, res) => {
    try {
      const { message, projects } = req.body ?? {};
      if (!message || typeof message !== "string") {
        res.status(400).json({ error: "Mensagem vazia." });
        return;
      }

      const projectNames = Array.isArray(projects)
        ? projects.map((p: { id: string; name: string }) => `${p.id}: ${p.name}`).join("\n")
        : "";

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction:
          "Você é o roteador inteligente do WhatsApp da BuildFlow AI. Identifique a intenção da mensagem de um mestre de obras, engenheiro ou gestor e responda em JSON estruturado.",
        input: `Obras cadastradas:\n${projectNames}\n\nMensagem recebida no WhatsApp:\n"${message}"`,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              intent: {
                type: "string",
                enum: ["diario", "os", "ocorrencia", "consulta", "estoque"],
                description: "Tipo de ação identificada.",
              },
              projectId: {
                type: "string",
                description: "ID da obra mais provável ou string vazia.",
              },
              title: { type: "string", description: "Título curto da ação." },
              summary: { type: "string", description: "Resumo organizado do conteúdo." },
              replyMessage: {
                type: "string",
                description: "Resposta curta e amigável para confirmar via WhatsApp.",
              },
            },
            required: ["intent", "projectId", "title", "summary", "replyMessage"],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || "{}");
      res.json({ parsed });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 4. General Multi-Agent Chat & Executive Analysis (stateless multi-turn)
  app.post("/api/ai/agent", async (req, res) => {
    try {
      const { agent, prompt, context, history } = req.body ?? {};
      const selectedAgent =
        typeof agent === "string" && AGENT_INSTRUCTIONS[agent] ? agent : "assistente";

      if (!prompt || typeof prompt !== "string") {
        res.status(400).json({ error: "Envie uma pergunta ou solicitação para o agente." });
        return;
      }

      const contextText = context
        ? `\n\n--- DADOS REAIS DO SISTEMA BUILDFLOW AI ---\n${JSON.stringify(context)}\n--- FIM DOS DADOS ---`
        : "";

      const systemInstruction = `${AGENT_INSTRUCTIONS[selectedAgent]}${contextText}`;

      const inputBlocks: Array<{ type: string; role?: string; content: Array<{ type: string; text: string }> }> = [];

      if (Array.isArray(history) && history.length > 0) {
        for (const msg of history.slice(-8)) {
          if (msg && typeof msg.content === "string") {
            inputBlocks.push({
              type: msg.role === "assistant" ? "model_output" : "user_input",
              content: [{ type: "text", text: msg.content }],
            });
          }
        }
        inputBlocks.push({
          type: "user_input",
          content: [{ type: "text", text: prompt }],
        });
      }

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: systemInstruction,
        input: inputBlocks.length > 0 ? (inputBlocks as any) : prompt,
        generation_config: { thinking_level: "medium" },
        store: false,
      });

      res.json({
        text: interaction.output_text?.trim() || "Não foi possível gerar uma resposta.",
        agent: selectedAgent,
      });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // Mount Vite or static dist
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`BuildFlow AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
