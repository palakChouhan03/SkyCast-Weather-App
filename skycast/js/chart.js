import { convertTemp, formatTemp, iconUrl, escapeHTML } from "./utils.js";

/* Layout constants for the hourly SVG chart */
const STEP = 76;        // horizontal distance between points
const PAD_X = 38;
const LINE_TOP = 58;
const LINE_BOTTOM = 112;
const HEIGHT = 214;

/** Smooth curve through points using cubic Bézier segments. */
function smoothPath(points) {
  return points.reduce((d, p, i, arr) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[i - 1];
    const midX = (prev.x + p.x) / 2;
    return `${d} C ${midX} ${prev.y}, ${midX} ${p.y}, ${p.x} ${p.y}`;
  }, "");
}

/**
 * Render a dependency-free SVG temperature chart.
 * @param {HTMLElement} container
 * @param {{label:string,temp:number,icon:string,desc:string,pop:number}[]} points
 * @param {"metric"|"imperial"} unit
 */
export function renderHourlyChart(container, points, unit) {
  if (!points.length) {
    container.innerHTML = "";
    return;
  }

  const width = PAD_X * 2 + STEP * (points.length - 1);
  const temps = points.map((p) => convertTemp(p.temp, unit));
  const min = Math.min(...temps);
  const range = Math.max(...temps) - min || 1;

  const coords = temps.map((t, i) => ({
    x: PAD_X + i * STEP,
    y: LINE_BOTTOM - ((t - min) / range) * (LINE_BOTTOM - LINE_TOP),
  }));

  const line = smoothPath(coords);
  const area = `${line} L ${coords.at(-1).x} ${LINE_BOTTOM + 14} L ${coords[0].x} ${LINE_BOTTOM + 14} Z`;

  const marks = points.map((p, i) => {
    const { x, y } = coords[i];
    return `
      <g class="chart-point">
        <text x="${x}" y="${y - 14}" class="chart-temp" text-anchor="middle">${formatTemp(p.temp, unit)}</text>
        <circle cx="${x}" cy="${y}" r="4.5" class="chart-dot" />
        <image href="${iconUrl(p.icon)}" data-icon="${p.icon}" x="${x - 21}" y="128" width="42" height="42">
          <title>${escapeHTML(p.desc)}</title>
        </image>
        ${p.pop >= 10 ? `<text x="${x}" y="184" class="chart-pop" text-anchor="middle">💧${p.pop}%</text>` : ""}
        <text x="${x}" y="${HEIGHT - 8}" class="chart-time" text-anchor="middle">${escapeHTML(p.label)}</text>
      </g>`;
  }).join("");

  container.innerHTML = `
    <svg class="chart" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}"
         role="img" aria-label="Temperature for the next 24 hours">
      <defs>
        <linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" style="stop-color: var(--accent); stop-opacity: 0.35" />
          <stop offset="100%" style="stop-color: var(--accent); stop-opacity: 0" />
        </linearGradient>
      </defs>
      <path d="${area}" fill="url(#chartFill)" />
      <path d="${line}" class="chart-line" fill="none" />
      ${marks}
    </svg>`;
}
