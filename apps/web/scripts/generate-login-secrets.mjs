#!/usr/bin/env node
/** Run locally only; never paste these values into a ticket/chat or commit them. */
import { randomBytes, pbkdf2Sync } from "node:crypto";

const username = (process.argv[2] ?? "cornerlab").trim();
if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(username)) {
  console.error("Usuário inválido: 3–40 caracteres, letras, números, _, - ou .");
  process.exitCode = 1;
} else {
  const password = randomBytes(24).toString("base64url");
  const salt = randomBytes(16).toString("hex");
  const hash = pbkdf2Sync(password, Buffer.from(salt, "hex"), 120_000, 32, "sha256").toString("hex");
  console.log("Guarde a senha abaixo em um gerenciador. Ela não será salva neste repositório.\n");
  console.log("USUÁRIO: " + username);
  console.log("SENHA (mostrada somente aqui): " + password + "\n");
  console.log("Configure os três valores abaixo como Secrets no projeto Cloudflare Pages:\n");
  console.log("CORNERLAB_LOGIN_USER=" + username);
  console.log("CORNERLAB_PASSWORD_HASH=pbkdf2$120000$" + salt + "$" + hash);
  console.log("CORNERLAB_SESSION_KEY=" + randomBytes(32).toString("base64url"));
}
