"use client";

import { cn } from "cn";
import { ChevronDownIcon, SlidersHorizontalIcon } from "lucide-react";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  CABLE_ACTIONS,
  CABLE_ACTION_LABELS,
  CABLE_LEVELS,
  CABLE_LEVEL_LABELS,
  CONNECTION_STATUSES,
  CONNECTION_STATUS_LABELS,
  TEST_STATUSES,
  TEST_STATUS_LABELS,
  INSTALLATION_STATUSES,
  INSTALLATION_STATUS_LABELS,
  cableSearchQuery,
  hasActivityFilters,
  parseCableSearch,
  type CableSearch,
} from "@cables/shared";
import { FormActions } from "@/components/form-actions";
import { usePendingNavigation } from "@/components/pending-list";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchInput } from "@/components/ui/search-input";
import { NativeSelect } from "@/components/ui/native-select";
import { SearchableSelect, toOptions } from "@/components/searchable-select";
import { SearchHistoryInput } from "@/features/search-history/components/search-history-input";
import type { SearchOptions } from "@/server/cables/search";

type Props = { search: CableSearch; options: SearchOptions };

const RANGES = [
  ["section", "Sección (mm²)"],
  ["diameter", "Diámetro exterior (mm)"],
  ["length", "Longitud (m)"],
] as const;

/**
 * Filtros del buscador. Al buscar se navega a una URL limpia (`/cables?q=…`),
 * así que los filtros se pueden compartir y el botón atrás funciona. El orden
 * actual se conserva; la página vuelve a la 1.
 */
export function SearchFilters({ search, options }: Props) {
  const { navigate, pending } = usePendingNavigation();
  const [expanded, setExpanded] = useState(false);
  const advancedActive = Boolean(
    search.manufacturer ||
    search.equipment ||
    search.reel ||
    search.color ||
    hasActivityFilters(search) ||
    RANGES.some(
      ([name]) => search[`${name}Min`] !== undefined || search[`${name}Max`] !== undefined,
    ),
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = Object.fromEntries(
      [...new FormData(event.currentTarget)].map(([key, value]) => [key, String(value)]),
    );
    const next = parseCableSearch({
      ...values,
      sort: search.sort,
      dir: search.dir,
      size: search.size === undefined ? undefined : String(search.size),
    });
    navigate(`/cables${cableSearchQuery(next)}`);
  }

  const text = (value: number | string | undefined) =>
    value === undefined ? "" : String(value).replace(".", ",");

  // En el móvil solo se ve el cuadro de búsqueda; el resto se despliega con "Filtros". En el
  // portátil se ven también los tres estados; el resto, con "Más filtros" (fase 17).
  const { q: _q, sort: _sort, dir: _dir, page: _page, size: _size, ...filters } = search;
  const activeCount = Object.values(filters).filter((value) => value !== undefined).length;
  const shownOnLaptop = [filters.installation, filters.connection, filters.test].filter(
    (value) => value !== undefined,
  ).length;
  const hiddenCount = activeCount - shownOnLaptop;

  return (
    // La clave reinicia los campos cuando cambia la URL (botón atrás, "Limpiar").
    <form
      key={cableSearchQuery(search)}
      onSubmit={submit}
      role="search"
      aria-label="Buscar cables"
      className="bg-card space-y-4 rounded-lg border p-4"
    >
      <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]">
        <div className="min-w-0 space-y-1.5">
          <Label htmlFor="q">Código, equipo o descripción</Label>
          <SearchHistoryInput
            scope="CABLES"
            id="q"
            name="q"
            defaultValue={search.q ?? ""}
            placeholder="99xat10w2005, 99BMA, bomba…"
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
        <Button
          type="button"
          variant="outline"
          className="md:order-last"
          aria-expanded={expanded}
          aria-controls="cable-filters"
          onClick={() => setExpanded((value) => !value)}
        >
          <SlidersHorizontalIcon />
          <span className="md:hidden">Filtros{activeCount > 0 ? ` (${activeCount})` : ""}</span>
          <span className="hidden md:inline">
            Más filtros{hiddenCount > 0 ? ` (${hiddenCount})` : ""}
          </span>
          {/* Gira al abrir el panel: se ve que el botón despliega algo. */}
          <ChevronDownIcon
            aria-hidden
            className={cn(
              "transition-transform motion-safe:duration-200",
              expanded && "rotate-180",
            )}
          />
        </Button>
        {/* Los estados: a la vista en el portátil; en el móvil, al desplegar "Filtros". */}
        <div
          className={cn(
            "gap-3 sm:grid-cols-2 md:contents",
            expanded ? "grid grid-cols-1" : "hidden",
          )}
        >
          <Filter label="Instalación" htmlFor="installation">
            <Select id="installation" name="installation" defaultValue={search.installation}>
              {INSTALLATION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {INSTALLATION_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Filter>
          <Filter label="Conexión" htmlFor="connection">
            <Select id="connection" name="connection" defaultValue={search.connection}>
              {CONNECTION_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {CONNECTION_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Filter>
          <Filter label="Timbrado" htmlFor="test">
            <Select id="test" name="test" defaultValue={search.test}>
              {TEST_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {TEST_STATUS_LABELS[status]}
                </option>
              ))}
            </Select>
          </Filter>
        </div>
      </div>

      <div
        id="cable-filters"
        className={cn("space-y-4 border-t pt-4", expanded ? "block" : "hidden")}
      >
        <Filter label="Ubicación (incluye lo que contiene)" htmlFor="location">
          <SearchableSelect
            id="location"
            name="location"
            defaultValue={search.location}
            options={toOptions(options.locations)}
            emptyLabel="Todos"
          />
        </Filter>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
          <Filter label="Tipo" htmlFor="type">
            <SearchableSelect
              id="type"
              name="type"
              defaultValue={search.type}
              options={toOptions(options.cableTypes)}
              emptyLabel="Todos"
            />
          </Filter>
          <Filter label="Nivel" htmlFor="level">
            <Select id="level" name="level" defaultValue={search.level}>
              {CABLE_LEVELS.map((level) => (
                <option key={level} value={level}>
                  {CABLE_LEVEL_LABELS[level]}
                </option>
              ))}
            </Select>
          </Filter>
          <Filter label="Bandeja (código o parte)" htmlFor="tray">
            <SearchInput
              id="tray"
              name="tray"
              defaultValue={search.tray ?? ""}
              placeholder="99UXA00L22036"
              autoComplete="off"
              spellCheck={false}
              className="font-mono uppercase"
            />
          </Filter>
          <label className="flex min-h-10 cursor-pointer items-center gap-2 self-end text-sm">
            <input
              type="checkbox"
              name="loose"
              value="1"
              defaultChecked={search.loose === "1"}
              className="accent-primary size-4"
            />
            Solo con la punta suelta (en esa bandeja, si la indicas)
          </label>
        </div>

        <details open={advancedActive} className="group">
          <summary className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex cursor-pointer list-none items-center gap-1 rounded-sm text-sm transition-colors outline-none select-none focus-visible:ring-3 [&::-webkit-details-marker]:hidden">
            Equipo, bobina, color, medidas y movimientos
            {/* Gira al abrir: en escritorio también se ve que el bloque se despliega. */}
            <ChevronDownIcon
              aria-hidden
              className="size-4 transition-transform group-open:rotate-180 motion-safe:duration-200"
            />
          </summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Filter label="Equipo (exacto, en origen o destino)" htmlFor="equipment">
              <SearchInput
                id="equipment"
                name="equipment"
                defaultValue={search.equipment ?? ""}
                placeholder="+99BMA01"
                autoComplete="off"
                spellCheck={false}
                className="font-mono uppercase"
              />
            </Filter>
            <Filter label="Bobina (real o estimada)" htmlFor="reel">
              <SearchInput
                id="reel"
                name="reel"
                defaultValue={search.reel ?? ""}
                placeholder="Número, drum o solicitud"
                autoComplete="off"
                spellCheck={false}
              />
            </Filter>
            <Filter label="Color" htmlFor="color">
              <SearchableSelect
                id="color"
                name="color"
                defaultValue={search.color}
                options={toOptions(options.colors)}
                emptyLabel="Todos"
              />
            </Filter>
            <Filter label="Fabricante" htmlFor="manufacturer">
              <SearchableSelect
                id="manufacturer"
                name="manufacturer"
                defaultValue={search.manufacturer}
                options={toOptions(options.manufacturers)}
                emptyLabel="Todos"
              />
            </Filter>
            {RANGES.map(([name, label]) => (
              <fieldset key={name} className="space-y-1.5">
                <legend className="text-sm leading-none font-medium">{label}</legend>
                <div className="flex items-center gap-2">
                  <Input
                    name={`${name}Min`}
                    aria-label={`${label}: desde`}
                    placeholder="desde"
                    inputMode="decimal"
                    defaultValue={text(search[`${name}Min`])}
                  />
                  <span aria-hidden>–</span>
                  <Input
                    name={`${name}Max`}
                    aria-label={`${label}: hasta`}
                    placeholder="hasta"
                    inputMode="decimal"
                    defaultValue={text(search[`${name}Max`])}
                  />
                </div>
              </fieldset>
            ))}
          </div>
          <fieldset className="mt-4 space-y-3">
            <legend className="text-sm font-medium">
              Movimientos{" "}
              <span className="text-muted-foreground font-normal">(quién, qué, cuándo)</span>
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Filter label="Quién" htmlFor="actor">
                <SearchableSelect
                  id="actor"
                  name="actor"
                  defaultValue={search.actor}
                  options={toOptions(options.users)}
                  emptyLabel="Todos"
                />
              </Filter>
              <Filter label="Qué hizo" htmlFor="action">
                <Select id="action" name="action" defaultValue={search.action}>
                  {CABLE_ACTIONS.map((action) => (
                    <option key={action} value={action}>
                      {CABLE_ACTION_LABELS[action]}
                    </option>
                  ))}
                </Select>
              </Filter>
              <Filter label="Desde" htmlFor="from">
                <Input id="from" name="from" type="date" defaultValue={search.from ?? ""} />
              </Filter>
              <Filter label="Hasta" htmlFor="to">
                <Input id="to" name="to" type="date" defaultValue={search.to ?? ""} />
              </Filter>
            </div>
          </fieldset>
        </details>
      </div>

      <FormActions
        submitLabel="Buscar"
        pending={pending}
        clearHref="/cables"
        active={Boolean(search.q) || activeCount > 0}
      />
    </form>
  );
}

function Filter({
  label,
  htmlFor,
  wide,
  children,
}: {
  label: string;
  htmlFor: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={wide ? "min-w-56 flex-1 space-y-1.5" : "space-y-1.5"}>
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}

function Select({ children, defaultValue, ...props }: React.ComponentProps<"select">) {
  return (
    <NativeSelect {...props} defaultValue={defaultValue ?? ""}>
      <option value="">Todos</option>
      {children}
    </NativeSelect>
  );
}
