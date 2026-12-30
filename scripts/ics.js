#!/usr/bin/env node

/* eslint-env node */

/**
 * ICS Fetcher - Fixtures only (YYYYMMDD)
 * - Reads config/icsSources.json (https)
 * - Parses VEVENT
 * - Filters on the Europe/Paris day (YYYYMMDD), removes duplicates, sorts
 * - Works in the in-memory pipeline + CLI debug
 */

import fs from "node:fs/promises";
import https from "node:https";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function httpGet(url) {
  return new Promise((resolve, reject) => {
    https
      .get(
        url.replace(/^webcal:\/\//, "http://"),
        { headers: { "User-Agent": "tv-sports/ics" } },
        (res) => {
          let data = "";
          res.on("data", (c) => (data += c));
          res.on("end", () => resolve(data));
        }
      )
      .on("error", reject);
  });
}

function parseICS(content) {
  const lines = content.split(/\r?\n/);
  const out = [];
  let ev = null;

  for (const line of lines) {
    // Handle a folded line (starts with a space)
    const currentLine = line.startsWith(' ') && ev && ev._lastKey ? 
      ev[ev._lastKey] += line.substring(1) : line;
    
    if (currentLine.startsWith("BEGIN:VEVENT")) {
      ev = { _lastKey: null };
      continue;
    }
    if (currentLine.startsWith("END:VEVENT")) {
      if (ev) {
        delete ev._lastKey;
        out.push(ev);
      }
      ev = null;
      continue;
    }
    if (!ev) continue;

    const i = currentLine.indexOf(":");
    if (i === -1) continue;

    const key = currentLine.slice(0, i);
    const val = currentLine.slice(i + 1).trim();
    
    // Store the key to handle the next lines
    ev._lastKey = key.toLowerCase();

    // Add the value to the matching property
    if (key === "SUMMARY") ev.title = val;
    else if (key === "DESCRIPTION") ev.description = val;
    else if (key === "URL") ev.url = val;
    else if (key.startsWith("DTSTART")) ev.start = val;
    else if (key.startsWith("DTEND")) ev.end = val;
    else if (key === "UID") ev.uid = val;
    else if (key === "LOCATION") ev.location = val;
  }

  return out;
}

function toISO(dt) {
  if (!dt) return null;

  let m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z)?$/.exec(dt);
  if (m) {
    const [, y, mo, d, h, mi, s] = m;
    return new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s)).toISOString();
  }

  m = /^(\d{4})(\d{2})(\d{2})$/.exec(dt);
  if (m) {
    const [, y, mo, d] = m;
    return new Date(Date.UTC(+y, +mo - 1, +d, 0, 0, 0)).toISOString();
  }

  return dt;
}

export function extractTeams(title = "") {
  // If it is a Formula 1 event (contains 'Grand Prix' or '🏎️')
  if (title.includes('Grand Prix') || title.includes('🏎️')) {
    // Extract the name of the Grand Prix
    const gpMatch = title.match(/🏎️\s*([^(]+)/) || title.match(/Grand Prix (?:d[eu]\s+)?([^(]+)/i);
    const gpName = gpMatch ? gpMatch[1].trim() : 'Course de Formule 1';
    return { home: gpName, away: 'Formule 1' };
  }

  // For other sports (football, rugby, etc.)
  const clean = title
    .replace(/\s*\([^)]*\)\s*$/, "")
    .replace(/^[⚽🏉]\s*/u, "")
    .trim();

  const parts = clean.split(/\s+(?:\/|v|vs|versus|–|—|-)\s+/i);

  if (parts.length >= 2) {
    // Clean team names by removing [WC Qualifiers], etc.
    const cleanHome = parts[0]
      .trim()
      .replace(/\s*\[.*\]$/, "")
      .trim();
    const cleanAway = parts[1]
      .trim()
      .replace(/\s*\[.*\]$/, "")
      .trim();

    return { home: cleanHome, away: cleanAway };
  }

  return { home: title || "", away: "" };
}

function parisYMD(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  const f = new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const [dd, mm, yy] = f.format(d).split("/");
  return `${yy}${mm}${dd}`;
}

function stripAccents(s = "") {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function nk(s = "") {
  return stripAccents(String(s).toLowerCase().trim());
}
function eventKey(ev) {
  return [nk(ev.competition), nk(ev.home), nk(ev.away), ev.start].join("|");
}

function dedupeAndSort(items) {
  const map = new Map();

  for (const item of items) {
    const k = eventKey(item);
    if (!map.has(k)) {
      map.set(k, { ...item, broadcasters: [] });
      continue;
    }

    const base = map.get(k);
    if (!base.url && item.url) base.url = item.url;
    if (!base.location && item.location) base.location = item.location;
    if (!base.description && item.description) base.description = item.description;
  }

  return Array.from(map.values()).sort((a, b) => {
    const ta = +new Date(a.start);
    const tb = +new Date(b.start);
    return ta === tb
      ? nk(a.competition).localeCompare(nk(b.competition))
      : ta - tb;
  });
}

function norm(ev, source) {
  const originalTitle = ev.title || "";

  // Extract the competition from the original title (part between brackets)
  const competitionMatch = originalTitle.match(/\[([^\]]+)\]$/);
  const extractedCompetition = competitionMatch ? competitionMatch[1] : "";

  // Clean the title by removing the text between brackets
  const cleanTitle = originalTitle.replace(/\s*\[.*\]$/, "").trim();

  const { home, away } = extractTeams(originalTitle);
  let title = cleanTitle;

  // Clean tv-sports.fr titles
  if (source.url.includes("tv-sports.fr")) {
    title = title
      .replace(/🏉\s*/, "")           // remove the rugby emoji
      .replace(/\s*\([^)]+\)$/, "")   // remove the broadcaster between parentheses
      .trim();
  }

  return {
    uid: ev.uid || "",
    title,
    start: toISO(ev.start),
    end: toISO(ev.end),
    sport: source?.sport || "football",
    competition: extractedCompetition || source?.name || "",
    broadcasters: [],
    home,
    away,
  };
}

// ✅ EXPORTED FUNCTION - for the in-memory pipeline
export async function fetchIcs(ymd) {
  if (!/^\d{8}$/.test(ymd || ""))
    throw new Error("fetchIcs(ymd): expected YYYYMMDD");

  console.log(`📅 ICS ${ymd} — starting`);

  const cfgPath = path.join(__dirname, "../public/config/icsSources.json");
  const userSettingsPath = path.join(__dirname, "../public/config/userSettings.json");

  const allSources = JSON.parse(await fs.readFile(cfgPath, "utf-8"));
  const userSettings = JSON.parse(await fs.readFile(userSettingsPath, "utf-8"));

  const sources = allSources.filter(
    (s) => userSettings.sources.enabled.includes(s.id) && s.url
  );
  console.log(`📡 ${sources.length} sources: ${sources.map((s) => s.name).join(", ")}`);

  const results = await Promise.allSettled(
    sources.map(async (s) => {
      try {
        const icsContent = await httpGet(s.url);
        return parseICS(icsContent).map((ev) => norm(ev, s));
      } catch (e) {
        console.error(`❌ Error with ${s.name}:`, e.message);
        return [];
      }
    })
  );

  const all = results.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const filtered = all.filter((ev) => parisYMD(ev.start) === ymd);

  console.log(`✅ ICS ${ymd} — ${filtered.length} events`);
  return dedupeAndSort(filtered);
}

// ✅ CLI PART - simple debug interface
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  (async () => {
    const ymd = process.argv[2];
    if (!/^\d{8}$/.test(ymd || "")) {
      console.error("Usage: node scripts/ics.js YYYYMMDD");
      process.exit(1);
    }

    console.log(`📊 Fetching ICS data for ${ymd}...`);
    const data = await fetchIcs(ymd);
    console.log(`✅ ICS completed (${data.length} events)`);

    // Detailed output for debugging
    if (data.length > 0) {
      console.log("\n📋 All ICS fixtures:");
      data.forEach((ev, i) => {
        console.log(` ${i + 1}. ${ev.title} (${ev.competition})`);
      });
    }
  })().catch((e) => {
    console.error("❌ Error:", e.message || String(e));
    process.exit(1);
  });
}
