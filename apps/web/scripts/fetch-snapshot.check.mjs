import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./fetch-snapshot.mjs", import.meta.url));
const linuxOnly = { skip: process.platform === "win32" };

function run({ snapshot = false, fixture = false, emptyEvents = false, missingIndex = false, tamper = false, cloudflare = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), "cornerlab-snapshot-"));
  try {
    const runner = join(root, "apps/web/scripts/fetch-snapshot.mjs");
    mkdirSync(dirname(runner), { recursive: true });
    copyFileSync(script, runner);

    // Garante teste offline: uma busca git nunca acessa a rede.
    const fakeBin = join(root, "bin");
    mkdirSync(fakeBin);
    writeFileSync(join(fakeBin, "git"), "#!/bin/sh\nexit 128\n", { mode: 0o755 });

    if (snapshot) {
      const published = join(root, "data/published");
      const docs = {
        "events.json": emptyEvents ? "[]\n" : '[{"id":"event"}]\n',
        "fighters/index.json": '[{"id":"fighter"}]\n',
      };
      const files = Object.fromEntries(
        Object.entries(docs).map(([path, value]) => [
          path, createHash("sha256").update(value).digest("hex"),
        ]),
      );
      if (missingIndex) delete files["fighters/index.json"];
      for (const [path, value] of Object.entries(docs)) {
        const target = join(published, path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, value);
      }
      const manifest = {
        is_fixture: fixture,
        counts: { events: emptyEvents ? 0 : 1, fighters: 1 },
        files,
      };
      writeFileSync(join(published, "manifest.json"), JSON.stringify(manifest));
      if (tamper) writeFileSync(join(published, "events.json"), '[{"id":"tampered"}]\n');
    }

    const result = spawnSync(process.execPath, [runner], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        CF_PAGES: cloudflare ? "1" : "",
        CORNERLAB_FETCH_SNAPSHOT: "",
        PATH: `${fakeBin}${delimiter}${process.env.PATH ?? ""}`,
      },
    });
    if (result.error) throw result.error;
    return { status: result.status, output: result.stdout + result.stderr };
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

test("Cloudflare bloqueia deploy se o branch data não puder ser obtido", linuxOnly, () => {
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.output, /publicação bloqueada/);
});

test("snapshot válido continua permitido", linuxOnly, () => {
  assert.equal(run({ snapshot: true }).status, 0);
});

test("snapshot de demonstração é bloqueado", linuxOnly, () => {
  assert.notEqual(run({ snapshot: true, fixture: true }).status, 0);
});

test("snapshot vazio é bloqueado", linuxOnly, () => {
  assert.notEqual(run({ snapshot: true, emptyEvents: true }).status, 0);
});

test("arquivo obrigatório ausente no manifest é bloqueado", linuxOnly, () => {
  assert.notEqual(run({ snapshot: true, missingIndex: true }).status, 0);
});

test("checksum inválido é bloqueado", linuxOnly, () => {
  assert.notEqual(run({ snapshot: true, tamper: true }).status, 0);
});

test("desenvolvimento local sem CF_PAGES continua sem buscar dados", linuxOnly, () => {
  assert.equal(run({ cloudflare: false }).status, 0);
});
