"""Configuração central do pipeline. Nada aqui é segredo."""

from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class HttpPolicy:
    # Somente hosts explicitamente autorizados podem ser acessados (proteção contra SSRF).
    allowed_hosts: frozenset[str] = frozenset({"ufcstats.com", "www.ufcstats.com"})
    # Hosts que podem ser acessados por HTTP sem TLS. Vazio: tudo exige HTTPS.
    http_allowed_hosts: frozenset[str] = frozenset()
    user_agent: str = "CornerLabBot/0.1 (+https://github.com/kuukou/CornerLab)"
    timeout_seconds: float = 20.0
    max_response_bytes: int = 4 * 1024 * 1024
    min_interval_seconds: float = 1.5
    max_retries: int = 3
    max_redirects: int = 3
    allowed_content_types: tuple[str, ...] = ("text/html",)
    accept: str = "text/html"
    # "identity" pede resposta sem compressão (evita falhas de descompressão em proxies/CDNs).
    accept_encoding: str = "gzip, deflate"


@dataclass(frozen=True)
class PublishGuards:
    # Se o número de lutadores publicados cair mais que isso, a publicação é bloqueada.
    max_fighter_drop_ratio: float = 0.10
    # Idem para eventos.
    max_event_drop_ratio: float = 0.10
    # Cartel não pode regredir (vitórias/derrotas diminuírem) sem revisão humana.
    allow_record_regression: bool = False


@dataclass(frozen=True)
class CollectPlan:
    # Coleta sob demanda: próximos eventos + N eventos concluídos mais recentes,
    # e o histórico completo de todo lutador que aparecer neles.
    recent_completed_events: int = 6
    max_fighters: int = 400
    upcoming: bool = True


@dataclass(frozen=True)
class Settings:
    http: HttpPolicy = field(default_factory=HttpPolicy)
    guards: PublishGuards = field(default_factory=PublishGuards)
    plan: CollectPlan = field(default_factory=CollectPlan)
