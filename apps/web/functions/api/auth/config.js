/** Public Firebase web client settings. The browser API key is not a server credential,
 * but is kept in Cloudflare deployment variables to avoid committing identifiable keys.
 * Only approved public fields are exposed; never return admin keys or service accounts.
 */
const publicConfig = Object.freeze({
  authDomain: "corner-lab-ca2ae.firebaseapp.com",
  projectId: "corner-lab-ca2ae",
  appId: "1:732973892667:web:fd14240e00c8b1229c481e",
});
export function onRequestGet({ env }) {
  const key = env?.CORNERLAB_FIREBASE_API_KEY;
  const enabled = typeof key === "string" && /^AIza[A-Za-z0-9_-]{30,50}$/.test(key);
  return new Response(JSON.stringify(enabled
    ? { enabled: true, firebaseConfig: { ...publicConfig, apiKey: key } }
    : { enabled: false }), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
