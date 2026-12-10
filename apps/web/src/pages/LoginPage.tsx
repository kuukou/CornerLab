import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import {
  applyEmailLink, currentUser, diagnoseAuthConnection, loadPublicAuthConfig, recover, register, signIn, signInGoogle, signOut,
  updatePassword, type PublicAuthConfig, type PublicUser,
} from "@/auth/firebaseAuth";

type Mode = "login" | "signup" | "recover" | "reset" | "verify";
export function LoginPage() {
  const location = useLocation();
  const [config, setConfig] = useState<PublicAuthConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [recoverMode, setRecoverMode] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [passwordAgain, setPasswordAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [diagnostic, setDiagnostic] = useState("");
  const [diagnosing, setDiagnosing] = useState(false);
  const action = new URLSearchParams(location.search);
  const actionMode = action.get("mode");
  const actionCode = action.get("oobCode") ?? "";
  const isReset = actionMode === "resetPassword" && !!actionCode;
  const isVerify = actionMode === "verifyEmail" && !!actionCode;

  useEffect(() => {
    let live = true;
    loadPublicAuthConfig().then(async (cfg) => {
      if (!live) return;
      setConfig(cfg);
      if (!cfg) return;
      if (isVerify) {
        await applyEmailLink(cfg, "verifyEmail", actionCode);
        if (live) setNotice("E-mail confirmado. Você já pode entrar.");
      } else if (isReset) {
        await applyEmailLink(cfg, "resetPassword", actionCode);
        if (live) setNotice("Escolha sua nova senha.");
      } else {
        const account = await currentUser(cfg);
        if (live) setUser(account);
      }
    }).catch(() => { if (live) setError("Não foi possível inicializar o Firebase. Confira o link ou tente novamente."); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [isReset, isVerify, actionCode]);

  const mode: Mode = isVerify ? "verify" : isReset ? "reset" : recoverMode ? "recover" :
    location.pathname === "/cadastro" ? "signup" : "login";
  const title = mode === "signup" ? "Criar conta" : mode === "recover" ? "Recuperar acesso" :
    mode === "reset" ? "Nova senha" : mode === "verify" ? "Confirmar e-mail" : "Entrar";

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || !config) return;
    setError("");
    setNotice("");
    setDiagnostic("");
    if ((mode === "signup" || mode === "reset") && password !== passwordAgain) {
      setError("As senhas não coincidem."); return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        if (name.trim().length < 2 || name.trim().length > 40) throw new Error("O nome deve ter entre 2 e 40 caracteres.");
        if (password.length < 12 || password.length > 128) throw new Error("Use uma senha entre 12 e 128 caracteres.");
        const result = await register(config, email.trim().toLowerCase(), password, name.trim());
        if (result.verificationSent) {
          setNotice("Conta criada! Confira seu e-mail para confirmar o cadastro antes de entrar.");
        } else {
          setNotice("A conta foi criada, mas não foi possível enviar o e-mail de confirmação. Não crie outra conta com o mesmo endereço.");
          setError("O envio da verificação falhou. O suporte ao reenvio será disponibilizado na tela de entrada.");
        }
      } else if (mode === "login") {
        setUser(await signIn(config, email.trim().toLowerCase(), password));
        setNotice("Você entrou na sua conta.");
      } else if (mode === "recover") {
        await recover(config, email.trim().toLowerCase());
        setNotice("Se houver uma conta com esse e-mail, você receberá instruções para redefinir a senha.");
      } else if (mode === "reset") {
        if (password.length < 12 || password.length > 128) throw new Error("Use uma senha entre 12 e 128 caracteres.");
        await updatePassword(config, actionCode, password);
        setNotice("Senha atualizada. Volte à tela de entrada.");
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Não foi possível concluir.";
      setError(message);
      if (message === "Não foi possível conectar ao Firebase.") {
        setDiagnostic(await diagnoseAuthConnection(config));
      }
    } finally { setPassword(""); setPasswordAgain(""); setBusy(false); }
  };

  const onGoogle = async () => {
    if (!config || busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      // signInWithPopup must be initiated from a direct click to avoid popup blockers.
      setUser(await signInGoogle());
      setNotice("Você entrou com sua conta Google.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao entrar com Google.");
    } finally { setBusy(false); }
  };
  const logout = async () => {
    if (!config || busy) return;
    setBusy(true);
    try { await signOut(config); setUser(null); setNotice("Sessão encerrada."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Falha ao sair."); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-page py-10 sm:py-16">
      <div className="corner-surface corner-screen-intro mx-auto max-w-lg rounded-3xl border border-line p-6 shadow-[0_26px_64px_-50px_var(--c-accent)] sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">CORNERLAB / COMUNIDADE</p>
        <h1 className="corner-title mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
        <p className="mt-2 text-sm text-muted">
          {mode === "signup" ? "Crie seu acesso pessoal ao CornerLab." :
            mode === "recover" ? "Vamos enviar um link para seu e-mail." :
            mode === "reset" ? "Defina uma senha segura." :
            mode === "verify" ? "Confirmação de conta." : "Entre com seu e-mail ou com Google."}
        </p>
        {loading && <p className="mt-6 text-sm text-muted" role="status">Carregando autenticação...</p>}
        {!loading && !config && <p className="mt-6 text-sm text-muted" role="status">
          Contas temporariamente indisponíveis. As estatísticas do CornerLab continuam públicas.
        </p>}
        {!loading && config && user && mode !== "reset" && mode !== "verify" && (
          <div className="mt-6 space-y-4">
            <p className="text-sm">Conectado como <strong>{user.displayName || user.email || "usuário"}</strong>.</p>
            <p className="text-xs text-muted">Sua conta não concede acesso administrativo aos dados e estatísticas.</p>
            <button type="button" disabled={busy} onClick={logout}
              className="press min-h-11 rounded-xl border border-line px-4 text-sm font-semibold hover:bg-hover disabled:opacity-50">
              Sair da conta
            </button>
          </div>
        )}
        {!loading && config && !user && mode !== "verify" && (
          <form className="mt-6 grid gap-4" onSubmit={onSubmit}>
            {mode === "signup" && <label className="grid gap-1.5 text-sm font-medium">
              Nome de exibição
              <input autoComplete="nickname" required minLength={2} maxLength={40}
                value={name} onChange={(event) => setName(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-text transition-colors focus:border-accent" />
            </label>}
            {mode !== "reset" && <label className="grid gap-1.5 text-sm font-medium">
              E-mail
              <input type="email" autoComplete="email" required maxLength={254}
                value={email} onChange={(event) => setEmail(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-text transition-colors focus:border-accent" />
            </label>}
            {mode !== "recover" && <label className="grid gap-1.5 text-sm font-medium">
              {mode === "reset" ? "Nova senha" : "Senha"}
              <input type="password" required minLength={mode === "login" ? 1 : 12} maxLength={128}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password} onChange={(event) => setPassword(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-text transition-colors focus:border-accent" />
            </label>}
            {(mode === "signup" || mode === "reset") && <label className="grid gap-1.5 text-sm font-medium">
              Confirmar senha
              <input type="password" required minLength={12} maxLength={128} autoComplete="new-password"
                value={passwordAgain} onChange={(event) => setPasswordAgain(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-line bg-bg px-3.5 text-base text-text transition-colors focus:border-accent" />
            </label>}
            <button type="submit" disabled={busy}
              className="corner-action press min-h-12 rounded-xl bg-accent px-4 text-sm font-bold text-on-accent hover:bg-accent-strong disabled:opacity-50">
              {busy ? "Processando..." : mode === "signup" ? "Criar conta" : mode === "recover" ? "Enviar link" :
                mode === "reset" ? "Salvar nova senha" : "Entrar"}
            </button>
          </form>
        )}
        {!loading && config && !user && (mode === "login" || mode === "signup") && (
          <div className="mt-4">
            <p className="mb-3 text-center text-xs text-muted">ou continue com</p>
            <button type="button" disabled={busy} onClick={onGoogle}
              className="press flex min-h-12 w-full items-center justify-center rounded-xl border border-line px-4 text-sm font-semibold hover:border-accent/40 hover:bg-hover disabled:opacity-50">
              Entrar com Google
            </button>
          </div>
        )}
        {notice && <p className="mt-4 text-sm text-muted" role="status">{notice}</p>}
        {error && <p className="mt-4 text-sm text-negative" role="alert">{error}</p>}
        {diagnostic && <p className="mt-3 text-xs text-muted" role="status">{diagnostic}</p>}
        {!loading && config && <div className="mt-4">
          <button type="button" disabled={busy || diagnosing}
            onClick={async () => {
              setDiagnosing(true);
              try { setDiagnostic(await diagnoseAuthConnection(config)); }
              finally { setDiagnosing(false); }
            }}
            className="text-xs text-muted underline underline-offset-4 disabled:opacity-50">
            {diagnosing ? "Testando conexão..." : "Testar conexão com Firebase (sem enviar dados pessoais)"}
          </button>
        </div>}
        {mode !== "reset" && mode !== "verify" && <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          {mode !== "login" && <Link to="/entrar" onClick={() => { setRecoverMode(false); setError(""); setNotice(""); }}
            className="text-muted underline underline-offset-4">Entrar</Link>}
          {mode !== "signup" && <Link to="/cadastro" onClick={() => { setRecoverMode(false); setError(""); setNotice(""); }}
            className="text-muted underline underline-offset-4">Criar conta</Link>}
          {mode === "login" && <button type="button" onClick={() => { setRecoverMode(true); setError(""); setNotice(""); }}
            className="text-muted underline underline-offset-4">Esqueci a senha</button>}
        </div>}
        <Link to="/" className="mt-7 inline-block text-sm text-muted underline underline-offset-4 hover:text-text">
          Voltar ao CornerLab
        </Link>
      </div>
    </div>
  );
}
