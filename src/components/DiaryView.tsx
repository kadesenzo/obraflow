import React, { useMemo, useRef, useState } from "react";
import { Mic, Square, Upload, Bot, CheckCircle2, Eye, Trash2, Loader2, Paperclip } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { parseDiaryWithAi, transcribeAudioWithAi } from "../lib/ai";
import { formatDateBR, generateId, todayISO } from "../lib/format";
import type { DiaryMedia } from "../types";
import { EmptyState, PageHeader, SafeImage } from "./ui";

export function DiaryView() {
  const { state, addDiaryEntry, updateDiaryEntry, deleteDiaryEntry, notify } = useStore();
  const [projectFilter, setProjectFilter] = useState("todas");
  const [statusFilter, setStatusFilter] = useState("todos");

  // New Entry Composer State
  const [projectId, setProjectId] = useState(state.projects[0]?.id || "");
  const [date, setDate] = useState(todayISO());
  const [responsible, setResponsible] = useState(state.company.ownerName);
  const [rawText, setRawText] = useState("");
  const [media, setMedia] = useState<DiaryMedia[]>([]);

  // Structured AI Preview
  const [title, setTitle] = useState("");
  const [weather, setWeather] = useState("");
  const [activities, setActivities] = useState<string[]>([]);
  const [teamCount, setTeamCount] = useState(0);
  const [teamDetails, setTeamDetails] = useState("");
  const [materialsReceived, setMaterialsReceived] = useState<string[]>([]);
  const [occurrences, setOccurrences] = useState<string[]>([]);
  const [observations, setObservations] = useState("");
  const [nextDaySuggestion, setNextDaySuggestion] = useState("");
  const [aiStructured, setAiStructured] = useState(false);

  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Audio recording
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  async function toggleRecording() {
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const dataUrl = String(reader.result || "");
          const base64 = dataUrl.split(",")[1];
          if (!base64) return;
          setTranscribing(true);
          setAiError(null);
          try {
            const text = await transcribeAudioWithAi(base64, blob.type || "audio/webm");
            setRawText((prev) => (prev ? `${prev}\n${text}` : text));
            notify("Áudio transcrito pela IA.");
          } catch (err) {
            const msg = err instanceof Error ? err.message : "Erro ao transcrever áudio.";
            setAiError(msg);
          } finally {
            setTranscribing(false);
          }
        };
        reader.readAsDataURL(blob);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      notify("Permita o acesso ao microfone no navegador para gravar o relato.", "warning");
    }
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    files.forEach((file) => {
      const isImage = file.type.startsWith("image/");
      const isVideo = file.type.startsWith("video/");
      if (isImage) {
        const reader = new FileReader();
        reader.onloadend = () => {
          setMedia((prev) => [
            ...prev,
            {
              id: generateId("med"),
              type: "foto",
              name: file.name,
              url: String(reader.result || ""),
              createdAt: new Date().toISOString(),
              visibleToClient: true,
            },
          ]);
        };
        reader.readAsDataURL(file);
      } else {
        setMedia((prev) => [
          ...prev,
          {
            id: generateId("med"),
            type: isVideo ? "video" : "anexo",
            name: file.name,
            url: "",
            createdAt: new Date().toISOString(),
            visibleToClient: false,
          },
        ]);
      }
    });
    e.target.value = "";
  }

  async function handleOrganizeWithAi() {
    if (!rawText.trim()) {
      notify("Digite ou grave um relato de campo primeiro.", "warning");
      return;
    }
    setAiLoading(true);
    setAiError(null);
    try {
      const proj = state.projects.find((p) => p.id === projectId);
      const parsed = await parseDiaryWithAi({
        rawText,
        projectName: proj?.name || "Obra",
        date,
        responsible,
      });
      setTitle(parsed.titulo);
      setWeather(parsed.clima);
      setActivities(parsed.atividades || []);
      setTeamCount(parsed.equipeQuantidade || 0);
      setTeamDetails(parsed.equipeDetalhes || "");
      setMaterialsReceived(parsed.materiaisRecebidos || []);
      setOccurrences(parsed.ocorrencias || []);
      setObservations(parsed.observacoes || "");
      setNextDaySuggestion(parsed.sugestaoProximoDia || "");
      setAiStructured(true);
      notify("Registro estruturado pelo Agente de Diário. Revise antes de aprovar.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro ao estruturar com IA.";
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  }

  function saveEntry(status: "rascunho" | "revisao" | "aprovado") {
    const activeProj = projectId || state.projects[0]?.id || "";
    if (!activeProj) {
      notify("Cadastre uma obra primeiro antes de registrar um diário.", "warning");
      return;
    }
    if (!rawText.trim() && !title.trim()) {
      notify("Escreva o relato do dia antes de salvar.", "warning");
      return;
    }
    addDiaryEntry({
      projectId: activeProj,
      date,
      responsible,
      rawText,
      title: title || rawText.slice(0, 68),
      weather: weather || "Não informado",
      activities: activities.length ? activities : [rawText.trim()],
      teamCount,
      teamDetails,
      materialsReceived,
      occurrences,
      observations,
      nextDaySuggestion,
      media,
      status,
      aiStructured,
      approvedBy: status === "aprovado" ? state.company.ownerName : undefined,
      approvedAt: status === "aprovado" ? new Date().toISOString() : undefined,
      visibleToClient: status === "aprovado",
    });
    setRawText("");
    setTitle("");
    setWeather("");
    setActivities([]);
    setTeamCount(0);
    setTeamDetails("");
    setMaterialsReceived([]);
    setOccurrences([]);
    setObservations("");
    setNextDaySuggestion("");
    setMedia([]);
    setAiStructured(false);
  }

  const entries = useMemo(() => {
    return state.diaryEntries.filter((d) => {
      if (projectFilter !== "todas" && d.projectId !== projectFilter) return false;
      if (statusFilter !== "todos" && d.status !== statusFilter) return false;
      return true;
    });
  }, [projectFilter, state.diaryEntries, statusFilter]);

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Diário de Obra Inteligente"
        description="Registre acontecimentos por texto, áudio transcrito, fotos e anexos. A IA organiza o relato para revisão e aprovação oficial."
      />

      {/* Composer */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">Obra</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Data</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Responsável</label>
            <input
              value={responsible}
              onChange={(e) => setResponsible(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-xs font-medium text-slate-700">Relato de campo (texto livre ou áudio)</label>
          <textarea
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder='Ex: "Hoje terminamos a alvenaria do bloco A. Trabalharam 6 funcionários e recebemos entrega de 40 sacos de cimento e 1.200 blocos..."'
            className="mt-1 w-full rounded-md border border-slate-300 px-3.5 py-2.5 text-sm leading-relaxed focus:border-[#1E40AF] focus:outline-none"
          />
        </div>

        {media.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {media.map((m) => (
              <div
                key={m.id}
                className="relative flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 p-1.5 pr-3 text-xs"
              >
                {m.type === "foto" && m.url ? (
                  <img src={m.url} alt={m.name} className="h-10 w-10 rounded object-cover" />
                ) : (
                  <Paperclip className="h-4 w-4 text-slate-500 ml-1" />
                )}
                <span className="max-w-[140px] truncate text-slate-700">{m.name}</span>
                <button
                  type="button"
                  onClick={() => setMedia((prev) => prev.filter((x) => x.id !== m.id))}
                  className="text-slate-400 hover:text-red-600"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        {aiError && (
          <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
            {aiError}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleRecording}
              disabled={transcribing}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                recording
                  ? "border-red-600 bg-red-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {transcribing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : recording ? (
                <Square className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
              {transcribing ? "Transcrevendo..." : recording ? "Parar áudio" : "Gravar áudio"}
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Upload className="h-3.5 w-3.5" />
              Fotos, vídeo ou anexo
              <input type="file" multiple accept="image/*,video/*,.pdf,.doc,.docx" className="hidden" onChange={handleFileUpload} />
            </label>

            <button
              type="button"
              onClick={handleOrganizeWithAi}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {aiLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Bot className="h-3.5 w-3.5" />}
              {aiLoading ? "Organizando com IA..." : "Estruturar com IA"}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => saveEntry("revisao")}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Enviar p/ revisão
            </button>
            <button
              type="button"
              onClick={() => saveEntry("aprovado")}
              className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              Aprovar e registrar
            </button>
          </div>
        </div>

        {/* Structured Review Preview */}
        {(aiStructured || title) && (
          <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-900">Revisão do registro estruturado</span>
              <span className="text-[#1E40AF] font-medium">Organizado pela IA — revise antes de aprovar</span>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-500">Título</label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500">Clima</label>
                <input
                  value={weather}
                  onChange={(e) => setWeather(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs text-slate-500">Equipe (qtd)</label>
                <input
                  type="number"
                  value={teamCount}
                  onChange={(e) => setTeamCount(Number(e.target.value))}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-slate-500">Detalhes da equipe</label>
                <input
                  value={teamDetails}
                  onChange={(e) => setTeamDetails(e.target.value)}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
              <div>
                <label className="text-slate-500">Atividades (1 por linha)</label>
                <textarea
                  rows={3}
                  value={activities.join("\n")}
                  onChange={(e) => setActivities(e.target.value.split("\n").filter(Boolean))}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-slate-500">Materiais recebidos</label>
                <textarea
                  rows={3}
                  value={materialsReceived.join("\n")}
                  onChange={(e) => setMaterialsReceived(e.target.value.split("\n").filter(Boolean))}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="text-slate-500">Ocorrências</label>
                <textarea
                  rows={3}
                  value={occurrences.join("\n")}
                  onChange={(e) => setOccurrences(e.target.value.split("\n").filter(Boolean))}
                  className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            {nextDaySuggestion && (
              <div className="mt-3 text-xs text-slate-600">
                <span className="font-medium text-slate-800">Sugestão para amanhã:</span> {nextDaySuggestion}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="mt-7 mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">Histórico de registros</h2>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
          >
            <option value="todas">Todas as obras</option>
            {state.projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs"
          >
            <option value="todos">Todos os status</option>
            <option value="aprovado">Aprovados</option>
            <option value="revisao">Em revisão</option>
            <option value="rascunho">Rascunhos</option>
          </select>
        </div>
      </div>

      {entries.length === 0 ? (
        <EmptyState
          title="Nenhum registro encontrado"
          description="Use o formulário acima para registrar o diário de obra com texto, áudio ou fotografias."
        />
      ) : (
        <div className="space-y-4">
          {entries.map((entry) => {
            const proj = state.projects.find((p) => p.id === entry.projectId);
            return (
              <div key={entry.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-800">{formatDateBR(entry.date)}</span>
                      <span className="mx-1.5">·</span>
                      <span>{proj?.name || "Obra"}</span>
                      <span className="mx-1.5">·</span>
                      <span>{entry.responsible}</span>
                      <span className="mx-1.5">·</span>
                      <span>{entry.weather}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">{entry.title}</h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-medium ${
                        entry.status === "aprovado"
                          ? "text-[#15803D]"
                          : entry.status === "revisao"
                            ? "text-[#B45309]"
                            : "text-slate-500"
                      }`}
                    >
                      {entry.status === "aprovado"
                        ? "Aprovado"
                        : entry.status === "revisao"
                          ? "Aguardando revisão"
                          : "Rascunho"}
                    </span>
                    {entry.status !== "aprovado" && (
                      <button
                        type="button"
                        onClick={() =>
                          updateDiaryEntry(entry.id, {
                            status: "aprovado",
                            approvedBy: state.company.ownerName,
                            approvedAt: new Date().toISOString(),
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-300 px-2.5 py-1 text-xs font-medium text-[#15803D] hover:bg-emerald-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Aprovar
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        updateDiaryEntry(entry.id, { visibleToClient: !entry.visibleToClient })
                      }
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium ${
                        entry.visibleToClient
                          ? "border-[#1E40AF]/40 text-[#1E40AF] bg-[#1E40AF]/5"
                          : "border-slate-200 text-slate-600"
                      }`}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {entry.visibleToClient ? "No portal" : "Interno"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteDiaryEntry(entry.id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Excluir registro"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 text-sm md:grid-cols-3">
                  <div>
                    <div className="text-xs font-medium text-slate-500">Atividades executadas</div>
                    <ul className="mt-1.5 list-disc space-y-1 pl-4 text-slate-700 text-xs leading-relaxed">
                      {entry.activities.map((a, i) => (
                        <li key={i}>{a}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">
                      Equipe presente ({entry.teamCount})
                    </div>
                    <p className="mt-1.5 text-xs text-slate-700">
                      {entry.teamDetails || "Sem detalhamento registrado."}
                    </p>
                    <div className="mt-3 text-xs font-medium text-slate-500">Materiais recebidos</div>
                    <p className="mt-1 text-xs text-slate-700">
                      {entry.materialsReceived.length
                        ? entry.materialsReceived.join(" · ")
                        : "Nenhum recebimento"}
                    </p>
                  </div>
                  <div>
                    <div className="text-xs font-medium text-slate-500">Ocorrências e observações</div>
                    {entry.occurrences.length > 0 && (
                      <ul className="mt-1.5 space-y-1 text-xs text-[#B91C1C]">
                        {entry.occurrences.map((o, i) => (
                          <li key={i}>• {o}</li>
                        ))}
                      </ul>
                    )}
                    <p className="mt-1.5 text-xs text-slate-600">{entry.observations}</p>
                    {entry.media.filter((m) => m.type === "foto").length > 0 && (
                      <div className="mt-3 flex gap-2">
                        {entry.media
                          .filter((m) => m.type === "foto")
                          .slice(0, 3)
                          .map((m) => (
                            <div key={m.id} className="h-14 w-20 overflow-hidden rounded border border-slate-200">
                              <SafeImage src={m.url} alt={m.name} className="h-full w-full object-cover" />
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
