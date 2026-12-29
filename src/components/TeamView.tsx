import React, { useState } from "react";
import { Plus, Clock, Shield, Trash2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { formatBRL, formatDateBR, todayISO } from "../lib/format";
import { ROLE_LABELS, ROLE_PERMISSIONS, type UserRole } from "../types";
import { Modal, PageHeader, SafeImage } from "./ui";

export function TeamView() {
  const { state, addEmployee, deleteEmployee, addTimeLog, setActiveRole } = useStore();
  const [showEmpModal, setShowEmpModal] = useState(false);
  const [showTimeModal, setShowTimeModal] = useState(false);
  const [tab, setTab] = useState<"pessoas" | "horas" | "permissoes">("pessoas");

  const [empForm, setEmpForm] = useState({
    name: "",
    roleTitle: "",
    systemRole: "mestre" as UserRole,
    team: "Operacional",
    phone: "",
    email: "",
    document: "",
    hourlyRate: 50,
    allocatedProjectIds: [] as string[],
  });

  const [timeForm, setTimeForm] = useState({
    employeeId: state.employees[0]?.id || "",
    projectId: state.projects[0]?.id || "",
    date: todayISO(),
    hours: 8,
    activity: "",
  });

  return (
    <div className="animate-view-enter">
      <PageHeader
        title="Funcionários, Equipes e Permissões"
        description="Gerencie cadastros, alocação por obra, controle de horas trabalhadas e níveis de acesso por cargo."
        actions={
          <>
            <button
              type="button"
              onClick={() => setShowTimeModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Clock className="h-3.5 w-3.5" />
              Apontar horas
            </button>
            <button
              type="button"
              onClick={() => setShowEmpModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#1E40AF] px-3.5 text-sm font-medium text-white hover:bg-[#1D4ED8]"
            >
              <Plus className="h-4 w-4" />
              Novo funcionário
            </button>
          </>
        }
      />

      <div className="mb-5 flex items-center gap-1 border-b border-slate-200">
        {(
          [
            ["pessoas", "Equipe & Alocação"],
            ["horas", "Controle de horas"],
            ["permissoes", "Perfis e permissões (RBAC)"],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition-colors ${
              tab === k ? "border-[#1E40AF] text-[#1E40AF]" : "border-transparent text-slate-500 hover:text-slate-900"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "pessoas" && (
        state.employees.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Nenhum funcionário cadastrado</h3>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre engenheiros, mestres, financeiro e almoxarife para controlar alocações e horas.
            </p>
            <button
              type="button"
              onClick={() => setShowEmpModal(true)}
              className="mt-4 rounded-md bg-[#1E40AF] px-4 py-2 text-xs font-medium text-white"
            >
              Cadastrar primeiro funcionário
            </button>
          </div>
        ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {state.employees.map((e) => {
            const allocated = state.projects.filter((p) => e.allocatedProjectIds.includes(p.id));
            return (
              <div key={e.id} className="rounded-lg border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {e.avatarUrl ? (
                      <SafeImage src={e.avatarUrl} alt={e.name} className="h-11 w-11 rounded-full object-cover" />
                    ) : (
                      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                        {e.name
                          .split(" ")
                          .slice(0, 2)
                          .map((s) => s[0])
                          .join("")}
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-slate-900">{e.name}</div>
                      <div className="text-xs text-slate-500">{e.roleTitle}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteEmployee(e.id)}
                    className="text-slate-300 hover:text-red-600"
                    aria-label="Excluir funcionário"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
                  <div>
                    Equipe: <strong className="text-slate-800">{e.team}</strong> · Perfil:{" "}
                    <span className="text-[#1E40AF] font-medium">{ROLE_LABELS[e.systemRole]}</span>
                  </div>
                  <div className="font-mono">{e.phone} · {formatBRL(e.hourlyRate)}/h</div>
                  <div className="text-slate-500">{e.document}</div>
                  <div className="pt-1 text-slate-700">
                    Obras:{" "}
                    {allocated.length > 0 ? allocated.map((p) => p.code).join(", ") : "Escritório / Geral"}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        )
      )}

      {tab === "horas" && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-2.5 font-medium">Data</th>
                <th className="px-4 py-2.5 font-medium">Profissional</th>
                <th className="px-4 py-2.5 font-medium">Obra</th>
                <th className="px-4 py-2.5 font-medium">Atividade</th>
                <th className="px-4 py-2.5 text-right font-medium">Horas</th>
                <th className="px-5 py-2.5 text-right font-medium">Custo est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {state.timeLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-xs text-slate-500">
                    Nenhum apontamento de horas registrado ainda.
                  </td>
                </tr>
              ) : (
                state.timeLogs.map((tl) => {
                const emp = state.employees.find((e) => e.id === tl.employeeId);
                const proj = state.projects.find((p) => p.id === tl.projectId);
                return (
                  <tr key={tl.id}>
                    <td className="px-5 py-3 font-mono text-xs tabular-nums">{formatDateBR(tl.date)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{emp?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{proj?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{tl.activity}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums">{tl.hours}h</td>
                    <td className="px-5 py-3 text-right font-mono font-medium tabular-nums">
                      {formatBRL((emp?.hourlyRate || 0) * tl.hours)}
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "permissoes" && (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Shield className="h-4 w-4 text-[#1E40AF]" />
              Simulador de perfil ativo
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Teste imediatamente como o menu e os módulos se adaptam para cada nível de permissão.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                <button
                  key={role}
                  type="button"
                  onClick={() => setActiveRole(role)}
                  className={`rounded-md border px-3.5 py-2 text-xs font-medium transition-colors ${
                    state.activeRole === role
                      ? "border-[#1E40AF] bg-[#1E40AF] text-white"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {ROLE_LABELS[role]}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Perfil</th>
                  <th className="px-4 py-3 font-medium">Módulos liberados</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((role) => (
                  <tr key={role}>
                    <td className="px-4 py-3 font-semibold text-slate-900 whitespace-nowrap">
                      {ROLE_LABELS[role]}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {ROLE_PERMISSIONS[role].join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={showEmpModal} onClose={() => setShowEmpModal(false)} title="Cadastrar funcionário">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!empForm.name.trim()) return;
            addEmployee({
              ...empForm,
              status: "ativo",
              certifications: [],
            });
            setShowEmpModal(false);
          }}
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Nome completo</label>
              <input required value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Cargo</label>
              <input required value={empForm.roleTitle} onChange={(e) => setEmpForm({ ...empForm, roleTitle: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Perfil no sistema</label>
              <select value={empForm.systemRole} onChange={(e) => setEmpForm({ ...empForm, systemRole: e.target.value as UserRole })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Equipe</label>
              <input value={empForm.team} onChange={(e) => setEmpForm({ ...empForm, team: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Valor/hora (R$)</label>
              <input type="number" value={empForm.hourlyRate} onChange={(e) => setEmpForm({ ...empForm, hourlyRate: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Telefone</label>
              <input value={empForm.phone} onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">E-mail</label>
              <input type="email" value={empForm.email} onChange={(e) => setEmpForm({ ...empForm, email: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Documento / CREA / ASO</label>
              <input value={empForm.document} onChange={(e) => setEmpForm({ ...empForm, document: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowEmpModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Cadastrar</button>
          </div>
        </form>
      </Modal>

      <Modal open={showTimeModal} onClose={() => setShowTimeModal(false)} title="Apontar horas trabalhadas">
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            addTimeLog(timeForm);
            setShowTimeModal(false);
          }}
        >
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Profissional</label>
              <select value={timeForm.employeeId} onChange={(e) => setTimeForm({ ...timeForm, employeeId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {state.employees.map((e) => (
                  <option key={e.id} value={e.id}>{e.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Obra</label>
              <select value={timeForm.projectId} onChange={(e) => setTimeForm({ ...timeForm, projectId: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm">
                {state.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700">Data</label>
              <input type="date" value={timeForm.date} onChange={(e) => setTimeForm({ ...timeForm, date: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Horas</label>
              <input type="number" step="0.5" value={timeForm.hours} onChange={(e) => setTimeForm({ ...timeForm, hours: Number(e.target.value) })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm" />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Atividade executada</label>
            <input required value={timeForm.activity} onChange={(e) => setTimeForm({ ...timeForm, activity: e.target.value })} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setShowTimeModal(false)} className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancelar</button>
            <button type="submit" className="rounded-md bg-[#1E40AF] px-4 py-2 text-sm font-medium text-white">Registrar horas</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
