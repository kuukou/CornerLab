import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { EventPage } from "./EventsPage";

const fixture = {
  id: "1111111111111111",
  name: "UFC 999",
  date: "2026-12-12",
  location: "Cidade teste",
  status: "upcoming",
  provenance: { collected_at: "2026-12-10T00:00:00Z" },
  bouts: [
    {
      id: "2222222222222222", order: 0, weight_class: "Lightweight", title_fight: false,
      a_id: "aaaaaaaaaaaaaaaa", a_name: "Atleta Principal A",
      b_id: "bbbbbbbbbbbbbbbb", b_name: "Atleta Principal B",
      segment: "Main Card", result: null, note: "For the UFC Lightweight Championship.", sources: [],
    },
    {
      id: "3333333333333333", order: 1, weight_class: "Welterweight", title_fight: false,
      a_id: null, a_name: "Atleta Preliminar A",
      b_id: null, b_name: "Atleta Preliminar B",
      segment: "Preliminaries", result: null, note: "For the interim UFC Welterweight Championship.", sources: [],
    },
  ],
};

vi.mock("@/data/useData", () => ({
  useData: (_loader: unknown, key: string) =>
    key.startsWith("event-") ? { status: "ready", data: fixture } : { status: "error" },
}));
vi.mock("@/data/useLiveEvent", () => ({
  useLiveEvent: () => ({ status: "disabled", bouts: new Map() }),
}));

afterEach(cleanup);

describe("Event Center experience", () => {
  it("opens full fight analysis directly and switches cards without anchor scrolling", () => {
    render(
      <MemoryRouter initialEntries={["/eventos/1111111111111111"]}>
        <Routes><Route path="/eventos/:id" element={<EventPage />} /></Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("Cinturão UFC")).toBeInTheDocument();
    expect(screen.getAllByText("Cinturão UFC interino").length).toBeGreaterThan(0);
    expect(screen.getByRole("region", { name: "Co-main event" })).toHaveTextContent("Atleta Preliminar A");
    const full = screen.getByRole("link", { name: /Abrir análise completa/i });
    expect(full).toHaveAttribute("href", "/comparar?a=aaaaaaaaaaaaaaaa&b=bbbbbbbbbbbbbbbb");
    const tabs = screen.getAllByRole("tab");
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    const panel = screen.getByRole("tabpanel");
    expect(within(panel).getByText("Atleta Principal A")).toBeInTheDocument();
    fireEvent.click(tabs[1]!);
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(within(panel).getByText("Atleta Preliminar A")).toBeInTheDocument();
    expect(within(panel).queryByText("Atleta Principal A")).not.toBeInTheDocument();
  });
});
