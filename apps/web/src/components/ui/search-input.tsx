"use client";

import { cn } from "cn";
import { XIcon } from "lucide-react";
import { useRef, useState, type ComponentProps, type RefObject } from "react";
import { Input } from "./input";

type Props = Omit<ComponentProps<typeof Input>, "type"> & {
  /** Classes for the box around the field (its width, for example). */
  containerClassName?: string;
};

/**
 * A search field with its own ✕ to empty it, the same on every browser: the browser's own one
 * (only in Chrome and Edge, and dark on dark) is hidden in `globals.css`. Emptying it fires the
 * field's `onChange` like typing does, so controlled fields and the pages that listen to it
 * learn of it the usual way. Only shown while there is text.
 */
export function SearchInput({ containerClassName, className, ref, onChange, ...props }: Props) {
  const input = useRef<HTMLInputElement | null>(null);
  const [typed, setTyped] = useState(String(props.defaultValue ?? "") !== "");
  const filled = props.value !== undefined ? String(props.value) !== "" : typed;

  function setRef(node: HTMLInputElement | null) {
    input.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) (ref as RefObject<HTMLInputElement | null>).current = node;
  }

  function clear() {
    const field = input.current;
    if (!field) return;
    // Con el `setter` nativo React ve el cambio y avisa a `onChange`, controlado o no.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(field, "");
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.focus();
  }

  return (
    <div className={cn("relative w-full min-w-0", containerClassName)}>
      <Input
        {...props}
        ref={setRef}
        type="search"
        onChange={(event) => {
          setTyped(event.target.value !== "");
          onChange?.(event);
        }}
        className={cn("pr-9", className)}
      />
      {filled && !props.disabled && !props.readOnly ? (
        <button
          type="button"
          onClick={clear}
          // El campo no pierde el foco: en el móvil el teclado no se cierra y se sigue escribiendo.
          onMouseDown={(event) => event.preventDefault()}
          aria-label="Borrar el texto"
          title="Borrar el texto"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 absolute top-1/2 right-1 grid size-8 -translate-y-1/2 place-items-center rounded-md outline-none focus-visible:ring-3"
        >
          <XIcon aria-hidden className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
