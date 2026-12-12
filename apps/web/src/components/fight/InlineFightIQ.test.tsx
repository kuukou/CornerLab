import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { FighterProfile } from "@/data/schema";
import { api } from "@/data/api";
import { InlineFightIQ } from "./InlineFightIQ";

const fighter = (id: string, name: string, fights = 12): FighterProfile => ({
  id, name,
  derived: { ufc_fights: fights },
  career: {
    sig_strikes_landed_per_min: 4.2,
    sig_strikes_absorbed_per_min: 3.2,
    sig_strike_accuracy: 0.49,
    sig_strike_defense: 0.59,
    takedowns_per_15: 1.8,
    takedown_defense: 0.66,
    submissions_per_15: 0.5,
  },
} as FighterProfile);

const charles = fighter("aaaaaaaaaaaaaaaa", "Charles Oliveira");
const diego = fighter("bbbbbbbbbbbbbbbb", "Diego Lopes");
const renderPreview = () => render(
  <MemoryRouter>
    <InlineFightIQ aId={charles.id} bId={diego.id}
      aName={charles.name} bName={diego.name} variant="card" />
  </MemoryRouter>,
);
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe("Fight IQ compacto na home", () => {
  it("não carrega perfis nem inventa placar antes de abrir", async () => {
    const spy = vi.spyOn(api, "fighter").mockImplementation(async (id) => id === charles.id ? charles : diego);
    renderPreview();
    const toggle = screen.getByRole("button", { name: /Ver simulação Fight IQ: Charles Oliveira contra Diego Lopes/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(spy).not.toHaveBeenCalled();
    expect(screen.queryByText("50.0%")).not.toBeInTheDocument();

    fireEvent.click(toggle);
    const dialog = screen.getByRole("dialog", { name: /Charles Oliveira.*Diego Lopes/ });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog.parentElement).toHaveAttribute("data-fight-iq-backdrop");
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe("hidden");
    expect(await within(dialog).findByText("Resultado Fight IQ")).toBeInTheDocument();
    expect(spy).toHaveBeenCalledTimes(2);
    expect(screen.getAllByText("50.0%")).toHaveLength(2);
    expect(screen.getByText("7/7 métricas")).toBeInTheDocument();
    expect(screen.getByText("Mín. 12 lutas UFC")).toBeInTheDocument();
    expect(screen.getByText(/não são odds/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText("Ver todos os indicadores e critérios"));
    expect(screen.getByText(/peso 1,2/)).toBeInTheDocument();
    expect(screen.getByText(/não chance real de vitória/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Abrir análise completa/ }))
      .toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");

    fireEvent.click(screen.getByRole("button", { name: /Fechar simulação Fight IQ/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.queryByText("Resultado Fight IQ")).not.toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
    expect(toggle).toHaveFocus();
  });

  it("não aumenta a altura do card: painel fica fora da grid e fecha com Escape ou backdrop", async () => {
    vi.spyOn(api, "fighter").mockImplementation(async (id) => id === charles.id ? charles : diego);
    const view = renderPreview();
    const inline = view.container.querySelector("[data-fight-iq-inline='card']");
    expect(inline).not.toBeNull();
    const trigger = screen.getByRole("button", { name: /Ver simulação Fight IQ/ });
    expect(trigger).toHaveAttribute("aria-haspopup", "dialog");

    fireEvent.click(trigger);
    await screen.findByText("Resultado Fight IQ");
    expect(inline?.querySelector("[role='dialog']")).toBeNull();
    expect(inline?.querySelector("[data-fight-iq-backdrop]")).toBeNull();
    expect(screen.getAllByText("50.0%")).toHaveLength(2);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole("dialog").parentElement!);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("não exibe percentuais quando a amostra é insuficiente", async () => {
    const shortSample = fighter(charles.id, charles.name, 3);
    vi.spyOn(api, "fighter").mockImplementation(async (id) => id === charles.id ? shortSample : diego);
    renderPreview();
    fireEvent.click(screen.getByRole("button", { name: /Ver simulação Fight IQ/ }));
    expect(await screen.findByText(/Simulação indisponível/)).toBeInTheDocument();
    expect(screen.queryByText("50.0%")).not.toBeInTheDocument();
  });

  it("trata falha de carregamento sem fabricar resultado", async () => {
    vi.spyOn(api, "fighter").mockRejectedValue(new Error("snapshot offline"));
    renderPreview();
    fireEvent.click(screen.getByRole("button", { name: /Ver simulação Fight IQ/ }));
    expect(await screen.findByText(/Não foi possível carregar os perfis/)).toBeInTheDocument();
    expect(screen.queryByText("Resultado Fight IQ")).not.toBeInTheDocument();
  });
});
