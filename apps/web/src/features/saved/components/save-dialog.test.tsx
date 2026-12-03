import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SelectCheckbox, SelectionControl, SelectionProvider } from "@/components/selection";
import { SaveChosenButton } from "./save-dialog";

const foldersFor = vi.fn();
vi.mock("@/features/saved/actions", () => ({
  foldersForAction: (...args: unknown[]) => foldersFor(...args),
  saveItemsAction: vi.fn(),
}));

beforeEach(() => {
  foldersFor.mockReset();
  foldersFor.mockResolvedValue({ ok: true, folders: [] });
});

// Tres tiradas de una bobina (inventadas): dos de un mismo cable y una que la web no tiene.
const pulls = [
  { key: "p1", label: "99XAA01W001.2" },
  { key: "p2", label: "99XAA01W001.2" },
  { key: "p3", label: "99XAA09W001" },
];

function Pulls() {
  return (
    <SelectionProvider
      title="Bobina 26 · tiradas"
      items={pulls}
      actions={<SaveChosenButton kind="CABLE" keys={{ p1: "c1", p2: "c1" }} />}
    >
      <SelectionControl />
      {pulls.map((item) => (
        <SelectCheckbox key={item.key} item={item} />
      ))}
    </SelectionProvider>
  );
}

describe("SaveChosenButton", () => {
  it("saves the cables of the chosen rows once each, and nothing for a row without one", async () => {
    render(<Pulls />);
    fireEvent.click(screen.getByRole("button", { name: "Seleccionar" }));
    const save = () => screen.getByRole("button", { name: "Añadir a carpetas" });

    fireEvent.click(screen.getByRole("checkbox", { name: "Elegir 99XAA09W001" }));
    expect(save()).toBeDisabled();

    for (const box of screen.getAllByRole("checkbox", { name: "Elegir 99XAA01W001.2" })) {
      fireEvent.click(box);
    }
    fireEvent.click(save());

    await waitFor(() => expect(foldersFor).toHaveBeenCalledWith([{ kind: "CABLE", key: "c1" }]));
    expect(screen.getByRole("dialog")).toHaveTextContent("99XAA01W001.2");
  });

  it("names what it saves by its kind when there are several", async () => {
    const reels = [
      { key: "r1", label: "26 · EJ-DRUM 10" },
      { key: "r2", label: "27" },
    ];
    render(
      <SelectionProvider title="Bobinas" items={reels} actions={<SaveChosenButton kind="REEL" />}>
        <SelectionControl />
      </SelectionProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Seleccionar" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Seleccionar todas" }));
    fireEvent.click(screen.getByRole("button", { name: "Añadir a carpetas" }));

    await waitFor(() =>
      expect(foldersFor).toHaveBeenCalledWith([
        { kind: "REEL", key: "r1" },
        { kind: "REEL", key: "r2" },
      ]),
    );
    expect(screen.getByRole("dialog")).toHaveTextContent("2 bobinas");
  });
});
