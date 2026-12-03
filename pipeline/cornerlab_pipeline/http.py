"""Cliente HTTP defensivo para coleta.

Garantias:
- Apenas hosts da allowlist (SSRF). Redirecionamentos são seguidos manualmente e revalidados.
- HTTPS obrigatório, exceto para hosts explicitamente listados em ``http_allowed_hosts``.
- Tamanho máximo de resposta, timeout e tipo de conteúdo verificados.
- Intervalo mínimo entre requisições e backoff em 429/5xx.
- Nunca executa conteúdo remoto: só devolve texto para parsers estáticos.
"""

from __future__ import annotations

import hashlib
import time
from collections.abc import Callable
from dataclasses import dataclass
from urllib.parse import urljoin, urlsplit

import httpx

from .config import HttpPolicy


class FetchError(RuntimeError):
    pass


class BlockedUrlError(FetchError):
    pass


@dataclass(frozen=True)
class FetchResult:
    url: str
    text: str
    sha256: str


def check_url(url: str, policy: HttpPolicy) -> str:
    parts = urlsplit(url)
    host = (parts.hostname or "").lower()
    if parts.username or parts.password:
        raise BlockedUrlError(f"credenciais em URL não são permitidas: {url!r}")
    if host not in policy.allowed_hosts:
        raise BlockedUrlError(f"host fora da allowlist: {host!r}")
    if parts.scheme == "https" or (parts.scheme == "http" and host in policy.http_allowed_hosts):
        pass
    else:
        raise BlockedUrlError(f"esquema não permitido para {host!r}: {parts.scheme!r}")
    if parts.port not in (None, 80, 443):
        raise BlockedUrlError(f"porta não permitida: {parts.port}")
    return url


class SafeClient:
    def __init__(
        self,
        policy: HttpPolicy,
        transport: httpx.BaseTransport | None = None,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.policy = policy
        self._sleep = sleep
        self._clock = clock
        self._last_request = -1e9
        self.requests_made = 0
        self._client = httpx.Client(
            transport=transport,
            timeout=policy.timeout_seconds,
            follow_redirects=False,
            headers={"User-Agent": policy.user_agent, "Accept": policy.accept,
                     "Accept-Encoding": policy.accept_encoding},
        )

    def close(self) -> None:
        self._client.close()

    def __enter__(self) -> SafeClient:
        return self

    def __exit__(self, *exc: object) -> None:
        self.close()

    def _throttle(self) -> None:
        wait = self.policy.min_interval_seconds - (self._clock() - self._last_request)
        if wait > 0:
            self._sleep(wait)
        self._last_request = self._clock()

    def get(self, url: str) -> FetchResult:
        current = check_url(url, self.policy)
        for _ in range(self.policy.max_redirects + 1):
            response = self._get_with_retries(current)
            if response.is_redirect:
                location = response.headers.get("location")
                if not location:
                    raise FetchError(f"redirecionamento sem destino em {current}")
                current = check_url(urljoin(current, location), self.policy)
                continue
            return self._finalize(current, response)
        raise FetchError(f"redirecionamentos demais a partir de {url}")

    def _get_with_retries(self, url: str) -> httpx.Response:
        delay = 2.0
        last_exc: Exception | None = None
        for attempt in range(self.policy.max_retries + 1):
            self._throttle()
            self.requests_made += 1
            try:
                with self._client.stream("GET", url) as response:
                    if response.status_code in (429, 500, 502, 503, 504):
                        last_exc = FetchError(f"HTTP {response.status_code} em {url}")
                    else:
                        body = self._read_capped(response)
                        return httpx.Response(
                            status_code=response.status_code,
                            headers=response.headers,
                            content=body,
                            request=response.request,
                        )
            except httpx.HTTPError as exc:  # rede, protocolo, descompressão...
                last_exc = exc
            if attempt < self.policy.max_retries:
                self._sleep(delay)
                delay *= 2
        raise FetchError(f"falha ao obter {url}: {last_exc}")

    def _read_capped(self, response: httpx.Response) -> bytes:
        declared = response.headers.get("content-length")
        if declared and declared.isdigit() and int(declared) > self.policy.max_response_bytes:
            raise FetchError("resposta excede o tamanho máximo declarado")
        chunks: list[bytes] = []
        total = 0
        for chunk in response.iter_bytes():
            total += len(chunk)
            if total > self.policy.max_response_bytes:
                raise FetchError("resposta excede o tamanho máximo")
            chunks.append(chunk)
        return b"".join(chunks)

    def _finalize(self, url: str, response: httpx.Response) -> FetchResult:
        if response.status_code != 200:
            raise FetchError(f"HTTP {response.status_code} em {url}")
        ctype = response.headers.get("content-type", "").split(";")[0].strip().lower()
        if ctype not in self.policy.allowed_content_types:
            raise FetchError(f"tipo de conteúdo inesperado {ctype!r} em {url}")
        body = response.content
        return FetchResult(url=url, text=body.decode("utf-8", errors="replace"),
                           sha256=hashlib.sha256(body).hexdigest())
