import { describe, it, expect } from "vitest";
import { extractTeams } from "./ics.js";

describe("extractTeams", () => {
  it("extracts home/away separated by a dash", () => {
    expect(extractTeams("Paris FC - OGC Nice")).toEqual({
      home: "Paris FC",
      away: "OGC Nice",
    });
  });

  it("extracts home/away separated by 'vs'", () => {
    expect(extractTeams("Chelsea vs Arsenal")).toEqual({
      home: "Chelsea",
      away: "Arsenal",
    });
  });

  it("removes the competition brackets at the end of a team name", () => {
    expect(extractTeams("France - Espagne [WC Qualifiers]")).toEqual({
      home: "France",
      away: "Espagne",
    });
  });

  it("handles an F1 Grand Prix without an away team", () => {
    const result = extractTeams("🏎️ Grand Prix de Monaco");
    expect(result.away).toBe("Formule 1");
    expect(result.home).toContain("Monaco");
  });

  it("returns the raw title if no separator is found", () => {
    expect(extractTeams("Title without separator")).toEqual({
      home: "Title without separator",
      away: "",
    });
  });
});
