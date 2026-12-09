import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";

type AuthState =
  | { kind: "checking" }
  | { kind: "disabled" }
  | { kind: "signed-out"; siteKey: string }
  | { kind: "signed-in"; username: string; siteKey: string };

type TurnstileApi = {
  render: (container: HTMLElement, options: {
    sitekey: string; action: string; theme: "auto";
    callback: (token: string) => void;
    "expired-callback": () => void;
    "error-callback": () => void;
  }) => string;
  remove: (widgetId: string) => void;
  reset: (widgetId: string) => void;
};
declare global { interface Window { turnstile?: TurnstileApi } }

const scriptUrl = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function HumanCheck({ siteKey, onToken, attempt }: {
  siteKey: string;
  onToken: (token: string) => void;
  attempt: number;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);
  useEffect(() => {
    let active = true;
    const mount = () => {
      if (!active || !container.current || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(container.current, {
        sitekey: siteKey,
        action: "cornerlab_login",
        theme: "auto",
        callback: onToken,
        "expired-callback": () => onToken(""),
        "error-callback": () => onToken(""),
      });
    };
    let script = document.querySelector<HTMLScriptElement>('script[data-cornerlab-turnstile]');
    if (!script) {
      script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      script.dataset.cornerlabTurnstile = "true";
      document.head.appendChild(script);
    }
    script.addEventListener("load", mount);
    mount();
    return () => {
      active = false;
      script?.removeEventListener("load", mount);
      if (window.turnstile && widgetId.current) window.turnstile.remove(widgetId.current);
      widgetId.current = null;
    };
  }, [siteKey, onToken, attempt]);
  return <div className="min-h-16" ref={container} aria-label="Verificação de segurança" />;
}

export function LoginPage() {
  const [auth, setAuth] = useState<AuthState>({ kind: "checking" });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [challengeAttempt, setChallengeAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    fetch("/api/auth/status", { cache: "no-store", credentials: "same-origin" })
      .then(async (response) => {
        if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) {
          throw new Error("unavailable");
        }
        return response.json() as Promise<{ configured?: boolean; authenticated?: boolean; username?: string; turnstileSiteKey?: string }>;
      })
      .then((result) => {
        if (!live) return;
        setAuth(!result.configured || !result.turnstileSiteKey ? { kind: "disabled" } : result.authenticated && result.username
          ? { kind: "signed-in", username: result.username, siteKey: result.turnstileSiteKey } : { kind: "signed-out", siteKey: result.turnstileSiteKey });
      })
      .catch(() => live && setAuth({ kind: "disabled" }));
    return () => { live = false; };
  }, []);

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || auth.kind !== "signed-out" || !turnstileToken) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        cache: "no-store",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password, turnstileToken }),
      });
      if (!response.ok) throw new Error(response.status === 401 ? "Usuário ou senha incorretos." : "Não foi possível entrar.");
      const data = await response.json() as { username?: string };
      if (!data.username) throw new Error("Resposta inválida do servidor.");
      setAuth({ kind: "signed-in", username: data.username, siteKey: auth.siteKey });
      setPassword("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha na autenticação.");
      setPassword("");
    } finally {
      setTurnstileToken("");
      setChallengeAttempt((n) => n + 1);
      setBusy(false);
    }
  };

  const logout = async () => {
    if (busy || auth.kind !== "signed-in") return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST", credentials: "same-origin", cache: "no-store",
      });
      if (!response.ok) throw new Error("Falha ao encerrar a sessão.");
      setAuth({ kind: "signed-out", siteKey: auth.siteKey });
      setPassword("");
    } catch { setError("Não foi possível encerrar a sessão. Tente novamente."); }
    finally { setBusy(false); }
  };

  return (
    <div className="container-page py-12 sm:py-20">
      <div className="mx-auto max-w-md rounded-lg border border-line bg-surface p-6 sm:p-9">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">CornerLab pessoal</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight wdth-condensed">Entrar</h1>
        <p className="mt-2 text-sm text-muted">Acesso opcional, sem cadastro de e-mail, telefone ou informações pessoais.</p>
        {auth.kind === "checking" && <p className="mt-6 text-sm text-muted" role="status">Verificando disponibilidade...</p>}
        {auth.kind === "disabled" && (
          <div className="mt-6 rounded-sm border border-line p-4 text-sm text-muted" role="status">
            Login ainda não configurado na Cloudflare. O CornerLab continua totalmente público.
          </div>
        )}
        {auth.kind === "signed-in" && (
          <div className="mt-6 space-y-4">
            <p className="text-sm">Sessão ativa como <strong>{auth.username}</strong>.</p>
            <p className="text-xs text-muted">O login não altera dados públicos nem desbloqueia permissões administrativas.</p>
            <button type="button" disabled={busy} onClick={logout}
              className="press min-h-11 rounded-sm border border-line px-4 text-sm font-semibold hover:bg-hover disabled:opacity-50">
              {busy ? "Encerrando..." : "Sair da conta"}
            </button>
          </div>
        )}
        {auth.kind === "signed-out" && (
          <form onSubmit={login} className="mt-6 grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium">
              Usuário
              <input autoComplete="username" required maxLength={40} value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="h-11 min-w-0 rounded-sm border border-line bg-bg px-3 text-base outline-none focus-visible:border-accent" />
            </label>
            <label className="grid gap-1.5 text-sm font-medium">
              Senha
              <input type="password" autoComplete="current-password" required maxLength={256} value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11 min-w-0 rounded-sm border border-line bg-bg px-3 text-base outline-none focus-visible:border-accent" />
            </label>
            <HumanCheck siteKey={auth.siteKey} onToken={setTurnstileToken} attempt={challengeAttempt} />
            <button type="submit" disabled={busy || !turnstileToken}
              className="press mt-1 h-11 rounded-sm bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-strong disabled:opacity-50">
              {busy ? "Verificando..." : "Entrar"}
            </button>
          </form>
        )}
        {error && <p role="alert" className="mt-4 text-sm text-negative">{error}</p>}
        <Link to="/" className="mt-7 inline-block text-sm text-muted underline underline-offset-4 hover:text-text">
          Voltar ao CornerLab
        </Link>
      </div>
    </div>
  );
}
