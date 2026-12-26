const SKY_STOPS = [
  { at: 0, top: [7, 10, 20], horizon: [13, 23, 41], bottom: [8, 12, 22], glow: [38, 57, 94], page: [67, 93, 145], pageAlpha: 0.045, clouds: 0.12, stars: 0.96, moon: 1, birds: 0 },
  { at: 4.5, top: [13, 22, 40], horizon: [39, 54, 77], bottom: [18, 28, 47], glow: [125, 102, 124], page: [93, 112, 151], pageAlpha: 0.055, clouds: 0.19, stars: 0.78, moon: 1, birds: 0 },
  { at: 5.5, top: [64, 82, 111], horizon: [205, 145, 133], bottom: [53, 59, 87], glow: [242, 174, 133], page: [197, 132, 116], pageAlpha: 0.075, clouds: 0.34, stars: 0.45, moon: 0.82, birds: 0.18 },
  { at: 7, top: [105, 150, 194], horizon: [193, 185, 177], bottom: [43, 59, 91], glow: [226, 204, 173], page: [145, 172, 199], pageAlpha: 0.06, clouds: 0.31, stars: 0.08, moon: 0.62, birds: 0.72 },
  { at: 10.5, top: [80, 132, 181], horizon: [160, 186, 206], bottom: [34, 53, 83], glow: [221, 216, 204], page: [112, 151, 184], pageAlpha: 0.055, clouds: 0.32, stars: 0.015, moon: 0.35, birds: 0.28 },
  { at: 14.5, top: [70, 117, 160], horizon: [183, 171, 149], bottom: [30, 48, 76], glow: [226, 194, 150], page: [151, 137, 116], pageAlpha: 0.055, clouds: 0.32, stars: 0.015, moon: 0.28, birds: 0 },
  { at: 16.5, top: [153, 102, 101], horizon: [201, 139, 120], bottom: [48, 44, 70], glow: [225, 183, 135], page: [166, 100, 97], pageAlpha: 0.07, clouds: 0.3, stars: 0.18, moon: 0.42, birds: 0 },
  { at: 18, top: [94, 79, 111], horizon: [173, 120, 142], bottom: [27, 34, 59], glow: [221, 158, 139], page: [132, 91, 124], pageAlpha: 0.065, clouds: 0.24, stars: 0.48, moon: 0.76, birds: 0 },
  { at: 19.5, top: [34, 48, 76], horizon: [76, 69, 96], bottom: [12, 20, 38], glow: [160, 118, 137], page: [82, 97, 140], pageAlpha: 0.065, clouds: 0.22, stars: 0.78, moon: 0.96, birds: 0 },
  { at: 21.5, top: [14, 23, 42], horizon: [28, 42, 68], bottom: [7, 11, 22], glow: [62, 87, 133], page: [61, 84, 132], pageAlpha: 0.05, clouds: 0.16, stars: 0.96, moon: 1, birds: 0 },
  { at: 24, top: [7, 10, 20], horizon: [13, 23, 41], bottom: [8, 12, 22], glow: [38, 57, 94], page: [67, 93, 145], pageAlpha: 0.045, clouds: 0.12, stars: 0.96, moon: 1, birds: 0 },
];

const CELESTIAL_STOPS = [
  { at: 0, sunX: 10, sunY: 36, sun: 0, moonX: 81, moonY: 20, moon: 1 },
  { at: 4.5, sunX: 10, sunY: 36, sun: 0, moonX: 81, moonY: 20, moon: 0.98 },
  { at: 5.5, sunX: 12, sunY: 37, sun: 0.28, moonX: 82, moonY: 22, moon: 0.55 },
  { at: 7, sunX: 18, sunY: 31, sun: 0.7, moonX: 83, moonY: 23, moon: 0.04 },
  { at: 10.5, sunX: 37, sunY: 17, sun: 0.94, moonX: 83, moonY: 23, moon: 0 },
  { at: 14.5, sunX: 67, sunY: 15, sun: 0.97, moonX: 83, moonY: 23, moon: 0 },
  { at: 16.5, sunX: 84, sunY: 26, sun: 0.76, moonX: 82, moonY: 22, moon: 0.08 },
  { at: 18, sunX: 92, sunY: 37, sun: 0.34, moonX: 81, moonY: 20, moon: 0.42 },
  { at: 19.5, sunX: 95, sunY: 43, sun: 0, moonX: 80, moonY: 19, moon: 0.82 },
  { at: 21.5, sunX: 95, sunY: 43, sun: 0, moonX: 80, moonY: 19, moon: 1 },
  { at: 24, sunX: 10, sunY: 36, sun: 0, moonX: 81, moonY: 20, moon: 1 },
];

function blend(left, right, amount) {
  return left.map((value, index) => value + (right[index] - value) * amount);
}

function asRgb(values) {
  return `rgb(${values.map((value) => Math.round(value)).join(" ")})`;
}

function asRgba(values, alpha) {
  return `rgb(${values.map((value) => Math.round(value)).join(" ")} / ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function localPeriod(hour) {
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 16) return "afternoon";
  if (hour >= 16 && hour < 19) return "sunset";
  if (hour >= 19 && hour < 23) return "night";
  return "predawn";
}

function paletteAt(hour) {
  let nextIndex = SKY_STOPS.findIndex((stop) => stop.at >= hour);
  if (nextIndex <= 0) nextIndex = 1;
  const previous = SKY_STOPS[nextIndex - 1];
  const next = SKY_STOPS[nextIndex];
  const amount = (hour - previous.at) / (next.at - previous.at);
  const colors = ["top", "horizon", "bottom", "glow", "page"];
  const palette = {};
  colors.forEach((name) => { palette[name] = blend(previous[name], next[name], amount); });
  ["pageAlpha", "clouds", "stars", "moon", "birds"].forEach((name) => {
    palette[name] = previous[name] + (next[name] - previous[name]) * amount;
  });
  return palette;
}

function interpolateScalars(hour, stops) {
  let nextIndex = stops.findIndex((stop) => stop.at >= hour);
  if (nextIndex <= 0) nextIndex = 1;
  const previous = stops[nextIndex - 1];
  const next = stops[nextIndex];
  const amount = (hour - previous.at) / (next.at - previous.at);
  return Object.fromEntries(Object.keys(previous)
    .filter((key) => key !== "at")
    .map((key) => [key, previous[key] + (next[key] - previous[key]) * amount]));
}

export function initAmbientSky() {
  const root = document.body;
  if (!root) return;

  function update() {
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const palette = paletteAt(hour);
    const celestial = interpolateScalars(hour, CELESTIAL_STOPS);
    root.dataset.ambientTime = localPeriod(hour);
    root.style.setProperty("--ambient-sky-top", asRgb(palette.top));
    root.style.setProperty("--ambient-sky-horizon", asRgb(palette.horizon));
    root.style.setProperty("--ambient-sky-bottom", asRgb(palette.bottom));
    root.style.setProperty("--ambient-sky-glow", asRgb(palette.glow));
    root.style.setProperty("--ambient-page-glow", asRgba(palette.page, palette.pageAlpha));
    root.style.setProperty("--ambient-cloud-opacity", palette.clouds.toFixed(3));
    root.style.setProperty("--ambient-star-opacity", palette.stars.toFixed(3));
    root.style.setProperty("--ambient-moon-opacity", palette.moon.toFixed(3));
    root.style.setProperty("--ambient-bird-opacity", palette.birds.toFixed(3));
    root.style.setProperty("--ambient-moon-glow", asRgba(palette.glow, palette.moon * 0.36));
    root.style.setProperty("--ambient-moon-halo", asRgba(palette.glow, palette.moon * 0.2));
    root.style.setProperty("--ambient-sun-x", `${celestial.sunX.toFixed(2)}%`);
    root.style.setProperty("--ambient-sun-y", `${celestial.sunY.toFixed(2)}%`);
    root.style.setProperty("--ambient-sun-opacity", celestial.sun.toFixed(3));
    root.style.setProperty("--ambient-sun-halo", asRgba(palette.glow, celestial.sun * 0.13));
    root.style.setProperty("--ambient-sky-moon-x", `${celestial.moonX.toFixed(2)}%`);
    root.style.setProperty("--ambient-sky-moon-y", `${celestial.moonY.toFixed(2)}%`);
    root.style.setProperty("--ambient-sky-moon-opacity", celestial.moon.toFixed(3));
    root.style.setProperty("--ambient-sky-moon-halo", asRgba(palette.glow, celestial.moon * 0.11));
  }

  update();
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => root.classList.add("ambient-sky-ready"));
  });
  window.setInterval(update, 60_000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) update();
  });
}
