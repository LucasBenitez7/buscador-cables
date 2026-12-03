import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState } from "react";
import type { SearchScope } from "@cables/shared";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { listSearchHistoryAction, recordSearchAction, deleteSearchAction } = vi.hoisted(() => ({
  listSearchHistoryAction: vi.fn(),
  recordSearchAction: vi.fn(),
  deleteSearchAction: vi.fn(),
}));

vi.mock("@/features/search-history/actions", () => ({
  listSearchHistoryAction,
  recordSearchAction,
  deleteSearchAction,
}));

// Cada test con el módulo de nuevo: lo ya leído se guarda por buscador mientras la página vive.
async function load() {
  vi.resetModules();
  return (await import("./search-history-input")).SearchHistoryInput;
}

async function renderBox(onSubmit = vi.fn(), scope: SearchScope = "CABLES") {
  const SearchHistoryInput = await load();
  render(
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(new FormData(event.currentTarget).get("q"));
      }}
    >
      <SearchHistoryInput scope={scope} name="q" aria-label="Buscar" defaultValue="" />
    </form>,
  );
  return screen.getByLabelText<HTMLInputElement>("Buscar");
}

const recent = () => screen.findByRole("region", { name: "Búsquedas recientes" });

describe("SearchHistoryInput", () => {
  beforeEach(() => {
    listSearchHistoryAction.mockReset().mockResolvedValue(["99XAT10W2005", "bomba"]);
    recordSearchAction.mockReset().mockResolvedValue(undefined);
    deleteSearchAction.mockReset().mockResolvedValue(undefined);
  });

  it("shows the recent searches of the box when it gets the focus, filtered by the text", async () => {
    const box = await renderBox();

    fireEvent.focus(box);
    const list = await recent();
    expect(within(list).getByText("99XAT10W2005")).toBeInTheDocument();
    expect(within(list).getByText("bomba")).toBeInTheDocument();
    expect(listSearchHistoryAction).toHaveBeenCalledWith("CABLES");

    fireEvent.change(box, { target: { value: "bom" } });
    expect(within(await recent()).queryByText("99XAT10W2005")).toBeNull();
  });

  it("shows every recent search again when the ✕ of the box empties it", async () => {
    const onSubmit = vi.fn();
    const box = await renderBox(onSubmit);
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "bom" } });
    expect(within(await recent()).queryByText("99XAT10W2005")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Borrar el texto" }));

    expect(box.value).toBe("");
    expect(within(await recent()).getByText("99XAT10W2005")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("searches a recent one when touched, and keeps it", async () => {
    const onSubmit = vi.fn();
    const box = await renderBox(onSubmit);
    fireEvent.focus(box);

    fireEvent.click(within(await recent()).getByText("bomba"));

    expect(onSubmit).toHaveBeenCalledWith("bomba");
    expect(recordSearchAction).toHaveBeenCalledWith("CABLES", "bomba");
  });

  it("puts a recent one in the box with its arrow, without searching", async () => {
    const onSubmit = vi.fn();
    const box = await renderBox(onSubmit);
    fireEvent.focus(box);

    fireEvent.click(await screen.findByRole("button", { name: "Poner «bomba» en el buscador" }));

    expect(box.value).toBe("bomba");
    expect(onSubmit).not.toHaveBeenCalled();
    expect(recordSearchAction).not.toHaveBeenCalled();
  });

  it("removes a recent one with its ✕", async () => {
    const box = await renderBox();
    fireEvent.focus(box);

    fireEvent.click(await screen.findByRole("button", { name: "Quitar «bomba» del historial" }));

    await waitFor(() => expect(screen.queryByText("bomba")).toBeNull());
    expect(deleteSearchAction).toHaveBeenCalledWith("CABLES", "bomba");
  });

  it("keeps every search sent from the form, and puts it first", async () => {
    const box = await renderBox(vi.fn(), "TRAYS");
    fireEvent.focus(box);
    await recent();

    fireEvent.change(box, { target: { value: "  99UXA  " } });
    fireEvent.submit(box.closest("form")!);

    expect(recordSearchAction).toHaveBeenCalledWith("TRAYS", "99UXA");
    fireEvent.change(box, { target: { value: "" } });
    const items = within(await recent()).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("99UXA");
  });

  // Al buscar antes de que llegara la lista, la respuesta del servidor la pisaba.
  it("keeps what was searched while the list was on its way", async () => {
    let answer: (list: string[]) => void = () => {};
    listSearchHistoryAction.mockReturnValue(new Promise<string[]>((done) => (answer = done)));
    const box = await renderBox(vi.fn(), "TRAYS");
    fireEvent.focus(box);

    fireEvent.change(box, { target: { value: "99UBA" } });
    fireEvent.submit(box.closest("form")!);
    answer(["bomba"]);

    fireEvent.change(box, { target: { value: "" } });
    const items = within(await recent()).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual(["99UBA", "bomba"]);
  });

  // En Safari el buscador perdía el foco al tocar la lista y esta se cerraba antes del toque.
  it("keeps the focus in the box when the list is touched", async () => {
    const box = await renderBox();
    fireEvent.focus(box);
    const list = await recent();

    // `fireEvent` devuelve false cuando el evento se canceló.
    expect(fireEvent.mouseDown(within(list).getByText("bomba"))).toBe(false);
  });

  // En una tableta compartida, quien entra después no ve lo que se recordaba del anterior.
  it("asks again for the list after forgetting it, and only once before", async () => {
    const box = await renderBox();
    fireEvent.focus(box);
    await recent();
    fireEvent.blur(box);
    fireEvent.focus(box);
    expect(listSearchHistoryAction).toHaveBeenCalledTimes(1);

    const { forgetSearchHistory, knownSearchHistory } = await import("../cache");
    forgetSearchHistory();
    expect(knownSearchHistory.size).toBe(0);
  });

  it("changes a controlled box through the page", async () => {
    const SearchHistoryInput = await load();
    function Controlled() {
      const [value, setValue] = useState("");
      return (
        <SearchHistoryInput
          scope="HOME"
          aria-label="Buscar"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onValueChange={setValue}
        />
      );
    }
    render(<Controlled />);
    const box = screen.getByLabelText<HTMLInputElement>("Buscar");
    fireEvent.focus(box);

    fireEvent.click(await screen.findByRole("button", { name: "Poner «bomba» en el buscador" }));

    expect(box.value).toBe("bomba");
  });
});
