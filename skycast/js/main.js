import { CONFIG, DEMO_MODE } from "./config.js";
import { searchCities, reverseGeocode, getWeatherBundle } from "./api.js";
import { storage, getRecent, addRecent, removeRecent } from "./storage.js";
import { SearchBox } from "./search.js";
import { iconFallback } from "./utils.js";
import * as ui from "./ui.js";

/* ---------- Application state (single source of truth) ---------- */
const state = {
  unit: storage.get("unit", "metric"),
  theme: storage.get("theme", matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
  place: null,
  data: null,
  lastFetched: 0,
  controller: null,
};

function render() {
  if (!state.data) return;
  ui.renderAll(state.data, state.place, state.unit);
  ui.updateUnitToggle(state.unit);
}

/**
 * Load weather for a place. A new request aborts the previous one,
 * so fast clicks never show out-of-order results.
 */
async function loadWeather(place, { silent = false } = {}) {
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;

  if (!silent) ui.setLoading(true);

  try {
    const data = await getWeatherBundle(place, controller.signal);
    state.data = data;
    state.place = {
      name: place.name || data.current.name,
      state: place.state,
      country: place.country || data.current.sys.country,
      lat: Number(place.lat),
      lon: Number(place.lon),
    };
    state.lastFetched = Date.now();
    storage.set("lastPlace", state.place);
    ui.renderRecent(addRecent(state.place));
    render();
  } catch (err) {
    if (err.name === "AbortError") return;
    if (state.data && !silent) ui.showToast(err.message);
    else if (!state.data) ui.showError(err.message, () => loadWeather(place));
  } finally {
    if (state.controller === controller) ui.setLoading(false);
  }
}

function locateUser() {
  if (!("geolocation" in navigator)) {
    ui.showToast("Geolocation isn't supported by your browser.");
    return;
  }
  ui.setLocating(true);
  navigator.geolocation.getCurrentPosition(
    async ({ coords: { latitude: lat, longitude: lon } }) => {
      let place = { lat, lon };
      try {
        place = (await reverseGeocode(lat, lon)) ?? place;
      } catch {
        /* name lookup failed: the weather API still returns a city name */
      }
      ui.setLocating(false);
      loadWeather(place);
    },
    (err) => {
      ui.setLocating(false);
      ui.showToast(err.code === err.PERMISSION_DENIED
        ? "Location permission denied. Search for a city instead."
        : "Couldn't get your location. Please try again.");
    },
    { timeout: 10000, maximumAge: 5 * 60 * 1000 },
  );
}

/* ---------- Event wiring ---------- */
function bindEvents() {
  new SearchBox({
    form: document.getElementById("searchForm"),
    input: document.getElementById("cityInput"),
    list: document.getElementById("suggestions"),
    fetchSuggestions: searchCities,
    onSelect: (place) => loadWeather(place),
    onError: (err) => ui.showToast(err.message),
    delay: CONFIG.SEARCH_DEBOUNCE_MS,
  });

  document.getElementById("locationBtn").addEventListener("click", locateUser);

  document.querySelectorAll("[data-unit]").forEach((btn) =>
    btn.addEventListener("click", () => {
      state.unit = btn.dataset.unit;
      storage.set("unit", state.unit);
      render(); // instant: no API call needed
    }));

  document.getElementById("themeToggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    storage.set("theme", state.theme);
    ui.applyTheme(state.theme);
  });

  // Event delegation for recent-search chips
  document.getElementById("recent").addEventListener("click", (e) => {
    const remove = e.target.closest("[data-remove]");
    if (remove) {
      ui.renderRecent(removeRecent(Number(remove.dataset.remove)));
      return;
    }
    const chip = e.target.closest("[data-index]");
    if (chip) loadWeather(getRecent()[Number(chip.dataset.index)]);
  });

  // Press "/" anywhere to jump to search
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement.tagName !== "INPUT") {
      e.preventDefault();
      document.getElementById("cityInput").focus();
    }
  });

  // If a weather icon fails to load, swap in an emoji version (capture phase catches img errors)
  document.addEventListener("error", (e) => {
    const el = e.target;
    const code = el?.dataset?.icon;
    if (!code || el.dataset.fallback) return;
    el.dataset.fallback = "1";
    if (el.tagName.toLowerCase() === "image") el.setAttribute("href", iconFallback(code));
    else el.src = iconFallback(code);
  }, true);

  window.addEventListener("online", () => {
    ui.setOffline(false);
    if (state.place) loadWeather(state.place, { silent: true });
  });
  window.addEventListener("offline", () => ui.setOffline(true));

  // Re-render every minute (clock & sun position); refetch when data is stale
  setInterval(() => {
    if (document.hidden || !state.place) return;
    if (Date.now() - state.lastFetched > CONFIG.AUTO_REFRESH_MS) loadWeather(state.place, { silent: true });
    else render();
  }, 60 * 1000);
}

function registerServiceWorker() {
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      /* offline support is optional */
    });
  }
}

/* ---------- Init ---------- */
function init() {
  ui.applyTheme(state.theme);
  ui.updateUnitToggle(state.unit);
  ui.setOffline(!navigator.onLine);
  ui.renderRecent(getRecent());
  document.getElementById("demoBanner").hidden = !DEMO_MODE;

  bindEvents();
  registerServiceWorker();
  loadWeather(storage.get("lastPlace") ?? CONFIG.DEFAULT_PLACE);
}

init();
