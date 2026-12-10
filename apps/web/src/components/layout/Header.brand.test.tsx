import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { Logo } from "./Header";

afterEach(cleanup);

describe("CornerLab brand header", () => {
  it("shows the new wordmark with a distinctive scalable C/L symbol", () => {
    render(<MemoryRouter><Logo /></MemoryRouter>);
    const home = screen.getByRole("link", { name: "CornerLab, página inicial" });
    expect(home).toHaveAttribute("href", "/");
    expect(home).toHaveTextContent("CORNERLAB");
    expect(home).toHaveTextContent("FIGHT INTELLIGENCE");
    const symbol = home.querySelector("svg");
    expect(symbol).toHaveAttribute("viewBox", "0 0 48 48");
    expect(symbol).toHaveAttribute("aria-hidden", "true");
    expect(symbol?.querySelectorAll("path")).toHaveLength(3);
    expect(symbol?.getAttribute("class")).toContain("size-10");
  });
});
