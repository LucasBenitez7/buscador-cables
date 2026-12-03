"use client";

import { cn } from "cn";
import { ArrowUpLeftIcon, HistoryIcon, XIcon } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type FocusEvent,
  type KeyboardEvent,
} from "react";
import { flushSync } from "react-dom";
import { matchSearchHistory, normalizeSearch, type SearchScope } from "@cables/shared";
import { SearchInput } from "@/components/ui/search-input";
import {
  deleteSearchAction,
  listSearchHistoryAction,
  recordSearchAction,
} from "@/features/search-history/actions";
import { knownSearchHistory as known } from "@/features/search-history/cache";

type Props = Omit<ComponentProps<typeof SearchInput>, "ref"> & {
  /** Which box this is: each one keeps its own recent searches. */
  scope: SearchScope;
  /** For a controlled box (`value`): how the history changes its text. */
  onValueChange?: (value: string) => void;
  /** The look of the searches in the list: codes go monospaced, like the box. */
  entryClassName?: string;
};

/**
 * A search box with the recent searches of whoever is signed in, like YouTube's: when it gets
 * the focus it shows them under it, filtered by what is typed. Each one searches again when
 * touched; its arrow puts it in the box to keep typing; its ✕ removes it. Every search sent from
 * the form of the box is kept (`recordSearchAction`), whatever the page does with it.
 *
 * The list is asked for the first time the box gets the focus, not with the page.
 */
export function SearchHistoryInput({
  scope,
  onValueChange,
  entryClassName,
  onChange,
  onFocus,
  onKeyDown,
  className,
  ...inputProps
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [entries, setStoredEntries] = useState<string[] | null>(() => known.get(scope) ?? null);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState(String(inputProps.value ?? inputProps.defaultValue ?? ""));

  const shown = open && entries ? matchSearchHistory(entries, typed) : [];

  function setEntries(update: (current: string[] | null) => string[] | null) {
    setStoredEntries((current) => {
      const next = update(current);
      if (next) known.set(scope, next);
      return next;
    });
  }

  // Cada búsqueda que sale del formulario del buscador se guarda, la mande quien la mande.
  useEffect(() => {
    const form = input.current?.form;
    if (!form) return;
    function remember() {
      const query = normalizeSearch(input.current?.value ?? "");
      if (!query) return;
      setEntries((current) =>
        current
          ? [query, ...current.filter((entry) => entry.toLowerCase() !== query.toLowerCase())]
          : current,
      );
      setOpen(false);
      void recordSearchAction(scope, query);
    }
    form.addEventListener("submit", remember);
    return () => form.removeEventListener("submit", remember);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `setEntries` solo envuelve el estado.
  }, [scope]);

  function load() {
    if (entries !== null) return;
    setEntries(() => []);
    // Lo buscado mientras llegaba la lista va delante: el servidor pudo leerla antes de guardarlo.
    void listSearchHistoryAction(scope).then((list) =>
      setEntries((current) => {
        const added = current ?? [];
        const seen = new Set(added.map((entry) => entry.toLowerCase()));
        return [...added, ...list.filter((entry) => !seen.has(entry.toLowerCase()))];
      }),
    );
  }

  /** Puts a text in the box, controlled or not, and lets the page know. */
  function setText(value: string) {
    setTyped(value);
    if (onValueChange) {
      // Antes de enviar el formulario, el texto ya tiene que estar en el campo.
      flushSync(() => onValueChange(value));
    } else if (input.current) {
      input.current.value = value;
    }
  }

  function search(entry: string) {
    setText(entry);
    setOpen(false);
    input.current?.form?.requestSubmit();
  }

  function fill(entry: string) {
    setText(entry);
    input.current?.focus();
    const end = entry.length;
    input.current?.setSelectionRange(end, end);
  }

  function remove(entry: string) {
    setEntries((current) => current?.filter((item) => item !== entry) ?? current);
    void deleteSearchAction(scope, entry);
    input.current?.focus();
  }

  function closeIfLeaving(event: FocusEvent<HTMLDivElement>) {
    if (!wrapper.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
  }

  const entryButtons = () =>
    Array.from(wrapper.current?.querySelectorAll<HTMLButtonElement>("[data-history-entry]") ?? []);

  function moveFromInput(event: KeyboardEvent<HTMLInputElement>) {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowDown" && shown.length > 0) {
      event.preventDefault();
      entryButtons()[0]?.focus();
    }
  }

  function moveInList(event: KeyboardEvent<HTMLButtonElement>) {
    const buttons = entryButtons();
    const index = buttons.indexOf(event.currentTarget);
    if (event.key === "ArrowDown") {
      event.preventDefault();
      buttons[Math.min(index + 1, buttons.length - 1)]?.focus();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (index <= 0) input.current?.focus();
      else buttons[index - 1]?.focus();
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      input.current?.focus();
    }
  }

  return (
    <div ref={wrapper} className="relative min-w-0 flex-1" onBlur={closeIfLeaving}>
      <SearchInput
        {...inputProps}
        ref={input}
        aria-controls={shown.length > 0 ? listId : undefined}
        className={cn("w-full", className)}
        onFocus={(event) => {
          onFocus?.(event);
          load();
          setOpen(true);
        }}
        onChange={(event) => {
          onChange?.(event);
          setTyped(event.target.value);
          setOpen(true);
        }}
        onKeyDown={moveFromInput}
      />
      {shown.length > 0 ? (
        <div
          id={listId}
          role="region"
          aria-label="Búsquedas recientes"
          // El buscador no pierde el foco al tocar la lista: en Safari (iPhone, iPad) un botón no
          // lo recibe, la lista se cerraba al perderlo y el toque no llegaba a ningún botón.
          onMouseDown={(event) => event.preventDefault()}
          className="bg-popover text-popover-foreground absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-lg border p-1 shadow-md"
        >
          <ul>
            {shown.map((entry) => (
              <li key={entry} className="hover:bg-accent flex items-center rounded-md">
                <button
                  type="button"
                  data-history-entry
                  onClick={() => search(entry)}
                  onKeyDown={moveInList}
                  className="focus-visible:bg-accent flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm outline-none"
                >
                  <HistoryIcon aria-hidden className="text-muted-foreground size-4 shrink-0" />
                  <span className={cn("truncate", entryClassName)}>{entry}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fill(entry)}
                  aria-label={`Poner «${entry}» en el buscador`}
                  title="Poner en el buscador"
                  className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 grid size-10 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-3"
                >
                  <ArrowUpLeftIcon aria-hidden className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(entry)}
                  aria-label={`Quitar «${entry}» del historial`}
                  title="Quitar del historial"
                  className="text-muted-foreground hover:text-destructive focus-visible:ring-ring/50 grid size-10 shrink-0 place-items-center rounded-md outline-none focus-visible:ring-3"
                >
                  <XIcon aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
