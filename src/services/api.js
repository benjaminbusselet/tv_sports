import { fetchUserSettings } from "./userConfig.js";

// Configuration automatique selon l'environnement
const BASE_URL =
  import.meta.env.MODE === "development"
    ? "" // In development, the public/ files are at the root
    : "/tv_sports"; // In production on GitHub Pages

export async function fetchEvents({ day, sport }) {
  const dataPath = `${BASE_URL}/data/progs_${day}.json`;

  try {
    const response = await fetch(dataPath);

    if (!response.ok)
      throw new Error(`Network response was not ok: ${response.status}`);

    const events = await response.json();

    // "all": return every event without filtering
    if (sport === "all") {
      return events;
    }

    // If sport is "teams", match against the favorite teams
    if (sport === "teams") {
      const userSettings = await fetchUserSettings();
      const favoriteTeams = userSettings.favorites?.teams || [];

      const teamEvents = events.filter((event) => {
        // Ignore events without a team identifier (F1, etc.)
        if (!event.homeId && !event.awayId) return false;

        // Matching on sport + identifier: the same team can have
        // different keys depending on the sport (e.g. "France" football vs "France Rugby")
        return favoriteTeams.some(
          (fav) =>
            fav.sport === event.sport &&
            (event.homeId === fav.name || event.awayId === fav.name)
        );
      });
      return teamEvents;
    }

    // Otherwise filter by sport normally
    return events.filter((event) => event.sport === sport);
  } catch (error) {
    console.error("Error fetching events:", error);
    return [];
  }
}

// Fetches the number of events of each day in parallel (for the DayStrip)
export async function fetchDayCounts(days) {
  const counts = {};
  await Promise.allSettled(
    days.map(async (d) => {
      try {
        const res = await fetch(`${BASE_URL}/data/progs_${d}.json`);
        counts[d] = res.ok ? (await res.json()).length : 0;
      } catch {
        counts[d] = 0;
      }
    })
  );
  return counts;
}
