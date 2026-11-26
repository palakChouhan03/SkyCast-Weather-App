import { CONFIG } from "./config.js";
import { storage } from "./storage.js";

/**
 * Two-level cache: an in-memory Map for instant hits during the session,
 * backed by localStorage so data survives page reloads.
 * Entries expire after CONFIG.CACHE_TTL_MS.
 */
const memory = new Map();

const isFresh = (entry) => entry && Date.now() - entry.time < CONFIG.CACHE_TTL_MS;

export function getCached(key) {
  const mem = memory.get(key);
  if (isFresh(mem)) return mem.data;

  const stored = storage.get(`cache:${key}`);
  if (isFresh(stored)) {
    memory.set(key, stored);
    return stored.data;
  }

  memory.delete(key);
  storage.remove(`cache:${key}`);
  return null;
}

export function setCached(key, data) {
  const entry = { time: Date.now(), data };
  memory.set(key, entry);
  storage.set(`cache:${key}`, entry);
}
