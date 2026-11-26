import { CONFIG } from "./config.js";

const PREFIX = "weather:";

/** Safe localStorage wrapper (private mode / full quota never crash the app). */
export const storage = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage full or unavailable: ignore */
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(PREFIX + key);
    } catch {
      /* ignore */
    }
  },
};

const samePlace = (a, b) =>
  Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01;

export const getRecent = () => storage.get("recent", []);

/** Move a place to the front of the recent list (no duplicates). */
export function addRecent(place) {
  const list = getRecent().filter((p) => !samePlace(p, place));
  list.unshift(place);
  const trimmed = list.slice(0, CONFIG.MAX_RECENT);
  storage.set("recent", trimmed);
  return trimmed;
}

export function removeRecent(index) {
  const list = getRecent();
  list.splice(index, 1);
  storage.set("recent", list);
  return list;
}
