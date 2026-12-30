import { describe, it, expect } from "vitest";
import { ymdParis, todayParisYMD, addDaysYMD } from "./dates.js";

describe("ymdParis", () => {
  it("accepts a Date object", () => {
    expect(ymdParis(new Date("2026-03-15T10:00:00Z"))).toBe("20260315");
  });

  it("accepts an ISO string", () => {
    expect(ymdParis("2026-03-15T10:00:00Z")).toBe("20260315");
  });

  it("converts UTC to the Europe/Paris calendar day (+1h/+2h offset)", () => {
    // 23:30 UTC on March 14 = 00:30 (CET, UTC+1) on March 15 in Paris
    expect(ymdParis("2026-03-14T23:30:00Z")).toBe("20260315");
  });

  it("crosses the summer/winter time change without a shift", () => {
    // 2026 switch to summer time: last Sunday of March (03-29, 1:00 UTC)
    expect(ymdParis("2026-03-29T00:30:00Z")).toBe("20260329"); // before the switch (CET, UTC+1)
    expect(ymdParis("2026-03-29T01:30:00Z")).toBe("20260329"); // after the switch (CEST, UTC+2)
  });
});

describe("todayParisYMD", () => {
  it("returns the YYYYMMDD format (8 digits)", () => {
    expect(todayParisYMD()).toMatch(/^\d{8}$/);
  });
});

describe("addDaysYMD", () => {
  it("adds days within the same month", () => {
    expect(addDaysYMD("20260310", 3)).toBe("20260313");
  });

  it("crosses the end of a month", () => {
    expect(addDaysYMD("20260228", 1)).toBe("20260301");
  });

  it("crosses the end of a year", () => {
    expect(addDaysYMD("20261230", 3)).toBe("20270102");
  });

  it("accepts a negative offset", () => {
    expect(addDaysYMD("20260301", -1)).toBe("20260228");
  });
});
