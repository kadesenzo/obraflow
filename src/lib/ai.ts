export interface ParsedDiaryResult {
  titulo: string;
  clima: string;
  atividades: string[];
  equipeQuantidade: number;
  equipeDetalhes: string;
  materiaisRecebidos: string[];
  ocorrencias: string[];
  observacoes: string;
  sugestaoProximoDia: string;
}

export interface ParsedWhatsappResult {
  intent: "diario" | "os" | "ocorrencia" | "consulta" | "estoque";
  projectId: string;
  title: string;
  summary: string;
  replyMessage: string;
}

let inMemoryAuthToken: string | null = null;

export function setApiAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getApiAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "Falha ao comunicar com o servidor de IA.");
  }
  return data as T;
}

export async function parseDiaryWithAi(payload: {
  rawText: string;
  projectName: string;
  date: string;
  responsible: string;
}): Promise<ParsedDiaryResult> {
  const data = await postJson<{ parsed: ParsedDiaryResult }>("/api/ai/diary-parse", payload);
  return data.parsed;
}

export async function transcribeAudioWithAi(audioBase64: string, mimeType: string): Promise<string> {
  const data = await postJson<{ text: string }>("/api/ai/transcribe", {
    audioBase64,
    mimeType,
  });
  return data.text;
}

export async function parseWhatsappWithAi(
  message: string,
  projects: { id: string; name: string }[]
): Promise<ParsedWhatsappResult> {
  const data = await postJson<{ parsed: ParsedWhatsappResult }>("/api/ai/whatsapp-parse", {
    message,
    projects,
  });
  return data.parsed;
}

export async function askAiAgent(payload: {
  agent: string;
  prompt: string;
  context: unknown;
  history?: { role: "user" | "assistant"; content: string }[];
}): Promise<string> {
  const data = await postJson<{ text: string }>("/api/ai/agent", payload);
  return data.text;
}
