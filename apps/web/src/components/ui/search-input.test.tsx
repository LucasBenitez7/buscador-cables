import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { SearchInput } from "./search-input";

const clearButton = () => screen.queryByRole("button", { name: "Borrar el texto" });

describe("SearchInput", () => {
  it("shows the ✕ only with text, and empties the field without submitting the form", () => {
    const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
    const onChange = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <SearchInput aria-label="Buscar" defaultValue="" onChange={onChange} />
      </form>,
    );
    const input = screen.getByLabelText<HTMLInputElement>("Buscar");
    expect(input).toHaveAttribute("type", "search");
    expect(clearButton()).toBeNull();

    fireEvent.change(input, { target: { value: "99XAT10" } });
    fireEvent.click(clearButton()!);

    expect(input.value).toBe("");
    expect(input).toHaveFocus();
    expect(clearButton()).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ target: expect.objectContaining({ value: "" }) }),
    );
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("empties a controlled field through its onChange", () => {
    function Controlled() {
      const [value, setValue] = useState("bomba");
      return (
        <SearchInput
          aria-label="Buscar"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
      );
    }
    render(<Controlled />);
    const input = screen.getByLabelText<HTMLInputElement>("Buscar");

    fireEvent.click(clearButton()!);

    expect(input.value).toBe("");
    expect(clearButton()).toBeNull();
  });
});
