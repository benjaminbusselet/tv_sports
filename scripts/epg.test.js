import { describe, it, expect } from "vitest";
import { looksLikeLimitPage } from "./epg.js";

describe("looksLikeLimitPage", () => {
  it("does not block a real, valid EPG XML feed", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8" ?>\n<tv><channel id="beIN.fr"><display-name>beIN Sports</display-name></channel></tv>`;
    expect(looksLikeLimitPage(xml)).toBe(false);
  });

  it("detects the real Open-EPG blocking page", () => {
    expect(looksLikeLimitPage("You reached the download limit")).toBe(true);
  });

  it("detects an answer that does not look like XML", () => {
    expect(looksLikeLimitPage("<html><body>error</body></html>")).toBe(true);
  });
});
