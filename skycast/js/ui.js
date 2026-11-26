import { renderHourlyChart } from "./chart.js";
import {
  escapeHTML, iconUrl, formatTemp, formatWind, formatDistance, windDirection, dewPoint,
  formatCityTime, cityDayKey, cityHour, nowUnix, formatDuration, clamp,
} from "./utils.js";

const $ = (selector) => document.querySelector(selector);

const AQI_LEVELS = {
  1: { label: "Good", color: "#22c55e", advice: "Air quality is great. Perfect for outdoor activities." },
  2: { label: "Fair", color: "#84cc16", advice: "Air quality is acceptable for most people." },
  3: { label: "Moderate", color: "#eab308", advice: "Sensitive groups should limit long outdoor exertion." },
  4: { label: "Poor", color: "#f97316", advice: "Consider reducing time spent outdoors." },
  5: { label: "Very Poor", color: "#ef4444", advice: "Avoid outdoor activities if possible." },
};

const BACKGROUNDS = ["clear", "clouds", "rain", "thunderstorm", "snow"];

/* ---------- App states ---------- */

export function setLoading(isLoading) {
  const app = $("#app");
  app.classList.toggle("is-loading", isLoading);
  app.setAttribute("aria-busy", String(isLoading));
}

export function showError(message, onRetry) {
  $("#app").hidden = true;
  $("#errorState").hidden = false;
  $("#errorMessage").textContent = message;
  $("#retryBtn").onclick = onRetry;
}

function hideError() {
  $("#errorState").hidden = true;
  $("#app").hidden = false;
}

let toastTimer;
export function showToast(message, type = "error") {
  const toast = $("#toast");
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 4000);
}

export function setLocating(isLocating) {
  const btn = $("#locationBtn");
  btn.classList.toggle("is-spinning", isLocating);
  btn.disabled = isLocating;
}

export function updateUnitToggle(unit) {
  document.querySelectorAll("[data-unit]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.unit === unit));
  });
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const btn = $("#themeToggle");
  btn.textContent = theme === "dark" ? "☀️" : "🌙";
  btn.setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} mode`);
}

export function setOffline(isOffline) {
  $("#offlineBanner").hidden = !isOffline;
}

/* ---------- Rendering ---------- */

export function renderAll({ current, forecast, air }, place, unit) {
  hideError();
  setBackground(current);
  renderCurrent(current, forecast, place, unit);
  renderHourly(forecast, unit);
  renderDaily(current, forecast, unit);
  renderHighlights(current, unit);
  renderAir(air);
  renderSun(current);
}

function setBackground(current) {
  const main = current.weather[0].main.toLowerCase();
  const kind = main === "drizzle" ? "rain" : BACKGROUNDS.includes(main) ? main : "mist";
  document.body.dataset.weather = kind;
  document.body.dataset.time = current.weather[0].icon.endsWith("n") ? "night" : "day";
}

function renderCurrent(current, forecast, place, unit) {
  const tz = current.timezone;
  const weather = current.weather[0];

  // Today's high/low from the forecast slots of the current local day
  const today = cityDayKey(current.dt, tz);
  const todayTemps = forecast.list
    .filter((item) => cityDayKey(item.dt, tz) === today)
    .map((item) => item.main.temp)
    .concat(current.main.temp);

  $("#locationName").textContent = place.name || current.name;
  $("#locationMeta").textContent = [place.state, place.country || current.sys.country].filter(Boolean).join(", ");
  $("#localTime").textContent = formatCityTime(nowUnix(), tz, {
    weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit",
  });
  $("#currentTemp").textContent = formatTemp(current.main.temp, unit);
  delete $("#currentIcon").dataset.fallback;
  $("#currentIcon").dataset.icon = weather.icon;
  $("#currentIcon").src = iconUrl(weather.icon, "4x");
  $("#currentIcon").alt = weather.description;
  $("#currentDesc").textContent = weather.description;
  $("#currentFeels").textContent = `Feels like ${formatTemp(current.main.feels_like, unit)}`;
  $("#currentRange").innerHTML =
    `<span>H: ${formatTemp(Math.max(...todayTemps), unit)}</span><span>L: ${formatTemp(Math.min(...todayTemps), unit)}</span>`;
  $("#updatedAt").textContent = `Updated ${formatCityTime(current.dt, tz, { hour: "numeric", minute: "2-digit" })} (local time)`;
}

function renderHourly(forecast, unit) {
  const tz = forecast.city.timezone;
  const points = forecast.list.slice(0, 9).map((item, i) => ({
    label: i === 0 ? "Next" : formatCityTime(item.dt, tz, { hour: "numeric" }),
    temp: item.main.temp,
    icon: item.weather[0].icon,
    desc: item.weather[0].description,
    pop: Math.round((item.pop ?? 0) * 100),
  }));
  renderHourlyChart($("#hourlyChart"), points, unit);
}

/** Group 3-hour slots into days and summarise each day. */
function groupDaily(current, forecast) {
  const tz = forecast.city.timezone;
  const groups = new Map();

  forecast.list.forEach((item) => {
    const key = cityDayKey(item.dt, tz);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  });

  const todayKey = cityDayKey(current.dt, tz);
  if (!groups.has(todayKey)) groups.set(todayKey, []);

  return [...groups.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(0, 5)
    .map(([key, items]) => {
      const temps = items.map((i) => i.main.temp);
      if (key === todayKey) temps.push(current.main.temp);

      // The slot nearest midday best represents the day's weather
      const representative = items.length
        ? items.reduce((best, i) =>
            Math.abs(cityHour(i.dt, tz) - 13) < Math.abs(cityHour(best.dt, tz) - 13) ? i : best)
        : { weather: current.weather, dt: current.dt };

      return {
        label: key === todayKey ? "Today" : formatCityTime(representative.dt, tz, { weekday: "short" }),
        min: Math.min(...temps),
        max: Math.max(...temps),
        icon: representative.weather[0].icon.replace("n", "d"),
        desc: representative.weather[0].description,
        pop: Math.round(Math.max(0, ...items.map((i) => i.pop ?? 0)) * 100),
      };
    });
}

function renderDaily(current, forecast, unit) {
  const days = groupDaily(current, forecast);
  const weekMin = Math.min(...days.map((d) => d.min));
  const weekRange = Math.max(...days.map((d) => d.max)) - weekMin || 1;

  $("#dailyList").innerHTML = days.map((d) => {
    const left = ((d.min - weekMin) / weekRange) * 100;
    const width = Math.max(((d.max - d.min) / weekRange) * 100, 6);
    return `
      <li class="day">
        <span class="day__name">${d.label}</span>
        <img class="day__icon" src="${iconUrl(d.icon)}" data-icon="${d.icon}"alt="${escapeHTML(d.desc)}" title="${escapeHTML(d.desc)}" />
        <span class="day__pop">${d.pop >= 20 ? `💧${d.pop}%` : ""}</span>
        <span class="day__min">${formatTemp(d.min, unit)}</span>
        <span class="range-bar"><span class="range-bar__fill" style="left:${left}%;width:${width}%"></span></span>
        <span class="day__max">${formatTemp(d.max, unit)}</span>
      </li>`;
  }).join("");
}

function tile({ icon, title, value, unit = "", note = "", extra = "" }) {
  return `
    <article class="tile">
      <h3 class="tile__title"><span aria-hidden="true">${icon}</span> ${title}</h3>
      <p class="tile__value">${value}<small>${unit}</small></p>
      ${extra}
      <p class="tile__note">${note}</p>
    </article>`;
}

function renderHighlights(current, unit) {
  const { temp, feels_like: feels, humidity, pressure } = current.main;
  const wind = formatWind(current.wind.speed, unit);
  const gust = current.wind.gust ? formatWind(current.wind.gust, unit) : null;
  const visibility = formatDistance(current.visibility ?? 10000, unit);
  const visKm = (current.visibility ?? 10000) / 1000;
  const clouds = current.clouds?.all ?? 0;

  const feelsNote = feels > temp + 1 ? "Humidity is making it feel warmer."
    : feels < temp - 1 ? "Wind is making it feel cooler."
    : "Similar to the actual temperature.";

  const pressureNote = pressure < 1009 ? "Low pressure. Unsettled weather possible."
    : pressure > 1022 ? "High pressure. Usually calm, settled weather."
    : "Normal atmospheric pressure.";

  const visNote = visKm >= 10 ? "Perfectly clear view." : visKm >= 5 ? "Good visibility."
    : visKm >= 2 ? "Moderate. Some haze present." : "Poor visibility. Take care when travelling.";

  const cloudNote = clouds < 20 ? "Mostly clear skies." : clouds < 60 ? "Partly cloudy." : "Mostly overcast.";

  // Meteorological wind degree = direction wind comes FROM; arrow shows where it blows TO
  const arrow = `<span class="wind-arrow" style="transform:rotate(${current.wind.deg + 180}deg)" aria-hidden="true">➤</span>`;

  $("#highlights").innerHTML = [
    tile({ icon: "🌡️", title: "Feels like", value: formatTemp(feels, unit), note: feelsNote }),
    tile({
      icon: "💧", title: "Humidity", value: humidity, unit: "%",
      extra: `<span class="meter"><span style="width:${humidity}%"></span></span>`,
      note: `Dew point is ${formatTemp(dewPoint(temp, humidity), unit)}.`,
    }),
    tile({
      icon: "🌬️", title: "Wind", value: wind.value, unit: ` ${wind.unit}`,
      note: `${arrow} From ${windDirection(current.wind.deg)}${gust ? ` · Gusts ${gust.value} ${gust.unit}` : ""}`,
    }),
    tile({ icon: "🧭", title: "Pressure", value: pressure, unit: " hPa", note: pressureNote }),
    tile({ icon: "👁️", title: "Visibility", value: visibility.value, unit: ` ${visibility.unit}`, note: visNote }),
    tile({
      icon: "☁️", title: "Cloud cover", value: clouds, unit: "%",
      extra: `<span class="meter"><span style="width:${clouds}%"></span></span>`,
      note: cloudNote,
    }),
  ].join("");
}

function renderAir(air) {
  const el = $("#airQuality");
  if (!air?.list?.length) {
    el.innerHTML = `<p class="muted">Air quality data is unavailable for this location.</p>`;
    return;
  }

  const { main: { aqi }, components: c } = air.list[0];
  const level = AQI_LEVELS[aqi];
  const pollutants = [
    ["PM2.5", c.pm2_5], ["PM10", c.pm10], ["O₃", c.o3], ["NO₂", c.no2],
  ];

  el.innerHTML = `
    <div class="aqi__head">
      <span class="aqi__badge" style="--level:${level.color}">${aqi}</span>
      <div>
        <p class="aqi__label" style="color:${level.color}">${level.label}</p>
        <p class="muted aqi__advice">${level.advice}</p>
      </div>
    </div>
    <div class="aqi__scale" aria-hidden="true">
      <span class="aqi__marker" style="left:${((aqi - 1) / 4) * 100}%"></span>
    </div>
    <dl class="aqi__grid">
      ${pollutants.map(([name, value]) => `
        <div><dt>${name}</dt><dd>${value?.toFixed(1) ?? "–"}<small> µg/m³</small></dd></div>`).join("")}
    </dl>`;
}

function renderSun(current) {
  const { sunrise, sunset } = current.sys;
  const tz = current.timezone;
  const now = nowUnix();
  const progress = clamp((now - sunrise) / (sunset - sunrise), 0, 1);
  const isDaytime = now >= sunrise && now <= sunset;

  // Point on a semicircle (centre 100,100, radius 86)
  const angle = Math.PI * (1 - progress);
  const x = 100 + 86 * Math.cos(angle);
  const y = 100 - 86 * Math.sin(angle);
  const arcLength = Math.PI * 86;

  const time = (t) => formatCityTime(t, tz, { hour: "numeric", minute: "2-digit" });
  const status = isDaytime
    ? `${formatDuration(sunset - now)} of daylight left`
    : now < sunrise ? `Sunrise in ${formatDuration(sunrise - now)}` : "The sun has set";

  $("#sunPath").innerHTML = `
    <svg viewBox="0 0 200 112" class="sun-arc" role="img" aria-label="Sun position: ${status}">
      <path d="M 14 100 A 86 86 0 0 1 186 100" class="sun-arc__track" />
      <path d="M 14 100 A 86 86 0 0 1 186 100" class="sun-arc__progress"
            style="stroke-dasharray:${progress * arcLength} ${arcLength}" />
      <line x1="4" y1="100" x2="196" y2="100" class="sun-arc__horizon" />
      <circle cx="${x}" cy="${y}" r="9" class="sun-arc__sun ${isDaytime ? "" : "is-down"}" />
    </svg>
    <div class="sun__times">
      <div><span class="muted">Sunrise</span><strong>${time(sunrise)}</strong></div>
      <div><span class="muted">Sunset</span><strong>${time(sunset)}</strong></div>
    </div>
    <p class="sun__status">${status} · Day length ${formatDuration(sunset - sunrise)}</p>`;
}

export function renderRecent(list) {
  $("#recent").innerHTML = list.map((p, i) => `
    <span class="chip">
      <button type="button" class="chip__btn" data-index="${i}">${escapeHTML(p.name)}${p.country ? `, ${escapeHTML(p.country)}` : ""}</button>
      <button type="button" class="chip__remove" data-remove="${i}" aria-label="Remove ${escapeHTML(p.name)}">×</button>
    </span>`).join("");
}
