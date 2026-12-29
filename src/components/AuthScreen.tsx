import React, { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useStore } from "../context/StoreContext";
import { downloadBuildFlowManualPdf } from "../lib/manualPdf";
import type { CompanySettings } from "../types";
import { SafeImage } from "./ui";

export function AuthScreen() {
  const { supabaseStatus, refreshHealth, registerAccount, loginAccount, notify } = useStore();
  const [mode, setMode] = useState<"cadastro" | "entrar">("entrar");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  const [reg, setReg] = useState({
    name: "",
    email: "",
    password: "",
    companyName: "",
    cnpj: "",
    city: "",
    whatsappNumber: "",
    plan: "professional" as CompanySettings["plan"],
  });

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await registerAccount(reg);
      if (!res.ok) {
        setError(res.error || "Não foi possível criar a conta.");
      } else if (res.needsEmailConfirmation) {
        setInfoMsg(
          res.message ||
            "Conta criada! Confirme seu e-mail e depois acesse pela aba Entrar."
        );
        setMode("entrar");
        setLoginEmail(reg.email);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setLoading(true);
    try {
      const res = await loginAccount(loginEmail, loginPassword);
      if (!res.ok) setError(res.error || "Credenciais inválidas.");
    } finally {
      setLoading(false);
    }
  }

  function handleDownloadManual() {
    downloadBuildFlowManualPdf(reg.companyName || undefined);
    notify("Manual em PDF baixado (Manual-BuildFlow-AI.pdf).");
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Visual Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-[#11161F] p-10 text-white">
        <SafeImage
          src="/src/assets/images/obra_comercial_norte_1798508068122.jpg"
          alt="Obra corporativa em construção"
          className="absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B0F17] via-[#0B0F17]/75 to-[#0B0F17]/55" />

        <div className="relative z-10">
          <div className="font-display text-2xl font-bold tracking-tight">BuildFlow AI</div>
          <p className="mt-1 text-xs text-slate-300">Gestão inteligente de obras e construtoras</p>
        </div>

        <div className="relative z-10 max-w-md space-y-5">
          <h1 className="font-display text-3xl font-bold leading-tight text-white">
            Sua construtora organizada em um único ambiente.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Cadastre sua empresa para começar do zero com obras, diário de obra com áudio e IA,
            cronograma Gantt, notas e ordens de serviço (OS), financeiro, estoque, compras,
            equipes, documentos e portal do cliente.
          </p>

          <div className="border-t border-white/15 pt-5 text-xs text-slate-300 space-y-2">
            <div>01. Comece limpo — cadastre apenas dados reais da sua empresa</div>
            <div>02. Dados salvos na nuvem com Supabase e isolamento por construtora</div>
            <div>03. Autenticação segura com acesso protegido por senha</div>
          </div>

          <button
            type="button"
            onClick={handleDownloadManual}
            className="inline-flex items-center gap-2 rounded-md border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-medium text-white hover:bg-white/20 transition-colors"
          >
            <Download className="h-4 w-4" />
            Baixar Manual de Uso (PDF)
          </button>
        </div>

        <div className="relative z-10 text-xs text-slate-400">
          BuildFlow AI · Plataforma SaaS Vertical de Construção Civil
        </div>
      </div>

      {/* Right Auth / Registration Form Panel */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-10 lg:col-span-7 lg:px-16">
        <div className="mx-auto w-full max-w-lg">
          {/* Mobile Brand & PDF Shortcut */}
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <span className="font-display text-xl font-bold text-slate-900">BuildFlow AI</span>
            <button
              type="button"
              onClick={handleDownloadManual}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              <Download className="h-3.5 w-3.5" />
              Manual PDF
            </button>
          </div>

          {/* Backend / Supabase Connection Notice */}
          {supabaseStatus.checked && !supabaseStatus.backendReachable && (
            <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
              <div className="font-semibold">Servidor da API indisponível neste link</div>
              <p className="mt-1 leading-relaxed text-amber-800">
                O backend não respondeu em <span className="font-mono">/api/health</span> neste
                endereço. Abra o <strong>preview de desenvolvimento</strong> (ou publique/atualize o
                app se estiver usando o link compartilhado).
              </p>
              <button
                type="button"
                onClick={() => void refreshHealth()}
                className="mt-2 font-medium text-amber-950 underline"
              >
                Verificar conexão novamente
              </button>
            </div>
          )}

          {supabaseStatus.checked &&
            supabaseStatus.backendReachable &&
            !supabaseStatus.configured && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <div className="font-semibold">Aguardando variáveis do Supabase</div>
                <p className="mt-1 leading-relaxed text-amber-800">
                  Adicione <span className="font-mono">SUPABASE_URL</span> e{" "}
                  <span className="font-mono">SUPABASE_ANON_KEY</span> em{" "}
                  <strong>Settings &gt; Secrets</strong> e recarregue o aplicativo.
                </p>
                <button
                  type="button"
                  onClick={() => void refreshHealth()}
                  className="mt-2 font-medium text-amber-950 underline"
                >
                  Verificar conexão novamente
                </button>
              </div>
            )}

          {supabaseStatus.checked &&
            supabaseStatus.backendReachable &&
            supabaseStatus.configured &&
            !supabaseStatus.schemaReady && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <div className="font-semibold">Falta criar as tabelas no Supabase</div>
                <p className="mt-1 leading-relaxed text-amber-800">
                  Conexão detectada! Agora execute o conteúdo do arquivo{" "}
                  <span className="font-mono">supabase/schema.sql</span> no{" "}
                  <strong>SQL Editor</strong> do seu projeto Supabase.
                </p>
                <button
                  type="button"
                  onClick={() => void refreshHealth()}
                  className="mt-2 font-medium text-amber-950 underline"
                >
                  Já executei — verificar novamente
                </button>
              </div>
            )}

          {/* Segmented Switcher */}
          <div className="mb-6 flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setMode("cadastro");
                setError(null);
                setInfoMsg(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                mode === "cadastro"
                  ? "bg-[#1E40AF] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Criar conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("entrar");
                setError(null);
                setInfoMsg(null);
              }}
              className={`flex-1 rounded-md py-2 text-sm font-medium transition-colors ${
                mode === "entrar"
                  ? "bg-[#1E40AF] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Entrar
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            {mode === "cadastro" ? (
              <form className="space-y-4" onSubmit={handleRegister}>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Cadastre sua construtora
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Seu painel abrirá completamente zerado para você iniciar sua operação real.
                  </p>
                </div>

                {error && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Seu nome completo *</label>
                    <input
                      required
                      value={reg.name}
                      onChange={(e) => setReg({ ...reg, name: e.target.value })}
                      placeholder="Ex: Carlos Mendes"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Nome da construtora *</label>
                    <input
                      required
                      value={reg.companyName}
                      onChange={(e) => setReg({ ...reg, companyName: e.target.value })}
                      placeholder="Ex: Construtora Mendes Ltda"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">E-mail de acesso *</label>
                    <input
                      required
                      type="email"
                      value={reg.email}
                      onChange={(e) => setReg({ ...reg, email: e.target.value })}
                      placeholder="voce@suaempresa.com.br"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Senha (mín. 6 caracteres) *</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      value={reg.password}
                      onChange={(e) => setReg({ ...reg, password: e.target.value })}
                      placeholder="••••••"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">CNPJ (opcional)</label>
                    <input
                      value={reg.cnpj}
                      onChange={(e) => setReg({ ...reg, cnpj: e.target.value })}
                      placeholder="00.000.000/0001-00"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Cidade / UF</label>
                    <input
                      value={reg.city}
                      onChange={(e) => setReg({ ...reg, city: e.target.value })}
                      placeholder="São Paulo, SP"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">WhatsApp</label>
                    <input
                      value={reg.whatsappNumber}
                      onChange={(e) => setReg({ ...reg, whatsappNumber: e.target.value })}
                      placeholder="(11) 99999-9999"
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-xs focus:border-[#1E40AF] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">Plano inicial</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ["starter", "Starter", "R$ 149/mês"],
                        ["professional", "Professional", "R$ 299/mês"],
                        ["enterprise", "Enterprise", "R$ 599+/mês"],
                      ] as const
                    ).map(([id, label, price]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setReg({ ...reg, plan: id })}
                        className={`rounded-md border px-2.5 py-2 text-left transition-colors ${
                          reg.plan === id
                            ? "border-[#1E40AF] bg-[#1E40AF]/[0.05] text-[#1E40AF]"
                            : "border-slate-200 text-slate-700 hover:border-slate-400"
                        }`}
                      >
                        <div className="text-xs font-semibold">{label}</div>
                        <div className="font-mono text-[11px] opacity-80">{price}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Criar conta e acessar painel
                </button>
              </form>
            ) : (
              <form className="space-y-4" onSubmit={handleLogin}>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Acessar sua conta
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Entre com o e-mail e senha da sua conta na BuildFlow AI.
                  </p>
                </div>

                {infoMsg && (
                  <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                    {infoMsg}
                  </div>
                )}

                {error && (
                  <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700">E-mail</label>
                  <input
                    required
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="voce@suaempresa.com.br"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Senha</label>
                  <input
                    required
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-[#1E40AF] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#1E40AF] px-4 text-sm font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60 transition-colors"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  Entrar na plataforma
                </button>

                <p className="text-center text-xs text-slate-500">
                  Primeira vez aqui?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setMode("cadastro");
                      setError(null);
                      setInfoMsg(null);
                    }}
                    className="font-medium text-[#1E40AF] hover:underline"
                  >
                    Crie a conta da sua construtora
                  </button>
                </p>
              </form>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              {!supabaseStatus.backendReachable
                ? "API offline neste endereço — use o preview de desenvolvimento ou publique o app"
                : supabaseStatus.configured
                  ? supabaseStatus.schemaReady
                    ? "Conectado ao Supabase · Sem dados de exemplo pré-carregados"
                    : "Supabase conectado · Execute supabase/schema.sql para ativar tabelas"
                  : "Configure SUPABASE_URL e SUPABASE_ANON_KEY em Settings > Secrets"}
            </span>
            <button
              type="button"
              onClick={handleDownloadManual}
              className="inline-flex items-center gap-1 font-medium text-[#1E40AF] hover:underline"
            >
              <Download className="h-3.5 w-3.5" />
              Baixar Manual PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
