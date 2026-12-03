import httpx
import pytest

from cornerlab_pipeline.config import HttpPolicy
from cornerlab_pipeline.http import BlockedUrlError, FetchError, SafeClient, check_url

POLICY = HttpPolicy(min_interval_seconds=0, max_retries=1)


def client(handler):
    return SafeClient(POLICY, transport=httpx.MockTransport(handler), sleep=lambda _s: None)


@pytest.mark.parametrize("url", [
    "http://evil.example.com/x",
    "http://169.254.169.254/latest/meta-data",
    "http://localhost/admin",
    "file:///etc/passwd",
    "ftp://ufcstats.com/x",
    "http://user:pass@ufcstats.com/",
    "http://ufcstats.com:8080/",
    "http://ufcstats.com.evil.com/",
])
def test_blocks_urls_outside_policy(url):
    with pytest.raises(BlockedUrlError):
        check_url(url, POLICY)


def test_allows_source():
    assert check_url("https://www.ufcstats.com/statistics/events/upcoming", POLICY)


def test_plain_http_is_blocked():
    with pytest.raises(BlockedUrlError):
        check_url("http://www.ufcstats.com/statistics/events/upcoming", POLICY)


def test_redirect_to_foreign_host_is_blocked():
    def handler(request):
        return httpx.Response(302, headers={"location": "http://169.254.169.254/"})

    with client(handler) as c, pytest.raises(BlockedUrlError):
        c.get("https://www.ufcstats.com/event-details/0123456789abcdef")


def test_rejects_non_html():
    def handler(request):
        return httpx.Response(200, headers={"content-type": "application/octet-stream"},
                              content=b"x")

    with client(handler) as c, pytest.raises(FetchError):
        c.get("https://www.ufcstats.com/x")


def test_rejects_oversized_body():
    big = b"a" * (POLICY.max_response_bytes + 10)

    def handler(request):
        return httpx.Response(200, headers={"content-type": "text/html"}, content=big)

    with client(handler) as c, pytest.raises(FetchError):
        c.get("https://www.ufcstats.com/x")


def test_retries_then_succeeds():
    calls = {"n": 0}

    def handler(request):
        calls["n"] += 1
        if calls["n"] == 1:
            return httpx.Response(503)
        return httpx.Response(200, headers={"content-type": "text/html; charset=utf-8"},
                              content=b"<html>ok</html>")

    with client(handler) as c:
        res = c.get("https://www.ufcstats.com/x")
    assert res.text == "<html>ok</html>" and len(res.sha256) == 64 and calls["n"] == 2


def test_protocol_errors_become_fetch_error():
    def handler(request):
        raise httpx.DecodingError("incorrect header check")

    with client(handler) as c, pytest.raises(FetchError):
        c.get("https://www.ufcstats.com/x")
