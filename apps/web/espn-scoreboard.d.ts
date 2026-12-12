/**
 * Shared runtime sanitizer. Both the Cloudflare Function and the browser's
 * same-origin failover use identical parsing; Zod verifies final shape.
 */
export const ESPN_URL: string;
export function normalizeEspnScoreboard(input: unknown, receivedAt?: Date): unknown;
export function fetchEspnScoreboard(fetcher?: typeof fetch, now?: Date): Promise<unknown>;
