/**
 * Firebase Authentication browser adapter. The modular SDK is loaded lazily
 * from the vendor's version-pinned CDN, only on account pages.
 * All project identifiers below are public. No admin credentials are used.
 */
export type FirebaseWebConfig = {
  apiKey: string;
  authDomain: string;
  projectId: string;
  appId: string;
};
export type PublicAuthConfig = { enabled: true; firebaseConfig: FirebaseWebConfig };
export type PublicUser = { uid: string; email: string | null; displayName: string | null; emailVerified: boolean };

type FirebaseUser = {
  uid: string; email: string | null; displayName: string | null; emailVerified: boolean;
};
type AuthState = {
  currentUser: FirebaseUser | null;
  languageCode: string;
};
type FirebaseApp = object;
type Provider = object;
type Credential = { user: FirebaseUser };
type FirebaseAppSdk = { initializeApp: (config: FirebaseWebConfig) => FirebaseApp };
type FirebaseAuthSdk = {
  getAuth: (app: FirebaseApp) => AuthState;
  browserSessionPersistence: object;
  setPersistence: (auth: AuthState, persistence: object) => Promise<void>;
  createUserWithEmailAndPassword: (auth: AuthState, email: string, password: string) => Promise<Credential>;
  updateProfile: (user: FirebaseUser, updates: { displayName: string }) => Promise<void>;
  sendEmailVerification: (user: FirebaseUser) => Promise<void>;
  signOut: (auth: AuthState) => Promise<void>;
  signInWithEmailAndPassword: (auth: AuthState, email: string, password: string) => Promise<Credential>;
  sendPasswordResetEmail: (auth: AuthState, email: string) => Promise<void>;
  GoogleAuthProvider: new () => Provider;
  signInWithPopup: (auth: AuthState, provider: Provider) => Promise<Credential>;
  onAuthStateChanged: (auth: AuthState, onUser: (user: FirebaseUser | null) => void) => () => void;
  verifyPasswordResetCode: (auth: AuthState, code: string) => Promise<string>;
  confirmPasswordReset: (auth: AuthState, code: string, password: string) => Promise<void>;
  applyActionCode: (auth: AuthState, code: string) => Promise<void>;
  reload: (user: FirebaseUser) => Promise<void>;
};
type Client = { sdk: FirebaseAuthSdk; auth: AuthState };
const firebaseVersion = "13.4.0";
const firebaseAppUrl = "https://www.gstatic.com/firebasejs/" + firebaseVersion + "/firebase-app.js";
const firebaseAuthUrl = "https://www.gstatic.com/firebasejs/" + firebaseVersion + "/firebase-auth.js";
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
  // URL-based imports are explicitly left to the browser. No unpinned packages,
  // extra project dependencies or credentials in CI/build.
  const [appSdk, sdk] = await Promise.all([
    import(/* @vite-ignore */ firebaseAppUrl) as Promise<FirebaseAppSdk>,
    import(/* @vite-ignore */ firebaseAuthUrl) as Promise<FirebaseAuthSdk>,
  ]);
  const auth = sdk.getAuth(appSdk.initializeApp(config.firebaseConfig));
  auth.languageCode = "pt";
  await sdk.setPersistence(auth, sdk.browserSessionPersistence);
  readyClient = { sdk, auth };
  return readyClient;
}
async function getClient(config: PublicAuthConfig) {
  if (!clientPromise) clientPromise = initialize(config).catch((error: unknown) => {
    clientPromise = undefined;
    throw error;
  });
  return clientPromise;
}
const userInfo = (user: FirebaseUser): PublicUser => ({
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
  const { sdk, auth } = await getClient(config);
  try {
    const { user } = await sdk.createUserWithEmailAndPassword(auth, email, password);
    await sdk.updateProfile(user, { displayName });
    await sdk.sendEmailVerification(user);
    await sdk.signOut(auth);
  } catch (cause) {
    // An account may have been created before a secondary e-mail provider failed.
    // Do not assume registration was rolled back.
    throw friendlyError(cause);
  }
}
export async function signIn(config: PublicAuthConfig, email: string, password: string): Promise<PublicUser> {
  const { sdk, auth } = await getClient(config);
  try {
    const { user } = await sdk.signInWithEmailAndPassword(auth, email, password);
    if (!user.emailVerified) {
      await sdk.signOut(auth);
      throw new Error("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
    }
    return userInfo(user);
  } catch (cause) {
    if (cause instanceof Error && cause.message.startsWith("Confirme seu e-mail")) throw cause;
    throw friendlyError(cause);
  }
}
export async function signInGoogle(_config: PublicAuthConfig): Promise<PublicUser> {
  // The popup must open in the same click activation: do not await SDK loading here.
  if (!readyClient) throw new Error("Autenticação ainda carregando. Tente novamente.");
  const { sdk, auth } = readyClient;
  try {
    return userInfo((await sdk.signInWithPopup(auth, new sdk.GoogleAuthProvider())).user);
  } catch (cause) { throw friendlyError(cause); }
}
export async function recover(config: PublicAuthConfig, email: string) {
  const { sdk, auth } = await getClient(config);
  try { await sdk.sendPasswordResetEmail(auth, email); }
  catch (cause) { throw friendlyError(cause); }
}
export async function currentUser(config: PublicAuthConfig): Promise<PublicUser | null> {
  const { sdk, auth } = await getClient(config);
  return new Promise((resolve) => {
    const unsubscribe = sdk.onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user ? userInfo(user) : null);
    });
  });
}
export async function applyEmailLink(config: PublicAuthConfig, mode: string, code: string) {
  const { sdk, auth } = await getClient(config);
  try {
    if (mode === "verifyEmail") await sdk.applyActionCode(auth, code);
    else if (mode === "resetPassword") await sdk.verifyPasswordResetCode(auth, code);
    else throw new Error("Ação inválida.");
  } catch (cause) { throw friendlyError(cause); }
}
export async function updatePassword(config: PublicAuthConfig, code: string, password: string) {
  const { sdk, auth } = await getClient(config);
  try { await sdk.confirmPasswordReset(auth, code, password); }
  catch (cause) { throw friendlyError(cause); }
}
export async function signOut(config: PublicAuthConfig) {
  const { sdk, auth } = await getClient(config);
  try { await sdk.signOut(auth); }
  catch (cause) { throw friendlyError(cause); }
}
