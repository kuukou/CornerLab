import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { ApiSportsReadiness } from "./ApiSportsReadiness";

const readiness = (credentials: "server_configured" | "not_configured") => ({
  schema_version: 1,
  provider: "api_sports_mma",
  credentials,
  verification: "not_tested",
  current_ufc_live: "not_verified",
  publication: "disabled",
});
const show = () => render(<MemoryRouter><ApiSportsReadiness /></MemoryRouter>);
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("API-Sports Cloudflare credential indicator", () => {
  it("shows configured credentials without treating them as a live feed", async () => {
    const mock = vi.fn().mockResolvedValue(new Response(JSON.stringify(readiness("server_configured")), {
      headers: { "content-type": "application/json" },
    }));
    vi.stubGlobal("fetch", mock);
    show();
    expect(await screen.findByText(/Credencial detectada no servidor/)).toBeInTheDocument();
    expect(screen.getByText(/nenhum resultado ou estatística desta API está sendo apresentado como ao vivo/i)).toBeInTheDocument();
    expect(screen.queryByText("AO VIVO")).not.toBeInTheDocument();
    expect(mock).toHaveBeenCalledTimes(1);
    expect(mock.mock.calls[0]?.[0]).toBe("/api/live/provider-readiness");
    expect(screen.getByRole("link", { name: "Explorar resultados verificados" }).getAttribute("href"))
      .toBe("/eventos?aba=resultados");
  });

  it("shows a clear missing-credential state without requesting upstream data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(readiness("not_configured")), {
      headers: { "content-type": "application/json" },
    })));
    show();
    expect(await screen.findByText("Credencial não encontrada neste ambiente")).toBeInTheDocument();
  });

  it("does not display a fake status if no Cloudflare Function exists", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("Not Found", { status: 404 })));
    show();
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Integração API-Sports MMA" })).toBeNull());
  });

  it("rejects unexpected upstream fields or invented verified live flags", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      ...readiness("server_configured"), current_ufc_live: "active",
    }), { headers: { "content-type": "application/json" } })));
    show();
    await waitFor(() => expect(screen.queryByRole("complementary", { name: "Integração API-Sports MMA" })).toBeNull());
  });
});
