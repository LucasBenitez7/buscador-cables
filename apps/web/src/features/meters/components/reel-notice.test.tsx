import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReelNotice } from "./reel-notice";

describe("ReelNotice", () => {
  it("says which reel the list shows, with a way back to the reels and out of the filter", () => {
    render(<ReelNotice reel="B-101" status="En obra" clearHref="/cables?level=L2" />);

    expect(screen.getByRole("status")).toHaveTextContent("Cables de la bobina B-101 · En obra");
    expect(screen.getByRole("link", { name: "Ver todas las bobinas" })).toHaveAttribute(
      "href",
      "/reels",
    );
    expect(screen.getByRole("link", { name: "Quitar filtro" })).toHaveAttribute(
      "href",
      "/cables?level=L2",
    );
  });

  it("leaves the state out when the Excel brings none", () => {
    render(<ReelNotice reel="B-101" status={null} clearHref="/cables" />);

    expect(screen.getByRole("status")).toHaveTextContent("Cables de la bobina B-101");
    expect(screen.getByRole("status")).not.toHaveTextContent("·");
  });
});

describe("ReelNotice with the reels it found", () => {
  it("links the reel the name is, whatever name was typed", () => {
    render(
      <ReelNotice
        reel="EJ-DRUM 10"
        reels={[{ id: "r1", label: "30 · EJ-DRUM 10", kind: "ELECTRICAL" }]}
        status={null}
        clearHref="/cables"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Cables de la bobina 30 · EJ-DRUM 10");
    expect(screen.getByRole("link", { name: "30 · EJ-DRUM 10" })).toHaveAttribute(
      "href",
      "/reels/r1",
    );
  });

  it("says which file each reel is from when both have one with that number", () => {
    render(
      <ReelNotice
        reel="26"
        reels={[
          { id: "e", label: "26", kind: "ELECTRICAL" },
          { id: "i", label: "26", kind: "INSTRUMENTATION" },
        ]}
        status={null}
        clearHref="/cables"
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Cables de las bobinas 26 (eléctrico), 26 (instrumentación)",
    );
  });

  it("sends to «Bobinas» with the same search when many reels match", () => {
    const reels = ["1", "2", "3", "4"].map((id) => ({
      id,
      label: `${id} · EJ-DRUM ${id}`,
      kind: "ELECTRICAL" as const,
    }));
    render(<ReelNotice reel="EJ-DRUM" reels={reels} status={null} clearHref="/cables" />);

    expect(screen.getByRole("status")).toHaveTextContent("Cables de las 4 bobinas con «EJ-DRUM»");
    expect(screen.getByRole("link", { name: "Ver esas bobinas" })).toHaveAttribute(
      "href",
      "/reels?q=EJ-DRUM",
    );
  });
});
