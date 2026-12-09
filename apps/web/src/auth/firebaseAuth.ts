/**
 * Firebase Authentication browser adapter. Firebase is bundled with Vite rather
 * than cross-origin dynamic-imported at runtime. Auth code stays in the lazy
 * /entrar and /cadastro route chunk; UFC public pages remain accessible.
 */
import { getApp, getApps, initializeApp } from "@firebase/app";
import {
  GoogleAuthProvider,
  applyActionCode,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  getIdToken,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
  verifyPasswordResetCode,
  type Auth,
  type User,
} from "@firebase/auth";

export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};
export type PublicAuthConfig = { enabled: true; firebaseConfig: FirebaseWebConfig };
export type PublicUser = { uid: string; email: string | null; displayName: string | null; emailVerified: boolean };
type Client = { auth: Auth };
let clientPromise: Promise<Client> | undefined;
let readyClient: Client | undefined;

export async function loadPublicAuthConfig(): Promise<PublicAuthConfig | null> {
  const response = await fetch("/api/auth/config", { cache: "no-store" });
  if (!response.ok) return null;
  const data: unknown = await response.json();
  if (!data || typeof data !== "object" || !("enabled" in data) || data.enabled !== true ||
      !("firebaseConfig" in data) || !data.firebaseConfig || typeof data.firebaseConfig !== "object") return null;
  const cfg = data.firebaseConfig;
  if (!("apiKey" in cfg) || typeof cfg.apiKey !== "string" ||
      !("projectId" in cfg) || typeof cfg.projectId !== "string" ||
      !("authDomain" in cfg) || typeof cfg.authDomain !== "string" ||
      !("appId" in cfg) || typeof cfg.appId !== "string" ||
      !/^[-a-z0-9]+\.firebaseapp\.com$/.test(cfg.authDomain)) return null;
  return { enabled: true, firebaseConfig: cfg as FirebaseWebConfig };
}

async function initialize(config: PublicAuthConfig): Promise<Client> {
  const app = getApps().length ? getApp() : initializeApp(config.firebaseConfig);
  const auth = getAuth(app);
  auth.languageCode = "pt";
  await setPersistence(auth, browserSessionPersistence);
  readyClient = { auth };
  return readyClient;
}
async function getClient(config: PublicAuthConfig): Promise<Client> {
  if (!clientPromise) clientPromise = initialize(config).catch((error: unknown) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}
/** Read-only connectivity check. Never sends credentials or tokens.
 * A response, even an HTTP error, proves that the browser can reach the host.
 */
export async function diagnoseAuthConnection(config: PublicAuthConfig): Promise<string> {
  const { apiKey } = config.firebaseConfig;
  const endpoint = "https://identitytoolkit.googleapis.com/v1/projects?key=" + encodeURIComponent(apiKey);
  try {
    const response = await fetch(endpoint, {
      method: "GET",
      mode: "cors",
      cache: "no-store",
      referrerPolicy: "strict-origin-when-cross-origin",
    });
    if (response.ok) return "A API do Firebase respondeu normalmente (HTTP " + response.status + ").";
    return "A API do Firebase respondeu HTTP " + response.status +
      ". Verifique as restrições da chave Web e se Identity Toolkit API está habilitada no Google Cloud.";
  } catch {
    return "A conexão do navegador com identitytoolkit.googleapis.com falhou antes de receber resposta. " +
      "Verifique no Console (F12) se há bloqueio CSP, CORS ou ERR_BLOCKED_BY_CLIENT.";
  }
}

const userInfo = (user: User): PublicUser => ({
  uid: user.uid, email: user.email, displayName: user.displayName, emailVerified: user.emailVerified,
});

function friendlyError(cause: unknown): Error {
  const code = cause && typeof cause === "object" && "code" in cause ? String(cause.code) : "";
  switch (code) {
    case "auth/email-already-in-use": return new Error("Este e-mail já possui uma conta.");
    case "auth/invalid-email": return new Error("Informe um e-mail válido.");
    case "auth/weak-password": return new Error("A senha não atende à política de segurança.");
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found": return new Error("E-mail ou senha incorretos.");
    case "auth/too-many-requests": return new Error("Muitas tentativas. Tente mais tarde.");
    case "auth/popup-blocked": return new Error("Permita a janela de login do Google no navegador.");
    case "auth/popup-closed-by-user": return new Error("Login com Google cancelado.");
    case "auth/unauthorized-domain": return new Error("Este domínio ainda não está autorizado no Firebase.");
    case "auth/network-request-failed": return new Error("Não foi possível conectar ao Firebase.");
    case "auth/expired-action-code":
    case "auth/invalid-action-code": return new Error("Este link expirou ou já foi utilizado.");
    default: return new Error("Não foi possível concluir. Tente novamente.");
  }
}

export async function register(config: PublicAuthConfig, email: string, password: string, displayName: string) {
  const { auth } = await getClient(config);
  let user: User;
  try {
    ({ user } = await createUserWithEmailAndPassword(auth, email, password));
  } catch (cause) {
    throw friendlyError(cause);
  }

  // Once createUser succeeds, the account exists even when email delivery fails.
  // Never imply the signup was rolled back and never leave an unverified user signed in.
  let verificationSent = false;
  let profileUpdated = false;
  try {
    await updateProfile(user, { displayName });
    profileUpdated = true;
  } catch {
    // A display-name failure must not prevent confirmation of an existing account.
  }
  try {
    await sendEmailVerification(user);
    verificationSent = true;
  } catch {
    // Keep result accurate: this account EXISTS but may need verification resent.
  } finally {
    await firebaseSignOut(auth);
  }
  return { verificationSent, profileUpdated };
}

/** Resend confirmation for an existing unverified e-mail/password account. */
export async function resendVerification(config: PublicAuthConfig, email: string, password: string) {
  const { auth } = await getClient(config);
  let account: User;
  try {
    ({ user: account } = await signInWithEmailAndPassword(auth, email, password));
  } catch (cause) { throw friendlyError(cause); }
  try {
    if (account.emailVerified) return "Este e-mail já foi confirmado. Você pode entrar.";
    await sendEmailVerification(account);
    return "Enviamos uma nova mensagem de confirmação para seu e-mail.";
  } catch (cause) { throw friendlyError(cause); }
  finally { await firebaseSignOut(auth); }
}
export async function signIn(config: PublicAuthConfig, email: string, password: string): Promise<PublicUser> {
  const { auth } = await getClient(config);
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    if (!user.emailVerified) {
      await firebaseSignOut(auth);
      throw new Error("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
    }
    return userInfo(user);
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith("Confirme seu e-mail")) throw cause;
    throw friendlyError(cause);
  }
}
export async function signInGoogle(): Promise<PublicUser> {
  // No asynchronous SDK/network initialization before invoking browser popup.
  if (!readyClient) throw new Error("Autenticação ainda carregando. Tente novamente.");
  try {
    return userInfo((await signInWithPopup(readyClient.auth, new GoogleAuthProvider())).user);
  } catch (cause) { throw friendlyError(cause); }
}
export async function recover(config: PublicAuthConfig, email: string) {
  const { auth } = await getClient(config);
  try { await sendPasswordResetEmail(auth, email); }
  catch (cause) { throw friendlyError(cause); }
}
export async function currentUser(config: PublicAuthConfig): Promise<PublicUser | null> {
  const { auth } = await getClient(config);
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user ? userInfo(user) : null);
    }, reject);
  });
}
export async function applyEmailLink(config: PublicAuthConfig, mode: string, code: string) {
  const { auth } = await getClient(config);
  try {
    if (mode === "verifyEmail") await applyActionCode(auth, code);
    else if (mode === "resetPassword") await verifyPasswordResetCode(auth, code);
    else throw new Error("Ação inválida.");
  } catch (cause) { throw friendlyError(cause); }
}
export async function updatePassword(config: PublicAuthConfig, code: string, password: string) {
  const { auth } = await getClient(config);
  try { await confirmPasswordReset(auth, code, password); }
  catch (cause) { throw friendlyError(cause); }
}
export async function signOut(config: PublicAuthConfig) {
  const { auth } = await getClient(config);
  try { await firebaseSignOut(auth); }
  catch (cause) { throw friendlyError(cause); }
}

/** Return a short-lived ID token for one explicit user action.
 * Never persist or log tokens; Firestore verifies them in its security rules.
 */
export async function getAccountIdentity(config: PublicAuthConfig) {
  const { auth } = await getClient(config);
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error("Entre na sua conta confirmada para sincronizar.");
  return { uid: user.uid, token: await getIdToken(user), email: user.email };
}

/**
 * Subscribe to account changes across every CornerLab route, including logout,
 * popup sign-in and session restoration. Returns the SDK unsubscribe callback.
 */
export async function observeAccount(
  config: PublicAuthConfig,
  notify: (user: PublicUser | null) => void,
): Promise<() => void> {
  const { auth } = await getClient(config);
  return onAuthStateChanged(auth, (user) => {
    notify(user && user.emailVerified ? userInfo(user) : null);
  }, () => notify(null));
}
