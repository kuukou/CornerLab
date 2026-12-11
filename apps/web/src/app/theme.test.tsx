import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider, useTheme } from "./theme";

function ThemeProbe() {
  const { theme, toggle } = useTheme();
  return <button type="button" onClick={toggle}>Tema: {theme}</button>;
}
beforeEach(() => { document.documentElement.dataset.theme = "dark"; localStorage.clear(); });
afterEach(cleanup);

describe("Tema CornerLab", () => {
  it("inicia no escuro, independentemente da preferência do sistema", () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    expect(screen.getByRole("button", { name: "Tema: dark" })).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
  it("permite claro e depois escuro e memoriza a escolha", () => {
    render(<ThemeProvider><ThemeProbe /></ThemeProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Tema: dark" }));
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(localStorage.getItem("cornerlab:theme")).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Tema: light" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("cornerlab:theme")).toBe("dark");
  });
});
