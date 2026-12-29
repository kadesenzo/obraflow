import { useState } from "react";
import { Plus, Trash2, FileText } from "lucide-react";
import { useStore } from "../context/StoreContext";
import {
  DOCUMENT_CATEGORY_LABELS,
  formatDateBR,
  OS_STATUS_META,
  PROJECT_STATUS_META,
  todayISO,
} from "../lib/format";
import { EmptyState, PageHeader, SafeImage } from "./ui";

export function ClientPortalView() {
  const { state, updateProject, addAnnouncement, deleteAnnouncement, setActiveModule } = useStore();
  const [projectId, setProjectId] = useState(state.projects[0]?.id || "");
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState("");
  const [noticeMsg, setNoticeMsg] = useState("");

  const isClient = state.activeRole === "cliente";
  const project = state.projects.find((p) => p.id === projectId) || state.projects[0];
  if (!project) {
    return (
      <div className="animate-view-enter">
        <PageHeader
          title="Portal do Cliente"
          description="Ambiente dedicado para seus clientes acompanharem evolução, fotos, cronograma, documentos e comunicados."
        />
        <EmptyState
          title="Nenhuma obra cadastrada"
          description="Cadastre uma obra primeiro para configurar a visibilidade e visualizar o Portal do Cliente."
          actionLabel={isClient ? undefined : "Cadastrar primeira obra"}
          onAction={isClient ? undefined : () => setActiveModule("obras")}
        />
      </div>
    );
  }

  const vis = project.clientVisibleSections;
  const stages = state.scheduleStages
    .filter((s) => s.projectId === project.id)
    .sort((a, b) => a.order - b.order);
  const photos = state.diaryEntries
    .filter((d) => d.projectId === project.id && d.visibleToClient)
    .flatMap((d) =>
      d.media.filter((m) => m.type === "foto").map((m) => ({ ...m, date: d.date, title: d.title }))
    );
  const docs = state.documents.filter((d) => d.projectId === project.id && d.visibleToClient);
  const reports = state.savedReports.filter((r) => r.projectId === project.id && r.visibleToClient);
  const workOrders = state.workOrders.filter((w) => w.projectId === project.id && w.visibleToClient);
  const announcements = state.announcements.filter((a) => a.projectId === project.id);

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Portal do Cliente"
        description={
          isClient
            ? `Acompanhamento transparente de ${project.name}.`
            : "Pré-visualize o ambiente entregue ao cliente e defina exatamente quais seções ficam visíveis."
        }
        actions={
          <>
            <select
              value={project.id}
              onChange={(e) => setProjectId(e.target.value)}
              className="h-9 rounded-md border border-slate-300 bg-white px-3 text-sm"
            >
              {state.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            {!isClient && (
              <button
                type="button"
                onClick={() => setShowAdminPanel(!showAdminPanel)}
                className="h-9 rounded-md bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                {showAdminPanel ? "Ocultar controles" : "Configurar visibilidade"}
              </button>
            )}
          </>
        }
      />

      {!isClient && showAdminPanel && (
        <div className="mb-6 rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Seções liberadas para o cliente</h3>
          <div className="mt-3 flex flex-wrap gap-3 text-xs">
            {(
              [
                ["progresso", "Progresso geral"],
                ["fotos", "Fotografias"],
                ["cronograma", "Cronograma"],
                ["relatorios", "Relatórios"],
                ["documentos", "Documentos"],
                ["os", "Ordens de Serviço"],
                ["comunicados", "Comunicados"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="inline-flex cursor-pointer items-center gap-2 rounded border border-slate-200 px-3 py-2">
                <input
                  type="checkbox"
                  checked={vis[key]}
                  onChange={() =>
                    updateProject(project.id, {
                      clientVisibleSections: { ...vis, [key]: !vis[key] },
                    })
                  }
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <form
            className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-12"
            onSubmit={(e) => {
              e.preventDefault();
              if (!noticeTitle.trim() || !noticeMsg.trim()) return;
              addAnnouncement({
                projectId: project.id,
                title: noticeTitle,
                message: noticeMsg,
                author: state.company.ownerName,
                date: todayISO(),
              });
              setNoticeTitle("");
              setNoticeMsg("");
            }}
          >
            <input
              placeholder="Título do comunicado ao cliente"
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-xs sm:col-span-4"
            />
            <input
              placeholder="Mensagem curta para o cliente..."
              value={noticeMsg}
              onChange={(e) => setNoticeMsg(e.target.value)}
              className="rounded-md border border-slate-300 px-3 py-2 text-xs sm:col-span-6"
            />
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-1 rounded-md bg-[#1E40AF] px-3 py-2 text-xs font-medium text-white sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              Publicar
            </button>
          </form>
        </div>
      )}

      {/* Client-facing Hero */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="aspect-[16/9] lg:aspect-auto lg:col-span-5 bg-slate-100">
            <SafeImage src={project.imageUrl} alt={project.name} className="h-full w-full object-cover" />
          </div>
          <div className="flex flex-col justify-between p-6 lg:col-span-7">
            <div>
              <div className="text-xs text-slate-500">
                {state.company.name} · <span className={`font-medium ${PROJECT_STATUS_META[project.status].color}`}>{PROJECT_STATUS_META[project.status].label}</span>
              </div>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{project.name}</h2>
              <p className="mt-1 text-sm text-slate-600">{project.address} — {project.city}</p>
              <p className="mt-2 text-xs text-slate-500">Engenheiro responsável: {project.engineerName}</p>
            </div>

            {vis.progresso && (
              <div className="mt-6">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-slate-600">Evolução total da obra</span>
                  <span className="font-mono text-2xl font-bold text-[#1E40AF] tabular-nums">{project.progress}%</span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full rounded-full bg-[#1E40AF]" style={{ width: `${project.progress}%` }} />
                </div>
                <div className="mt-2 flex justify-between text-xs text-slate-500 font-mono tabular-nums">
                  <span>Início: {formatDateBR(project.startDate)}</span>
                  <span>Previsão: {formatDateBR(project.expectedEndDate)}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {vis.cronograma && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Etapas e cronograma</h3>
              <div className="mt-4 space-y-3">
                {stages.map((s) => (
                  <div key={s.id} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-800">{s.order}. {s.name}</span>
                      <span className="font-mono text-slate-600 tabular-nums">{s.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${s.progress === 100 ? "bg-[#15803D]" : s.status === "atrasada" ? "bg-[#B91C1C]" : "bg-[#1E40AF]"}`}
                        style={{ width: `${s.progress}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {vis.fotos && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Fotografias liberadas</h3>
              {photos.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">Nenhuma foto liberada até o momento.</p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {photos.map((ph) => (
                    <div key={ph.id} className="overflow-hidden rounded-md border border-slate-200">
                      <SafeImage src={ph.url} alt={ph.name} className="aspect-[4/3] w-full object-cover" />
                      <div className="p-2.5">
                        <div className="text-xs font-medium text-slate-900">{ph.title}</div>
                        <div className="text-[11px] text-slate-500">{formatDateBR(ph.date)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-5">
          {vis.comunicados && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Comunicados</h3>
              <div className="mt-3 space-y-3">
                {announcements.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhum comunicado recente.</p>
                ) : (
                  announcements.map((a) => (
                    <div key={a.id} className="border-b border-slate-100 pb-3 last:border-b-0 last:pb-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-semibold text-slate-900">{a.title}</div>
                        {!isClient && (
                          <button
                            type="button"
                            onClick={() => deleteAnnouncement(a.id)}
                            className="text-slate-300 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-600">{a.message}</p>
                      <div className="mt-1 text-[11px] text-slate-400">
                        {a.author} · {formatDateBR(a.date)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {vis.relatorios && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Relatórios liberados</h3>
              <div className="mt-3 space-y-2.5 text-xs">
                {reports.length === 0 ? (
                  <p className="text-slate-500">Nenhum relatório publicado para esta obra.</p>
                ) : (
                  reports.map((r) => (
                    <div key={r.id} className="rounded border border-slate-200 p-3">
                      <div className="font-semibold text-slate-900">{r.title}</div>
                      <div className="text-slate-500">{r.periodLabel}</div>
                      <p className="mt-1 text-slate-700 leading-relaxed">{r.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {vis.documentos && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Documentos</h3>
              <div className="mt-3 divide-y divide-slate-100">
                {docs.length === 0 ? (
                  <p className="text-xs text-slate-500">Nenhum documento liberado.</p>
                ) : (
                  docs.map((d) => (
                    <div key={d.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{d.name}</div>
                          <div className="text-slate-500">{DOCUMENT_CATEGORY_LABELS[d.category]} · {d.version}</div>
                        </div>
                      </div>
                      {d.dataUrl && (
                        <a href={d.dataUrl} download={d.name} className="font-medium text-[#1E40AF] hover:underline shrink-0 ml-2">
                          Baixar
                        </a>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {vis.os && workOrders.length > 0 && (
            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <h3 className="text-base font-semibold text-slate-900">Serviços e Notas liberadas</h3>
              <div className="mt-3 divide-y divide-slate-100 text-xs">
                {workOrders.map((w) => (
                  <div key={w.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <div className="font-mono text-slate-500">{w.number}</div>
                      <div className="font-medium text-slate-900">{w.title}</div>
                    </div>
                    <span className={`font-medium ${OS_STATUS_META[w.status].color}`}>
                      {OS_STATUS_META[w.status].label}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
