import express from "express";
import path from "path";
import fs from "fs";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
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

// Reads Supabase public connection credentials strictly from server environment
function getSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
  return { url, anonKey, configured: Boolean(url && anonKey) };
}

function createSupabaseClient(accessToken?: string): SupabaseClient {
  const { url, anonKey, configured } = getSupabaseEnv();
  if (!configured) {
    throw new Error("SUPABASE_NOT_CONFIGURED");
  }
  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: accessToken
      ? { headers: { Authorization: `Bearer ${accessToken}` } }
      : undefined,
  });
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  if (!header.startsWith("Bearer ")) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

interface AuthedUserContext {
  id: string;
  email: string;
  companyId: string;
  name: string;
  role: string;
  token: string;
  supabase: SupabaseClient;
}

interface EntityConfig {
  table: string;
  // Exact allowlist mapping camelCase client field -> snake_case DB column
  fields: Record<string, string>;
  numericFields?: string[];
  orderBy?: { column: string; ascending: boolean };
}

const ENTITY_REGISTRY: Record<string, EntityConfig> = {
  projects: {
    table: "projects",
    numericFields: ["initialBudget", "contractValue", "progress"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      code: "code",
      name: "name",
      address: "address",
      city: "city",
      clientName: "client_name",
      clientEmail: "client_email",
      engineerName: "engineer_name",
      startDate: "start_date",
      expectedEndDate: "expected_end_date",
      initialBudget: "initial_budget",
      contractValue: "contract_value",
      status: "status",
      progress: "progress",
      imageUrl: "image_url",
      description: "description",
      clientPortalEnabled: "client_portal_enabled",
      clientVisibleSections: "client_visible_sections",
    },
  },
  diaryEntries: {
    table: "diary_entries",
    numericFields: ["teamCount"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      projectId: "project_id",
      date: "date",
      responsible: "responsible",
      rawText: "raw_text",
      title: "title",
      weather: "weather",
      activities: "activities",
      teamCount: "team_count",
      teamDetails: "team_details",
      materialsReceived: "materials_received",
      occurrences: "occurrences",
      observations: "observations",
      nextDaySuggestion: "next_day_suggestion",
      media: "media",
      status: "status",
      aiStructured: "ai_structured",
      approvedBy: "approved_by",
      approvedAt: "approved_at",
      visibleToClient: "visible_to_client",
      createdAt: "created_at",
    },
  },
  scheduleStages: {
    table: "schedule_stages",
    numericFields: ["order", "progress"],
    orderBy: { column: "order", ascending: true },
    fields: {
      id: "id",
      projectId: "project_id",
      order: "order",
      name: "name",
      responsible: "responsible",
      plannedStart: "planned_start",
      plannedEnd: "planned_end",
      actualStart: "actual_start",
      actualEnd: "actual_end",
      progress: "progress",
      dependencyId: "dependency_id",
      status: "status",
      notes: "notes",
    },
  },
  transactions: {
    table: "financial_transactions",
    numericFields: ["amount"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      projectId: "project_id",
      type: "type",
      category: "category",
      description: "description",
      amount: "amount",
      dueDate: "due_date",
      paidDate: "paid_date",
      status: "status",
      supplierOrClient: "supplier_or_client",
      documentRef: "document_ref",
      notes: "notes",
    },
  },
  workOrders: {
    table: "work_orders",
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      number: "number",
      projectId: "project_id",
      title: "title",
      type: "type",
      priority: "priority",
      status: "status",
      responsible: "responsible",
      requester: "requester",
      createdAt: "created_at",
      dueDate: "due_date",
      completedAt: "completed_at",
      description: "description",
      documentNumber: "document_number",
      supplierOrClient: "supplier_or_client",
      items: "items",
      checklist: "checklist",
      notes: "notes",
      visibleToClient: "visible_to_client",
    },
  },
  materials: {
    table: "materials",
    numericFields: ["availableQty", "minQty", "unitPrice"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      code: "code",
      name: "name",
      category: "category",
      unit: "unit",
      availableQty: "available_qty",
      minQty: "min_qty",
      unitPrice: "unit_price",
      supplierId: "supplier_id",
      location: "location",
      lastUpdated: "last_updated",
    },
  },
  materialMovements: {
    table: "material_movements",
    numericFields: ["qty", "unitCost"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      materialId: "material_id",
      projectId: "project_id",
      type: "type",
      qty: "qty",
      date: "date",
      responsible: "responsible",
      unitCost: "unit_cost",
      notes: "notes",
    },
  },
  employees: {
    table: "employees",
    numericFields: ["hourlyRate"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      name: "name",
      roleTitle: "role_title",
      systemRole: "system_role",
      team: "team",
      phone: "phone",
      email: "email",
      document: "document",
      hourlyRate: "hourly_rate",
      allocatedProjectIds: "allocated_project_ids",
      status: "status",
      avatarUrl: "avatar_url",
      certifications: "certifications",
    },
  },
  timeLogs: {
    table: "time_logs",
    numericFields: ["hours"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      employeeId: "employee_id",
      projectId: "project_id",
      date: "date",
      hours: "hours",
      activity: "activity",
    },
  },
  suppliers: {
    table: "suppliers",
    numericFields: ["rating"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      name: "name",
      cnpj: "cnpj",
      category: "category",
      contactName: "contact_name",
      phone: "phone",
      email: "email",
      city: "city",
      rating: "rating",
      products: "products",
      paymentTerms: "payment_terms",
    },
  },
  quotes: {
    table: "purchase_quotes",
    numericFields: ["qty"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      code: "code",
      projectId: "project_id",
      materialName: "material_name",
      qty: "qty",
      unit: "unit",
      status: "status",
      createdAt: "created_at",
      offers: "offers",
      notes: "notes",
    },
  },
  purchaseOrders: {
    table: "purchase_orders",
    numericFields: ["qty", "totalAmount"],
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      code: "code",
      projectId: "project_id",
      supplierId: "supplier_id",
      materialId: "material_id",
      description: "description",
      qty: "qty",
      unit: "unit",
      totalAmount: "total_amount",
      expectedDelivery: "expected_delivery",
      status: "status",
      createdAt: "created_at",
      syncedToStock: "synced_to_stock",
      syncedToFinance: "synced_to_finance",
    },
  },
  documents: {
    table: "project_documents",
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      projectId: "project_id",
      category: "category",
      name: "name",
      fileType: "file_type",
      sizeLabel: "size_label",
      uploadedBy: "uploaded_by",
      uploadedAt: "uploaded_at",
      version: "version",
      visibleToClient: "visible_to_client",
      dataUrl: "data_url",
      notes: "notes",
    },
  },
  occurrences: {
    table: "occurrences",
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      projectId: "project_id",
      title: "title",
      severity: "severity",
      status: "status",
      date: "date",
      responsible: "responsible",
      description: "description",
      resolution: "resolution",
    },
  },
  announcements: {
    table: "client_announcements",
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      projectId: "project_id",
      title: "title",
      message: "message",
      author: "author",
      date: "date",
    },
  },
  savedReports: {
    table: "saved_reports",
    orderBy: { column: "created_at", ascending: false },
    fields: {
      id: "id",
      type: "type",
      title: "title",
      projectId: "project_id",
      periodLabel: "period_label",
      createdAt: "created_at",
      summary: "summary",
      visibleToClient: "visible_to_client",
    },
  },
  whatsappMessages: {
    table: "whatsapp_messages",
    orderBy: { column: "created_at", ascending: true },
    fields: {
      id: "id",
      sender: "sender",
      phone: "phone",
      direction: "direction",
      content: "content",
      intent: "intent",
      projectId: "project_id",
      createdAt: "created_at",
      processed: "processed",
    },
  },
  aiHistory: {
    table: "ai_chat_messages",
    orderBy: { column: "created_at", ascending: true },
    fields: {
      id: "id",
      agent: "agent",
      role: "role",
      content: "content",
      createdAt: "created_at",
    },
  },
};

function mapToDb(cfg: EntityConfig, input: Record<string, unknown>, companyId?: string) {
  const out: Record<string, unknown> = {};
  for (const [clientKey, dbCol] of Object.entries(cfg.fields)) {
    if (Object.prototype.hasOwnProperty.call(input, clientKey)) {
      const value = input[clientKey];
      out[dbCol] = value === undefined ? null : value;
    }
  }
  if (companyId) {
    out.company_id = companyId;
  }
  return out;
}

function mapFromDb(cfg: EntityConfig, row: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  const numericSet = new Set(cfg.numericFields || []);
  for (const [clientKey, dbCol] of Object.entries(cfg.fields)) {
    if (Object.prototype.hasOwnProperty.call(row, dbCol) && row[dbCol] !== null && row[dbCol] !== undefined) {
      out[clientKey] = numericSet.has(clientKey) ? Number(row[dbCol]) : row[dbCol];
    }
  }
  return out;
}

function mapCompanyFromDb(row: Record<string, unknown>) {
  return {
    name: String(row.name ?? ""),
    cnpj: String(row.cnpj ?? ""),
    city: String(row.city ?? ""),
    plan: (row.plan === "starter" || row.plan === "enterprise" ? row.plan : "professional") as
      | "starter"
      | "professional"
      | "enterprise",
    ownerName: String(row.owner_name ?? ""),
    ownerEmail: String(row.owner_email ?? ""),
    whatsappNumber: String(row.whatsapp_number ?? ""),
    autoNotifyLowStock: Boolean(row.auto_notify_low_stock ?? true),
    autoNotifyOverdue: Boolean(row.auto_notify_overdue ?? true),
  };
}

function isSchemaMissingError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = String((err as { code?: string }).code || "");
  const msg = String((err as { message?: string }).message || "");
  return (
    code === "PGRST205" ||
    code === "42P01" ||
    /does not exist|schema cache|Could not find the table/i.test(msg)
  );
}

function handleSupabaseError(res: express.Response, err: unknown) {
  if (err instanceof Error && err.message === "SUPABASE_NOT_CONFIGURED") {
    res.status(503).json({
      code: "SUPABASE_NOT_CONFIGURED",
      error:
        "Supabase ainda não está conectado ao ambiente. Adicione SUPABASE_URL e SUPABASE_ANON_KEY em Settings > Secrets e reinicie o servidor.",
    });
    return;
  }

  if (isSchemaMissingError(err)) {
    res.status(503).json({
      code: "SCHEMA_MISSING",
      error:
        "As tabelas do BuildFlow AI ainda não foram criadas no Supabase. Execute o arquivo supabase/schema.sql no SQL Editor do Supabase.",
    });
    return;
  }

  const errObj = err && typeof err === "object" ? (err as { message?: unknown; code?: unknown; name?: unknown; status?: unknown }) : null;
  const rawMsg =
    errObj && typeof errObj.message === "string" && errObj.message.trim().length > 0
      ? errObj.message.trim()
      : "";
  const rawCode =
    errObj && errObj.code !== undefined && errObj.code !== null
      ? String(errObj.code).trim()
      : "";
  const rawName =
    errObj && typeof errObj.name === "string" ? errObj.name.trim() : "";

  if (/Invalid login credentials/i.test(rawMsg)) {
    res.status(401).json({ error: "E-mail ou senha incorretos." });
    return;
  }
  if (/Email not confirmed/i.test(rawMsg)) {
    res.status(401).json({
      error: "Confirme seu e-mail antes de entrar (ou desative a confirmação de e-mail no painel do Supabase Auth).",
    });
    return;
  }
  if (/rate limit|over_email_send_rate_limit/i.test(rawMsg) || rawCode === "over_email_send_rate_limit") {
    res.status(429).json({
      error:
        "Limite de envio de e-mails do Supabase atingido. Aguarde alguns minutos ou desative 'Confirm email' em Authentication > Providers > Email no Supabase.",
    });
    return;
  }
  if (/Unable to validate email|email_address_invalid/i.test(rawMsg) || rawCode === "email_address_invalid") {
    res.status(400).json({ error: "Endereço de e-mail inválido. Use um e-mail real." });
    return;
  }
  if (/Database error saving new user/i.test(rawMsg)) {
    res.status(500).json({
      error:
        "Erro no banco ao criar a conta. Reexecute o arquivo supabase/schema.sql completo no SQL Editor do Supabase (verifique se o bloco da função handle_new_user rodou sem erro).",
    });
    return;
  }
  if (rawCode === "PGRST116" || /Cannot coerce the result to a single JSON object/i.test(rawMsg)) {
    res.status(404).json({
      error:
        "Perfil da construtora não encontrado para este login. Se a conta foi criada antes do SQL, exclua o usuário em Authentication > Users e cadastre novamente.",
    });
    return;
  }
  if (/User already registered|already exists/i.test(rawMsg)) {
    res.status(409).json({ error: "Este e-mail já está cadastrado. Use a aba Entrar." });
    return;
  }
  if (/Password should be at least/i.test(rawMsg)) {
    res.status(400).json({ error: "A senha precisa ter pelo menos 6 caracteres." });
    return;
  }
  if (/row-level security|permission denied/i.test(rawMsg)) {
    res.status(403).json({ error: "Permissão negada para esta ação." });
    return;
  }
  if (/fetch failed|ENOTFOUND|ECONNREFUSED|ETIMEDOUT|network/i.test(rawMsg)) {
    res.status(502).json({
      error:
        "Não foi possível conectar ao servidor do Supabase. Verifique se SUPABASE_URL está correta em Settings > Secrets.",
    });
    return;
  }

  console.error("[BuildFlow Supabase Error]", { name: rawName, code: rawCode, msg: rawMsg });
  const fallback =
    rawMsg ||
    (rawCode ? `Erro retornado pelo Supabase (código: ${rawCode}).` : "") ||
    (rawName ? `Erro retornado pelo Supabase (${rawName}).` : "") ||
    "Erro inesperado ao comunicar com o Supabase. Verifique Settings > Secrets e tente novamente.";
  res.status(500).json({ error: fallback });
}

async function resolveAuthedUser(
  req: express.Request,
  res: express.Response
): Promise<AuthedUserContext | null> {
  if (!getSupabaseEnv().configured) {
    res.status(503).json({
      code: "SUPABASE_NOT_CONFIGURED",
      error:
        "Supabase ainda não está conectado ao ambiente. Adicione SUPABASE_URL e SUPABASE_ANON_KEY em Settings > Secrets.",
    });
    return null;
  }

  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: "Sessão ausente ou expirada. Faça login novamente." });
    return null;
  }

  try {
    const supabase = createSupabaseClient(token);
    const { data: userData, error: userError } = await supabase.auth.getUser(token);
    if (userError || !userData.user) {
      res.status(401).json({ error: "Sessão inválida ou expirada. Faça login novamente." });
      return null;
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id, company_id, name, email, role")
      .eq("id", userData.user.id)
      .single();

    if (profileError) {
      handleSupabaseError(res, profileError);
      return null;
    }

    if (!profile?.company_id) {
      res.status(503).json({
        code: "SCHEMA_MISSING",
        error:
          "Perfil da construtora não encontrado. Verifique se o trigger do arquivo supabase/schema.sql foi criado no SQL Editor.",
      });
      return null;
    }

    return {
      id: profile.id,
      email: profile.email,
      companyId: profile.company_id,
      name: profile.name,
      role: profile.role,
      token,
      supabase,
    };
  } catch (err) {
    handleSupabaseError(res, err);
    return null;
  }
}

async function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  const ctx = await resolveAuthedUser(req, res);
  if (!ctx) return;
  (req as express.Request & { authCtx?: AuthedUserContext }).authCtx = ctx;
  next();
}

function getAuthCtx(req: express.Request): AuthedUserContext {
  return (req as express.Request & { authCtx: AuthedUserContext }).authCtx;
}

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

  // ---------------------------------------------------------------------------
  // Health & Status (never exposes secret values)
  // ---------------------------------------------------------------------------
  app.get("/api/health", async (_req, res) => {
    const supabaseConfigured = getSupabaseEnv().configured;
    let schemaReady = false;
    const missingTables: string[] = [];
    if (supabaseConfigured) {
      try {
        const supabase = createSupabaseClient();
        const requiredTables = [
          "companies",
          "profiles",
          ...Object.values(ENTITY_REGISTRY).map((c) => c.table),
        ];
        const checks = await Promise.all(
          requiredTables.map(async (tbl) => {
            const { error } = await supabase.from(tbl).select("id").limit(0);
            return { tbl, missing: isSchemaMissingError(error) };
          })
        );
        for (const c of checks) {
          if (c.missing) missingTables.push(c.tbl);
        }
        schemaReady = missingTables.length === 0;
      } catch {
        schemaReady = false;
      }
    }
    res.json({
      status: "ok",
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      supabaseConfigured,
      schemaReady,
      missingTables,
    });
  });

  // ---------------------------------------------------------------------------
  // Authentication (Supabase Auth)
  // ---------------------------------------------------------------------------
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { name, email, password, companyName, cnpj, city, whatsappNumber, plan } = req.body ?? {};
      const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      const cleanName = typeof name === "string" ? name.trim() : "";
      const cleanCompany = typeof companyName === "string" ? companyName.trim() : "";
      const cleanPassword = typeof password === "string" ? password : "";
      const validPlan = plan === "starter" || plan === "enterprise" ? plan : "professional";

      if (!cleanName || !cleanEmail || !cleanPassword || !cleanCompany) {
        res.status(400).json({ error: "Preencha nome, e-mail, senha e nome da construtora." });
        return;
      }
      if (cleanPassword.length < 6) {
        res.status(400).json({ error: "A senha precisa ter pelo menos 6 caracteres." });
        return;
      }

      const supabase = createSupabaseClient();
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          data: {
            name: cleanName,
            company_name: cleanCompany,
            cnpj: typeof cnpj === "string" ? cnpj.trim() : "",
            city: typeof city === "string" ? city.trim() : "",
            whatsapp_number: typeof whatsappNumber === "string" ? whatsappNumber.trim() : "",
            plan: validPlan,
          },
        },
      });

      if (error) {
        handleSupabaseError(res, error);
        return;
      }

      if (!data.session) {
        res.json({
          ok: true,
          needsEmailConfirmation: true,
          message:
            "Conta criada! Verifique seu e-mail para confirmar o cadastro e depois entre na aba Entrar.",
        });
        return;
      }

      res.json({
        ok: true,
        needsEmailConfirmation: false,
        accessToken: data.session.access_token,
        user: {
          id: data.user?.id || "",
          name: cleanName,
          email: cleanEmail,
          companyName: cleanCompany,
          role: "admin",
          createdAt: data.user?.created_at || new Date().toISOString(),
        },
      });
    } catch (err) {
      handleSupabaseError(res, err);
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = req.body ?? {};
      const cleanEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
      const cleanPassword = typeof password === "string" ? password : "";

      if (!cleanEmail || !cleanPassword) {
        res.status(400).json({ error: "Informe e-mail e senha." });
        return;
      }

      const supabase = createSupabaseClient();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: cleanPassword,
      });

      if (error || !data.session || !data.user) {
        handleSupabaseError(res, error || new Error("Invalid login credentials"));
        return;
      }

      const authed = createSupabaseClient(data.session.access_token);
      const { data: profile, error: profErr } = await authed
        .from("profiles")
        .select("id, company_id, name, email, role, created_at")
        .eq("id", data.user.id)
        .single();

      if (profErr) {
        handleSupabaseError(res, profErr);
        return;
      }

      const { data: company } = await authed
        .from("companies")
        .select("name")
        .eq("id", profile.company_id)
        .single();

      res.json({
        ok: true,
        accessToken: data.session.access_token,
        user: {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          companyName: company?.name || "",
          role: profile.role,
          createdAt: profile.created_at,
        },
      });
    } catch (err) {
      handleSupabaseError(res, err);
    }
  });

  app.post("/api/auth/logout", async (req, res) => {
    try {
      const token = extractBearerToken(req);
      if (token && getSupabaseEnv().configured) {
        const supabase = createSupabaseClient(token);
        await supabase.auth.signOut().catch(() => undefined);
      }
      res.json({ ok: true });
    } catch {
      res.json({ ok: true });
    }
  });

  app.get("/api/auth/me", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    const { data: company, error } = await ctx.supabase
      .from("companies")
      .select("*")
      .eq("id", ctx.companyId)
      .single();

    if (error) {
      handleSupabaseError(res, error);
      return;
    }

    res.json({
      user: {
        id: ctx.id,
        name: ctx.name,
        email: ctx.email,
        companyName: company?.name || "",
        role: ctx.role,
        createdAt: new Date().toISOString(),
      },
      company: mapCompanyFromDb(company),
    });
  });

  // ---------------------------------------------------------------------------
  // Workspace Load, Company Update, Reset & Import
  // ---------------------------------------------------------------------------
  app.get("/api/workspace", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    try {
      const companyPromise = ctx.supabase
        .from("companies")
        .select("*")
        .eq("id", ctx.companyId)
        .single();

      const entityKeys = Object.keys(ENTITY_REGISTRY);
      const entityPromises = entityKeys.map((key) => {
        const cfg = ENTITY_REGISTRY[key];
        let query = ctx.supabase.from(cfg.table).select("*").eq("company_id", ctx.companyId);
        if (cfg.orderBy) {
          query = query.order(cfg.orderBy.column, { ascending: cfg.orderBy.ascending });
        }
        return query;
      });

      const [companyRes, ...results] = await Promise.all([companyPromise, ...entityPromises]);

      if (companyRes.error) {
        handleSupabaseError(res, companyRes.error);
        return;
      }

      const data: Record<string, unknown[]> = {};
      for (let i = 0; i < entityKeys.length; i++) {
        const key = entityKeys[i];
        const cfg = ENTITY_REGISTRY[key];
        const r = results[i];
        if (r.error) {
          handleSupabaseError(res, r.error);
          return;
        }
        data[key] = (r.data || []).map((row) => mapFromDb(cfg, row as Record<string, unknown>));
      }

      res.json({
        company: mapCompanyFromDb(companyRes.data as Record<string, unknown>),
        role: ctx.role,
        entities: data,
      });
    } catch (err) {
      handleSupabaseError(res, err);
    }
  });

  app.patch("/api/company", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    if (ctx.role !== "admin") {
      res.status(403).json({ error: "Apenas administradores podem alterar os dados da construtora." });
      return;
    }

    const patch = req.body ?? {};
    const dbPatch: Record<string, unknown> = {};
    const map: Record<string, string> = {
      name: "name",
      cnpj: "cnpj",
      city: "city",
      plan: "plan",
      ownerName: "owner_name",
      ownerEmail: "owner_email",
      whatsappNumber: "whatsapp_number",
      autoNotifyLowStock: "auto_notify_low_stock",
      autoNotifyOverdue: "auto_notify_overdue",
    };
    for (const [k, col] of Object.entries(map)) {
      if (Object.prototype.hasOwnProperty.call(patch, k)) {
        dbPatch[col] = patch[k];
      }
    }

    if (
      dbPatch.plan &&
      dbPatch.plan !== "starter" &&
      dbPatch.plan !== "professional" &&
      dbPatch.plan !== "enterprise"
    ) {
      res.status(400).json({ error: "Plano inválido." });
      return;
    }

    const { data, error } = await ctx.supabase
      .from("companies")
      .update(dbPatch)
      .eq("id", ctx.companyId)
      .select("*")
      .single();

    if (error) {
      handleSupabaseError(res, error);
      return;
    }

    res.json({ company: mapCompanyFromDb(data as Record<string, unknown>) });
  });

  app.post("/api/workspace/reset", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    if (ctx.role !== "admin") {
      res.status(403).json({ error: "Apenas administradores podem zerar os registros." });
      return;
    }
    try {
      for (const cfg of Object.values(ENTITY_REGISTRY)) {
        const { error } = await ctx.supabase
          .from(cfg.table)
          .delete()
          .eq("company_id", ctx.companyId);
        if (error) {
          handleSupabaseError(res, error);
          return;
        }
      }
      res.json({ ok: true });
    } catch (err) {
      handleSupabaseError(res, err);
    }
  });

  app.post("/api/workspace/import", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    if (ctx.role !== "admin") {
      res.status(403).json({ error: "Apenas administradores podem importar backup." });
      return;
    }
    const payload = req.body ?? {};
    if (!Array.isArray(payload.projects)) {
      res.status(400).json({ error: "Arquivo de backup inválido." });
      return;
    }

    try {
      for (const [key, cfg] of Object.entries(ENTITY_REGISTRY)) {
        const items = payload[key];
        if (!Array.isArray(items) || items.length === 0) continue;
        const rows = items
          .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object" && "id" in item))
          .map((item) => mapToDb(cfg, item, ctx.companyId));
        if (rows.length > 0) {
          const { error } = await ctx.supabase
            .from(cfg.table)
            .upsert(rows, { onConflict: "company_id,id" });
          if (error) {
            handleSupabaseError(res, error);
            return;
          }
        }
      }
      res.json({ ok: true });
    } catch (err) {
      handleSupabaseError(res, err);
    }
  });

  // ---------------------------------------------------------------------------
  // Generic Multi-Tenant CRUD (strict allowlist + RLS)
  // ---------------------------------------------------------------------------
  app.post("/api/entities/:entity", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    const entity = String(req.params.entity);
    if (!Object.prototype.hasOwnProperty.call(ENTITY_REGISTRY, entity)) {
      res.status(400).json({ error: "Entidade inválida." });
      return;
    }
    const cfg = ENTITY_REGISTRY[entity];
    const rawItems = Array.isArray(req.body?.items)
      ? req.body.items
      : req.body?.item
        ? [req.body.item]
        : [];

    if (rawItems.length === 0) {
      res.status(400).json({ error: "Nenhum dado informado." });
      return;
    }

    const rows = rawItems
      .filter((item: unknown): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
      .map((item: Record<string, unknown>) => mapToDb(cfg, item, ctx.companyId));

    const { data, error } = await ctx.supabase
      .from(cfg.table)
      .upsert(rows, { onConflict: "company_id,id" })
      .select("*");

    if (error) {
      handleSupabaseError(res, error);
      return;
    }

    res.json({
      ok: true,
      items: (data || []).map((row) => mapFromDb(cfg, row as Record<string, unknown>)),
    });
  });

  app.patch("/api/entities/:entity/:id", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    const entity = String(req.params.entity);
    const id = String(req.params.id);
    if (!Object.prototype.hasOwnProperty.call(ENTITY_REGISTRY, entity)) {
      res.status(400).json({ error: "Entidade inválida." });
      return;
    }
    const cfg = ENTITY_REGISTRY[entity];
    const patch = req.body?.patch;
    if (!patch || typeof patch !== "object") {
      res.status(400).json({ error: "Dados de atualização inválidos." });
      return;
    }

    const dbPatch = mapToDb(cfg, patch as Record<string, unknown>);
    delete dbPatch.id;
    delete dbPatch.company_id;

    const { data, error } = await ctx.supabase
      .from(cfg.table)
      .update(dbPatch)
      .eq("company_id", ctx.companyId)
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      handleSupabaseError(res, error);
      return;
    }

    res.json({ ok: true, item: mapFromDb(cfg, data as Record<string, unknown>) });
  });

  app.delete("/api/entities/:entity/:id", requireAuth, async (req, res) => {
    const ctx = getAuthCtx(req);
    const entity = String(req.params.entity);
    const id = String(req.params.id);
    if (!Object.prototype.hasOwnProperty.call(ENTITY_REGISTRY, entity)) {
      res.status(400).json({ error: "Entidade inválida." });
      return;
    }
    const cfg = ENTITY_REGISTRY[entity];

    const { error } = await ctx.supabase
      .from(cfg.table)
      .delete()
      .eq("company_id", ctx.companyId)
      .eq("id", id);

    if (error) {
      handleSupabaseError(res, error);
      return;
    }

    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // AI Routes (server-side Gemini API, protected by auth)
  // ---------------------------------------------------------------------------
  app.post("/api/ai/diary-parse", requireAuth, async (req, res) => {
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

  app.post("/api/ai/transcribe", requireAuth, async (req, res) => {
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

  app.post("/api/ai/whatsapp-parse", requireAuth, async (req, res) => {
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

  app.post("/api/ai/agent", requireAuth, async (req, res) => {
    try {
      const { agent, prompt, context, history } = req.body ?? {};
      const selectedAgent =
        typeof agent === "string" && Object.prototype.hasOwnProperty.call(AGENT_INSTRUCTIONS, agent)
          ? agent
          : "assistente";

      if (!prompt || typeof prompt !== "string") {
        res.status(400).json({ error: "Envie uma pergunta ou solicitação para o agente." });
        return;
      }

      const contextText = context
        ? `\n\n--- DADOS REAIS DO SISTEMA BUILDFLOW AI ---\n${JSON.stringify(context)}\n--- FIM DOS DADOS ---`
        : "";

      const systemInstruction = `${AGENT_INSTRUCTIONS[selectedAgent]}${contextText}`;

      const inputBlocks: Array<{
        type: string;
        content: Array<{ type: string; text: string }>;
      }> = [];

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

  // Ensure unknown /api/* routes and Express errors always return JSON
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Rota da API não encontrada." });
  });

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Erro interno no servidor.";
      console.error("[BuildFlow Server Error]", msg);
      if (!res.headersSent) {
        res.status(500).json({ error: msg });
      }
    }
  );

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
    console.log(
      `BuildFlow AI server running on http://localhost:${PORT} (supabase=${getSupabaseEnv().configured ? "ok" : "missing"}, ai=${process.env.GEMINI_API_KEY ? "ok" : "missing"})`
    );
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
