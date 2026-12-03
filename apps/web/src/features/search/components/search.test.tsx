import { permissionsOfRole } from "@cables/shared";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CableSearchResult, SearchOptions } from "@/server/cables/search";
import { SearchFilters } from "./search-filters";
import { SearchResults } from "./search-results";

// El historial de búsquedas pide al servidor al tocar el buscador: aquí, sin historial.
vi.mock("@/features/search-history/actions", () => ({
  listSearchHistoryAction: vi.fn().mockResolvedValue([]),
  recordSearchAction: vi.fn().mockResolvedValue(undefined),
  deleteSearchAction: vi.fn().mockResolvedValue(undefined),
}));

const { push } = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

const options: SearchOptions = {
  cableTypes: [{ id: "t1", label: "Control" }],
  colors: [{ id: "c1", label: "Gris" }],
  manufacturers: [{ id: "m1", label: "Prysmian" }],
  locations: [
    { id: "p", label: "Norte", type: "PLANT" },
    { id: "a", label: "Norte › Calderas", type: "AREA" },
  ],
  users: [{ id: "u1", label: "Juan Pérez" }],
};

describe("SearchFilters", () => {
  beforeEach(() => push.mockReset());

  // Las flechas giran cuando el panel se abre: el botón de móvil (aria-expanded) y el desplegable.
  it("turns the arrow of the Filtros button with the panel", () => {
    render(<SearchFilters search={{}} options={options} />);
    const button = screen.getByRole("button", { name: /^Filtros/ });
    // El icono de filtros va primero; la flecha, al final.
    const arrow = () =>
      button.querySelectorAll("svg").item(button.querySelectorAll("svg").length - 1);

    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(arrow()).not.toHaveClass("rotate-180");

    fireEvent.click(button);

    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(arrow()).toHaveClass("rotate-180");
  });

  it("gives the «Equipo, bobina, color, medidas y movimientos» summary an arrow that turns when it opens", () => {
    render(<SearchFilters search={{}} options={options} />);
    const summary = screen
      .getByText("Equipo, bobina, color, medidas y movimientos")
      .closest("summary");

    expect(summary?.querySelector("svg")).toHaveClass("group-open:rotate-180");
  });

  // Fase 17: en el portátil los estados se ven siempre; «Más filtros» cuenta solo lo que esconde.
  it("counts on «Más filtros» only the filters it hides, and every one on «Filtros»", () => {
    render(
      <SearchFilters
        search={{ installation: "LAID", connection: "CONNECTED", level: "L1" }}
        options={options}
      />,
    );
    const button = screen.getByRole("button", { name: /Filtros/ });

    expect(button).toHaveTextContent("Filtros (3)");
    expect(button).toHaveTextContent("Más filtros (1)");
    expect(screen.getByLabelText("Instalación")).toHaveValue("LAID");
  });

  it("navigates to a clean, shareable URL keeping the current order", () => {
    render(<SearchFilters search={{ sort: "length", dir: "desc", page: 4 }} options={options} />);

    fireEvent.change(screen.getByLabelText("Código, equipo o descripción"), {
      target: { value: "sh50" },
    });
    fireEvent.change(screen.getByLabelText("Ubicación (incluye lo que contiene)"), {
      target: { value: "a" },
    });
    fireEvent.change(screen.getByLabelText("Longitud (m): desde"), { target: { value: "2,5" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    // Sin campos vacíos y volviendo a la página 1.
    expect(push).toHaveBeenCalledWith(
      "/cables?q=sh50&location=a&lengthMin=2.5&sort=length&dir=desc",
    );
  });

  it("shows the current filters and opens the extra block when one of them is active", () => {
    render(<SearchFilters search={{ q: "SH", color: "c1", sectionMin: 2.5 }} options={options} />);

    expect(screen.getByLabelText("Código, equipo o descripción")).toHaveValue("SH");
    expect(screen.getByLabelText("Sección (mm²): desde")).toHaveValue("2,5");
    expect(
      screen.getByText("Equipo, bobina, color, medidas y movimientos").closest("details"),
    ).toHaveAttribute("open");
  });

  it("filters by who did what and when", () => {
    render(<SearchFilters search={{}} options={options} />);

    fireEvent.change(screen.getByLabelText("Quién"), { target: { value: "u1" } });
    fireEvent.change(screen.getByLabelText("Qué hizo"), { target: { value: "CONNECTED" } });
    fireEvent.change(screen.getByLabelText("Desde"), { target: { value: "2026-11-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(push).toHaveBeenCalledWith("/cables?actor=u1&action=CONNECTED&from=2026-11-01");
  });

  it("opens the extra block when a who / what / when filter is active", () => {
    render(<SearchFilters search={{ action: "MOVED" }} options={options} />);

    expect(
      screen.getByText("Equipo, bobina, color, medidas y movimientos").closest("details"),
    ).toHaveAttribute("open");
    expect(screen.getByLabelText("Qué hizo")).toHaveValue("MOVED");
  });

  it("filters by the reel the cables came out of, with the extra block open", () => {
    render(<SearchFilters search={{ reel: "B-101" }} options={options} />);

    expect(screen.getByLabelText("Bobina (real o estimada)")).toHaveValue("B-101");
    expect(
      screen.getByText("Equipo, bobina, color, medidas y movimientos").closest("details"),
    ).toHaveAttribute("open");
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));
    expect(push).toHaveBeenCalledWith("/cables?reel=B-101");
  });

  it("filters by level, by tray and by the loose ends waiting in it", () => {
    render(<SearchFilters search={{}} options={options} />);

    fireEvent.change(screen.getByLabelText("Nivel"), { target: { value: "L1" } });
    fireEvent.change(screen.getByLabelText("Bandeja (código o parte)"), {
      target: { value: "99uxa00l22036" },
    });
    fireEvent.click(screen.getByLabelText(/Solo con la punta suelta/));
    fireEvent.click(screen.getByRole("button", { name: "Buscar" }));

    expect(push).toHaveBeenCalledWith("/cables?level=L1&tray=99UXA00L22036&loose=1");
  });

  it("has a ✕ to empty each text filter, as every search box", () => {
    render(
      <SearchFilters
        search={{ tray: "99UXA00L22036", equipment: "+99BMA01", reel: "B-101" }}
        options={options}
      />,
    );

    for (const label of ["Bandeja (código o parte)", "Equipo (exacto, en origen o destino)"]) {
      expect(screen.getByLabelText(label)).toHaveAttribute("type", "search");
    }
    expect(screen.getAllByRole("button", { name: "Borrar el texto" })).toHaveLength(3);
    const reel = screen.getByLabelText("Bobina (real o estimada)");
    fireEvent.click(screen.getAllByRole("button", { name: "Borrar el texto" })[2]!);
    expect(reel).toHaveValue("");
  });

  it("clears every filter", () => {
    render(<SearchFilters search={{ q: "SH" }} options={options} />);

    expect(screen.getByRole("link", { name: "Limpiar" })).toHaveAttribute("href", "/cables");
  });

  it("greys out «Limpiar» with nothing searched or filtered", () => {
    render(<SearchFilters search={{ sort: "code", page: 2 }} options={options} />);

    expect(screen.getByRole("button", { name: "Limpiar" })).toBeDisabled();
  });
});

const item = {
  id: "c1",
  code: "SH-50",
  version: 2,
  state: {
    installationStatus: "LAID",
    connectionStatus: "CONNECTED",
    testStatus: "NOT_TESTED",
    looseEnd: null,
    looseEndTray: null,
    originId: "o",
    destinationId: "d",
    deleted: false,
  },
  description: null,
  type: "Control",
  color: { name: "Gris", hex: "#8E9196" },
  conductors: 3,
  crossSectionMm2: 2.5,
  lengthM: 120.5,
  installationStatus: "LAID",
  connectionStatus: "CONNECTED",
  testStatus: "NOT_TESTED",
  level: null,
  originEquipment: null,
  destinationEquipment: null,
  origin: "Caldera 1 › Bandeja norte",
  destination: "Caldera 2 › Armario local",
  originLocationId: "loc-o",
  destinationLocationId: "loc-d",
  lastAction: "UPDATED",
  lastActionAt: new Date("2026-11-11T09:30:00Z"),
  lastActionBy: "Tomás",
} satisfies CableSearchResult["items"][number];

describe("SearchResults", () => {
  it("shows an empty state", () => {
    render(<SearchResults search={{}} result={{ items: [], total: 0, page: 1, pageCount: 0 }} />);

    expect(screen.getByText("No hay cables que cumplan estos filtros.")).toBeInTheDocument();
  });

  // La tabla (tablet y escritorio) y las tarjetas (móvil) están en el DOM; el CSS elige una.
  it("links each code to its record and shows readable values in the table", () => {
    render(
      <SearchResults search={{}} result={{ items: [item], total: 1, page: 1, pageCount: 1 }} />,
    );
    const table = within(screen.getByRole("table"));

    expect(table.getByRole("link", { name: "SH-50" })).toHaveAttribute("href", "/cables/c1");
    expect(table.getByText("3×2,5 mm²")).toBeInTheDocument();
    expect(table.getByText("120,5 m")).toBeInTheDocument();
    // Sin columna «Último movimiento» (fase 14).
    expect(table.queryByText(/Tomás · 11\/11\/26, 10:30/)).toBeNull();
    expect(table.queryByRole("columnheader", { name: /Último movimiento/ })).toBeNull();
  });

  it("labels origin and destination and links their equipment and location", () => {
    render(
      <SearchResults
        search={{}}
        result={{
          items: [{ ...item, originEquipment: "+99BMA01" }],
          total: 1,
          page: 1,
          pageCount: 1,
        }}
      />,
    );
    const table = within(screen.getByRole("table"));

    expect(table.getByText("Origen")).toBeInTheDocument();
    expect(table.getByText("Destino")).toBeInTheDocument();
    expect(table.getByRole("link", { name: "+99BMA01" })).toHaveAttribute(
      "href",
      "/equipment/%2B99BMA01",
    );
    expect(table.getByRole("link", { name: "Caldera 1 › Bandeja norte" })).toHaveAttribute(
      "href",
      "/locations/loc-o",
    );
  });

  it("shows each cable as a card for phones", () => {
    render(
      <SearchResults search={{}} result={{ items: [item], total: 1, page: 1, pageCount: 1 }} />,
    );
    const card = within(screen.getByRole("listitem"));

    expect(card.getByRole("link", { name: "SH-50" })).toHaveAttribute("href", "/cables/c1");
    expect(card.getByText("Caldera 1 › Bandeja norte")).toBeInTheDocument();
    expect(card.getByText("Caldera 2 › Armario local")).toBeInTheDocument();
    // Solo lo que se usa en campo: ni datos técnicos, ni último movimiento, ni «Conexionado».
    expect(card.queryByText("Control · 3×2,5 mm² · 120,5 m")).toBeNull();
    expect(card.queryByText("Datos editados")).toBeNull();
    expect(card.queryByRole("link", { name: /Conexionado/ })).toBeNull();
  });

  it("shows the equipment of each end and where a loose end waits", () => {
    const fromLists = {
      ...item,
      code: "99XAT10W2005",
      level: "L2" as const,
      originEquipment: "99BMA",
      destinationEquipment: "99XAT10AP001",
      origin: null,
      installationStatus: "PARTIALLY_LAID" as const,
      connectionStatus: "ORIGIN_ONLY" as const,
      state: {
        ...item.state,
        installationStatus: "PARTIALLY_LAID" as const,
        connectionStatus: "ORIGIN_ONLY" as const,
        looseEnd: "DESTINATION" as const,
        looseEndTray: "99UXA00L22036",
      },
    };
    render(
      <SearchResults
        search={{}}
        result={{ items: [fromLists], total: 1, page: 1, pageCount: 1 }}
      />,
    );
    const table = within(screen.getByRole("table"));

    expect(table.getByText("99BMA")).toBeInTheDocument();
    expect(table.getByText("99XAT10AP001")).toBeInTheDocument();
    expect(table.getByText("Caldera 2 › Armario local")).toBeInTheDocument();
    expect(table.getByText(/Punta de destino en/)).toBeInTheDocument();
    expect(table.getByRole("link", { name: "99UXA00L22036" })).toHaveAttribute(
      "href",
      "/trays/99UXA00L22036",
    );
  });

  it("marks the sorted column and toggles its direction", () => {
    render(
      <SearchResults
        search={{ q: "sh", sort: "length", dir: "asc" }}
        result={{ items: [item], total: 1, page: 1, pageCount: 1 }}
      />,
    );

    const length = screen.getByRole("columnheader", { name: /Longitud/ });
    expect(length).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("link", { name: /Longitud/ })).toHaveAttribute(
      "href",
      "/cables?q=sh&sort=length&dir=desc",
    );
  });

  it("paginates with links that keep the filters", () => {
    render(
      <SearchResults
        search={{ type: "t1", page: 2 }}
        result={{ items: [item], total: 60, page: 2, pageCount: 3 }}
      />,
    );

    expect(screen.getByRole("link", { name: "← Anterior" })).toHaveAttribute(
      "href",
      "/cables?type=t1",
    );
    expect(screen.getByRole("link", { name: "Siguiente →" })).toHaveAttribute(
      "href",
      "/cables?type=t1&page=3",
    );
    // El número de página va abajo, junto a los botones; arriba, solo el recuento (fase 17).
    expect(screen.getAllByRole("status")[0]).toHaveTextContent(/^60 cables$/);
    expect(screen.getByText(/Página/).closest("nav, div")).toHaveTextContent("Página 2 de 3");
  });

  it("shows the status as coloured badges", () => {
    render(
      <SearchResults search={{}} result={{ items: [item], total: 1, page: 1, pageCount: 1 }} />,
    );

    expect(within(screen.getByRole("table")).getByText("Conectado")).toHaveClass("text-success");
  });

  it("adds an action button per row only when the role can act", () => {
    const result = { items: [item], total: 1, page: 1, pageCount: 1 };
    const { rerender } = render(<SearchResults search={{}} result={result} />);
    expect(screen.queryByRole("button", { name: "Acción" })).toBeNull();

    rerender(
      <SearchResults search={{}} result={result} actions={permissionsOfRole("TECHNICIAN")} />,
    );
    fireEvent.click(within(screen.getByRole("table")).getByRole("button", { name: "Acción" }));

    // Picker with what a technician can do on a laid, connected cable (no corrections here).
    expect(screen.getByRole("button", { name: "Desconectar" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Conectar" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Corregir" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Desconectar" }));
    expect(screen.getByRole("heading", { name: /Desconectar · SH-50/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "← Otra acción" })).toBeInTheDocument();
  });

  it("warns when it shows similar codes instead of matches", () => {
    render(
      <SearchResults
        search={{ q: "shh50" }}
        result={{ items: [item], total: 1, page: 1, pageCount: 1, fuzzy: true }}
      />,
    );

    expect(screen.getByText(/Ningún código contiene «shh50»/)).toBeInTheDocument();
  });
});

// Fase 11: quien conecta va directo a la pestaña Conexionado desde el buscador.
