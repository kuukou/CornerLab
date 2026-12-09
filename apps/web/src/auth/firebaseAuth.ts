/**
 * Firebase Authentication browser adapter. Firebase is bundled with Vite rather
 * than cross-origin dynamic-imported at runtime. Auth code stays in the lazy
 * /entrar and /cadastro route chunk; UFC public pages remain accessible.
 */
import { getApp, getApps, initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  applyActionCode,
  browserSessionPersistence,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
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
} from "firebase/auth";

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
      !/^[-a-z0-9]+\\.firebaseapp\\.com$/.test(cfg.authDomain)) return null;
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
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(user, { displayName });
    await sendEmailVerification(user);
    await firebaseSignOut(auth);
  } catch (cause) {
    throw friendlyError(cause);
  }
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
