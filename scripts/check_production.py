#!/usr/bin/env python3
"""Independent, read-only health checks for the PUBLIC CornerLab deployment.

The monitor never runs inside the browser, edits fight data, triggers deployments,
or needs a Cloudflare token. GitHub Actions makes failures visible on its own.
Only preapproved CornerLab paths and Wikimedia image hosts can be accessed.
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import HTTPRedirectHandler, Request, build_opener

SITE = "https://cornerlab-9op.pages.dev"
USER_AGENT = "CornerLabHealth/1.0 (https://github.com/kuukou/CornerLab)"
MAX_BODY = 8 * 1024 * 1024
ID = re.compile(r"^[0-9a-f]{16}$")
SHA = re.compile(r"^[0-9a-f]{40}$")
DIGEST = re.compile(r"^[0-9a-f]{64}$")
SAFE_PATH = re.compile(r"^/(?:|ops/build\.json|lab/index\.json|api/live/(?:status|provider-readiness|espn)|data/(?:manifest|events|fighters/index)\.json|data/(?:events|fighters)/[0-9a-f]{16}\.json)$")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def utc_now() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def parse_date(value: object) -> dt.datetime:
    if not isinstance(value, str):
        raise ValueError("data ausente ou inválida")
    d = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    if d.tzinfo is None:
        raise ValueError("data sem fuso horário")
    return d.astimezone(dt.timezone.utc)


def header(headers: object, key: str) -> str:
    if not hasattr(headers, "items"):
        return ""
    return next((str(v) for k, v in headers.items() if str(k).lower() == key.lower()), "")


def fetch_public(path: str, *, limit: int = MAX_BODY) -> tuple[bytes, dict]:
    if not SAFE_PATH.fullmatch(path):
        raise ValueError("caminho fora da allowlist de monitoramento")
    url = SITE + path
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*", "Cache-Control": "no-cache"})
    client = build_opener(NoRedirect())
    last_error: Exception | None = None
    for n in range(2):
        try:
            with client.open(request, timeout=13) as response:
                if response.status != 200:
                    raise ValueError("resposta HTTP diferente de 200")
                data = response.read(limit + 1)
                if len(data) > limit:
                    raise ValueError("resposta maior do que o limite de segurança")
                return data, dict(response.headers.items())
        except (HTTPError, URLError, TimeoutError, ValueError, OSError) as exc:
            last_error = exc
            if n == 0:
                time.sleep(1)
    raise RuntimeError("sem resposta válida do CornerLab (" + type(last_error).__name__ + ")")


def json_response(fetcher, path: str) -> tuple[object, bytes]:
    body, headers = fetcher(path)
    if "json" not in header(headers, "content-type").lower():
        raise ValueError("endpoint JSON devolveu HTML ou content-type incorreto")
    try:
        return json.loads(body), body
    except (ValueError, UnicodeDecodeError) as exc:
        raise ValueError("JSON inválido") from exc


def permitted_image_url(url: str) -> bool:
    if not isinstance(url, str):
        return False
    try:
        parsed = urlparse(url)
        return (parsed.scheme == "https" and
                parsed.hostname in ("thumb.wikimedia.org", "upload.wikimedia.org") and
                not parsed.username and not parsed.password and
                parsed.port in (None, 443))
    except ValueError:
        return False


def check_image_head(url: str) -> bool:
    if not permitted_image_url(url):
        return False
    client = build_opener(NoRedirect())
    req = Request(url, method="HEAD", headers={"User-Agent": USER_AGENT})
    try:
        with client.open(req, timeout=9) as res:
            return res.status == 200 and header(res.headers, "content-type").lower().startswith("image/")
    except (HTTPError, URLError, TimeoutError, OSError, ValueError):
        return False


class Monitor:
    def __init__(self, fetcher=fetch_public, *, now: dt.datetime | None = None):
        self.fetcher = fetcher
        self.now = now or utc_now()
        self.results: list[tuple[str, str, str]] = []

    def add(self, title: str, status: str, detail: str) -> None:
        self.results.append((title, status, detail.replace("|", "/").replace("\n", " ")[:230]))

    def attempt(self, title: str, callback) -> object | None:
        try:
            return callback()
        except (ValueError, RuntimeError, KeyError, TypeError, UnicodeError, OSError) as exc:
            self.add(title, "FAIL", str(exc))
            return None

    def check_html(self) -> None:
        body, headers = self.fetcher("/")
        html = body.decode("utf-8")
        if "html" not in header(headers, "content-type").lower():
            raise ValueError("página inicial não retornou HTML")
        if "CornerLab" not in html or not re.search(r'id=["\\x27]root["\\x27]', html):
            raise ValueError("HTML principal não contém a aplicação CornerLab")
        csp = header(headers, "content-security-policy")
        if "script-src 'self'" not in csp or "object-src 'none'" not in csp:
            raise ValueError("cabeçalho CSP de produção ausente ou enfraquecido")
        if header(headers, "x-content-type-options").lower() != "nosniff":
            raise ValueError("cabeçalho nosniff ausente")
        self.add("Página e headers", "PASS", "Home disponível, CSP e nosniff ativos")

    def check_provider_readiness(self) -> None:
        """Verify Cloudflare sees the server secret, without spending API quota."""
        payload, body = json_response(self.fetcher, "/api/live/provider-readiness")
        expected = {"schema_version", "provider", "credentials", "verification",
                    "current_ufc_live", "publication"}
        if (not isinstance(payload, dict) or set(payload) != expected or
                payload.get("schema_version") != 1 or
                payload.get("provider") != "api_sports_mma" or
                payload.get("verification") != "not_tested" or
                payload.get("current_ufc_live") != "not_verified" or
                payload.get("publication") != "disabled"):
            raise ValueError("Contrato da conexão API-Sports inválido ou alegação Live não verificada")
        if payload.get("credentials") != "server_configured":
            raise ValueError("Cloudflare não reconhece APISPORTS_MMA_KEY em produção")
        if len(body) > 2048:
            raise ValueError("Endpoint público de configuração deve ser mínimo")
        self.add("Cloudflare API-Sports", "PASS",
                 "Segredo presente no runtime; autenticação externa e Live ainda não verificados")

    def check_live_gateway(self) -> None:
        """Ensure dynamic Pages Function exists and does not spoof real telemetry."""
        doc, raw = json_response(self.fetcher, "/api/live/status")
        if (not isinstance(doc, dict) or set(doc) !=
                {"schema_version", "mode", "provider", "updated_at"} or
                doc.get("schema_version") != 1):
            raise ValueError("Gateway Live dinâmico ausente ou inválido")
        if doc.get("mode") == "disabled" and doc.get("provider") is None and doc.get("updated_at") is None:
            self.add("Gateway Live", "PASS", "Endpoint dinâmico responde disabled; sem feed público simulado")
            return
        if (doc.get("mode") != "active" or not isinstance(doc.get("provider"), str) or
                not 2 <= len(doc["provider"]) <= 80 or not isinstance(doc.get("updated_at"), str) or
                len(raw) > 2048):
            raise ValueError("Gateway Live reportou estado ativo sem contrato válido")
        stamp = parse_date(doc["updated_at"])
        age = (self.now - stamp).total_seconds()
        if not -30 <= age <= 90:
            raise ValueError("Gateway Live reportou status ativo com atualização fora do TTL")
        self.add("Gateway Live", "PASS", "Gateway ativo com estado e timestamp válidos")

    def check_espn_scoreboard(self) -> None:
        """Observe the supplementary ESPN edge route only during an event window.

        Do not confuse a fresh HTTP fetch with fresh ESPN observations or
        upgrade ESPN's unlicensed statuses to official CornerLab results.
        An upstream outage warns rather than dropping historical site health.
        """
        events, _ = json_response(self.fetcher, "/data/events.json")
        if not isinstance(events, list):
            raise ValueError("Índice de eventos inválido para monitor ESPN")
        window = []
        for event in events:
            if not isinstance(event, dict) or event.get("status") != "upcoming":
                continue
            day = event.get("date")
            if not isinstance(day, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
                continue
            try:
                difference = abs((dt.date.fromisoformat(day) - self.now.date()).days)
            except ValueError:
                continue
            if difference <= 1:
                window.append(event)
        if not window:
            self.add("Placar ESPN", "PASS", "Fora da janela de evento; sem consulta à fonte complementar")
            return
        try:
            payload, raw = json_response(self.fetcher, "/api/live/espn")
        except (RuntimeError, ValueError, OSError, KeyError, TypeError):
            self.add("Placar ESPN", "WARN",
                     "Endpoint complementar indisponível; dados históricos e gateway licenciado preservados")
            return
        if len(raw) > 250_000 or not isinstance(payload, dict) or set(payload) != {
                "schema_version", "source", "fetched_at", "source_updated_at", "events"} or (
                payload.get("schema_version") != 1 or payload.get("source") != "espn_scoreboard"
                or payload.get("source_updated_at") is not None or
                not isinstance(payload.get("events"), list)):
            raise ValueError("Contrato minimizado do placar ESPN inválido")
        fetched = parse_date(payload.get("fetched_at"))
        if not -30 <= (self.now - fetched).total_seconds() <= 90:
            raise ValueError("Placar ESPN respondeu com timestamp de obtenção fora do TTL")
        matches = [
            event for event in payload["events"]
            if isinstance(event, dict) and
            any(event.get("name") == item.get("name") and
                isinstance(event.get("bouts"), list) for item in window)
        ]
        if not matches:
            self.add("Placar ESPN", "WARN",
                     "Função respondeu, mas evento esperado não consta no placar disponível")
            return
        bouts = matches[0]["bouts"]
        if len(bouts) > 45 or any(
                not isinstance(item, dict) or
                item.get("state") not in ("scheduled", "walkouts", "live", "break", "final", "unknown")
                for item in bouts):
            raise ValueError("Estados de confrontos ESPN fora do contrato")
        moving = sum(item["state"] in ("walkouts", "live", "break") for item in bouts)
        self.add("Placar ESPN", "PASS",
                 str(len(bouts)) + " confrontos informados; " + str(moving) +
                 " estados ativos ou entradas; fonte não oficial, sem garantia de frescor de origem")

    def check_build(self, expected_commit: str | None, commit_date: str | None) -> dict:
        build, _ = json_response(self.fetcher, "/ops/build.json")
        if not isinstance(build, dict) or build.get("schema_version") != 1:
            raise ValueError("comprovante de deploy inexistente ou com contrato inválido")
        if not isinstance(build.get("snapshot_counts"), dict):
            raise ValueError("comprovante de deploy sem contagem do snapshot")
        built_at = parse_date(build.get("built_at"))
        age = (self.now - built_at).total_seconds()
        if age < -900:
            raise ValueError("horário de build está no futuro")
        sha = build.get("commit_sha")
        if sha is not None and (not isinstance(sha, str) or not SHA.fullmatch(sha)):
            raise ValueError("SHA de build inválido")
        if expected_commit and SHA.fullmatch(expected_commit) and sha != expected_commit:
            head_at = parse_date(commit_date) if commit_date else self.now
            hours_since_merge = (self.now - head_at).total_seconds() / 3600
            level = "FAIL" if hours_since_merge >= 3 else "WARN"
            self.add("Versão publicada", level, "Commit em produção diferente da main; revisar deploy Cloudflare")
        elif sha is None:
            self.add("Versão publicada", "WARN", "Build não informou SHA; não é possível comprovar a revisão")
        else:
            self.add("Versão publicada", "PASS", "Revisão da main confirmada em produção")
        if age > 60 * 60 * 54:
            self.add("Idade do build", "WARN", "Última build tem mais de 54 horas; checar agendamento da Cloudflare")
        else:
            self.add("Idade do build", "PASS", "Build recente")
        photos = build.get("photo_count")
        if not isinstance(photos, int) or photos < 0:
            raise ValueError("contagem de fotos inválida no build")
        self.add("Fotos incluídas", "PASS" if photos > 0 else "WARN", str(photos) + " registros no bundle")
        return build

    def check_snapshot(self) -> dict:
        manifest, _ = json_response(self.fetcher, "/data/manifest.json")
        if not isinstance(manifest, dict) or manifest.get("is_fixture") is not False:
            raise ValueError("snapshot ausente, inválido ou contém fixtures")
        counts = manifest.get("counts")
        files = manifest.get("files")
        if not isinstance(counts, dict) or not isinstance(files, dict):
            raise ValueError("manifest sem contagens e hashes")
        fighters_total, events_total = counts.get("fighters"), counts.get("events")
        if not (isinstance(fighters_total, int) and fighters_total >= 100 and
                isinstance(events_total, int) and events_total >= 5):
            raise ValueError("contagens incompatíveis com a base histórica do CornerLab")
        index_map = (
            ("data/fighters/index.json", "fighters", fighters_total),
            ("data/events.json", "events", events_total),
        )
        for path, kind, expected_count in index_map:
            # The manifest uses paths relative to /data/, not HTTP paths.
            rel = path.removeprefix("data/")
            expected_hash = files.get(rel)
            if not isinstance(expected_hash, str) or not DIGEST.fullmatch(expected_hash):
                raise ValueError("hash ausente para " + rel)
            parsed, raw = json_response(self.fetcher, "/" + path)
            if not isinstance(parsed, list) or len(parsed) != expected_count:
                raise ValueError("quantidade divergente em " + rel)
            if hashlib.sha256(raw).hexdigest() != expected_hash:
                raise ValueError("sha256 divergente em " + rel)
            if not parsed or not isinstance(parsed[0], dict) or not ID.fullmatch(str(parsed[0].get("id", ""))):
                raise ValueError("estrutura de índice inválida em " + rel)
            item_id = parsed[0]["id"]
            detail_rel = kind + "/" + item_id + ".json"
            expected_detail_hash = files.get(detail_rel)
            if not isinstance(expected_detail_hash, str) or not DIGEST.fullmatch(expected_detail_hash):
                raise ValueError("manifest sem hash do item " + kind)
            detail, details_raw = json_response(self.fetcher, "/data/" + detail_rel)
            if not isinstance(detail, dict) or detail.get("id") != item_id:
                raise ValueError("detalhe publicado não corresponde ao índice de " + kind)
            if hashlib.sha256(details_raw).hexdigest() != expected_detail_hash:
                raise ValueError("sha256 divergente no detalhe de " + kind)
        generated_at = parse_date(manifest.get("generated_at"))
        age_hours = (self.now - generated_at).total_seconds() / 3600
        if age_hours < -0.25:
            raise ValueError("snapshot com data futura")
        self.add("Snapshot íntegro", "PASS", str(fighters_total) + " lutadores, " +
                 str(events_total) + " eventos; índices e detalhes conferidos por SHA-256")
        self.add("Atualização de dados", "WARN" if age_hours > 96 else "PASS",
                 "Último snapshot tem mais de 96 horas (fonte pode estar sem mudanças)" if age_hours > 96
                 else "Snapshot dentro da janela de observação")
        return manifest

    def cross_check(self, build: dict, manifest: dict) -> None:
        if (build.get("snapshot_generated_at") != manifest.get("generated_at") or
                build.get("snapshot_counts", {}).get("fighters") != manifest["counts"]["fighters"] or
                build.get("snapshot_counts", {}).get("events") != manifest["counts"]["events"]):
            raise ValueError("comprovante de build não corresponde ao snapshot servido pela CDN")
        self.add("Build x dados", "PASS", "Versão do snapshot no build corresponde aos arquivos públicos")

    def check_data_lab(self, manifest: dict) -> None:
        """Verify the derived roster actually published to Cloudflare."""
        doc, raw = json_response(self.fetcher, "/lab/index.json")
        if not isinstance(doc, dict) or doc.get("schema_version") != 1 or doc.get("is_fixture") is not False:
            raise ValueError("Data Lab inválido ou contém fixtures")
        rows = doc.get("rows")
        expected = manifest["counts"]["fighters"]
        if not isinstance(rows, list) or len(rows) != expected or doc.get("total_fighters") != expected:
            raise ValueError("Data Lab incompleto ou com contagens divergentes")
        if (doc.get("source_generated_at") != manifest.get("generated_at") or
                doc.get("source_index_sha256") != manifest["files"]["fighters/index.json"]):
            raise ValueError("Data Lab não corresponde ao snapshot publicado")
        ids = set()
        for row in rows:
            if not isinstance(row, dict) or not ID.fullmatch(str(row.get("id", ""))):
                raise ValueError("Data Lab contém ID inválido")
            if row["id"] in ids:
                raise ValueError("Data Lab contém lutadores duplicados")
            ids.add(row["id"])
            if not isinstance(row.get("metrics"), dict):
                raise ValueError("Data Lab contém métricas inválidas")
        self.add("Data Lab", "PASS", str(len(rows)) + " perfis, índice alinhado com SHA-256 do snapshot")

    def check_images(self, file: Path) -> None:
        if not file.exists():
            self.add("Fotos externas", "WARN", "Catálogo não disponível para amostragem")
            return
        try:
            doc = json.loads(file.read_text(encoding="utf-8"))
            photos = doc.get("photos", [])
            if not isinstance(photos, list) or len(photos) > 3000:
                raise ValueError("catálogo inválido")
            # The date rotates the sample; cap third-party requests per run.
            order = sorted(
                photos, key=lambda p: hashlib.sha256(
                    (self.now.date().isoformat() + str(p.get("id", ""))).encode()
                ).digest(),
            )[:4]
            broken = 0
            for p in order:
                if not permitted_image_url(p.get("src", "")):
                    broken += 1
                elif not (check_image_head(p["src"]) or check_image_head(p.get("backupSrc", ""))):
                    broken += 1
            self.add("Fotos externas", "PASS" if broken == 0 else "WARN",
                     str(len(order) - broken) + "/" + str(len(order)) +
                     " amostras acessíveis; falhas de CDN não bloqueiam o site")
        except (OSError, ValueError, TypeError, AttributeError):
            self.add("Fotos externas", "WARN", "Não foi possível auditar o catálogo de imagens")

    def run(self, *, expected_commit: str | None = None, commit_date: str | None = None,
            photos: Path | None = None) -> list[tuple[str, str, str]]:
        self.attempt("Página e headers", self.check_html)
        self.attempt("Cloudflare API-Sports", self.check_provider_readiness)
        self.attempt("Gateway Live", self.check_live_gateway)
        self.attempt("Placar ESPN", self.check_espn_scoreboard)
        build = self.attempt("Identificador do deploy", lambda: self.check_build(expected_commit, commit_date))
        manifest = self.attempt("Snapshot publicado", self.check_snapshot)
        if isinstance(build, dict) and isinstance(manifest, dict):
            self.attempt("Build x dados", lambda: self.cross_check(build, manifest))
        if isinstance(manifest, dict):
            self.attempt("Data Lab", lambda: self.check_data_lab(manifest))
        if photos is not None:
            self.check_images(photos)
        return self.results


def output_report(results: list[tuple[str, str, str]]) -> int:
    rows = ["## CornerLab — monitoramento de produção", "",
            "| Verificação | Estado | Evidência |", "| --- | --- | --- |"]
    failures = 0
    for name, level, detail in results:
        rows.append("| " + name + " | " + level + " | " + detail + " |")
        if level == "FAIL":
            failures += 1
            print("::error::" + name + ": " + detail, flush=True)
        elif level == "WARN":
            print("::warning::" + name + ": " + detail, flush=True)
        else:
            print("[ok] " + name + ": " + detail, flush=True)
    rows.extend(["", "Resultado: " + ("FALHA (" + str(failures) + ")" if failures else "OK")])
    summary = "\n".join(rows) + "\n"
    print(summary, flush=True)
    report = os.environ.get("GITHUB_STEP_SUMMARY")
    if report:
        with open(report, "a", encoding="utf-8") as file:
            file.write(summary)
    return 1 if failures else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--expected-commit", default=None)
    parser.add_argument("--commit-date", default=None)
    parser.add_argument("--photo-catalog", type=Path)
    args = parser.parse_args()
    checker = Monitor()
    result = checker.run(
        expected_commit=args.expected_commit,
        commit_date=args.commit_date,
        photos=args.photo_catalog,
    )
    sys.exit(output_report(result))
