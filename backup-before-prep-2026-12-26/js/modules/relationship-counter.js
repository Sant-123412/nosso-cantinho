/* Configure apenas a data quando existir um horário confirmado. Sem horário, use YYYY-MM-DD. */
export const COUNTER_CONFIG = {
  timeZone: "America/Sao_Paulo",
  starts: {
    relationship: "2026-12-01",
    story: "2026-09-13",
  },
};

const DAY_MS = 86_400_000;
const formatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: COUNTER_CONFIG.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function zonedParts(date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, Number(value)]));
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour, minute: parts.minute, second: parts.second };
}

function wallClockValue(parts) {
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
}

function parseStart(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(value);
  if (!match) throw new Error(`Data inválida no contador: ${value}`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]), hour: Number(match[4] || 0), minute: Number(match[5] || 0), second: Number(match[6] || 0) };
}

function monthLength(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function addMonths(parts, count) {
  const absoluteMonth = parts.year * 12 + parts.month - 1 + count;
  const year = Math.floor(absoluteMonth / 12);
  const month = absoluteMonth % 12 + 1;
  return { ...parts, year, month, day: Math.min(parts.day, monthLength(year, month)) };
}

function calendarDuration(start, now) {
  const nowValue = wallClockValue(now);
  const startValue = wallClockValue(start);
  if (nowValue < startValue) return { years: 0, months: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };

  let years = now.year - start.year;
  while (years > 0 && wallClockValue(addMonths(start, years * 12)) > nowValue) years -= 1;
  let months = 0;
  while (months < 11 && wallClockValue(addMonths(start, years * 12 + months + 1)) <= nowValue) months += 1;

  const anchor = addMonths(start, years * 12 + months);
  let remaining = Math.floor((nowValue - wallClockValue(anchor)) / 1000);
  const days = Math.floor(remaining / 86_400);
  remaining %= 86_400;
  const hours = Math.floor(remaining / 3_600);
  remaining %= 3_600;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  return { years, months, days, hours, minutes, seconds };
}

function renderCounter(card, values) {
  Object.entries(values).forEach(([unit, value]) => {
    const output = card.querySelector(`[data-unit="${unit}"]`);
    if (!output) return;
    const nextValue = String(value).padStart(2, "0");
    if (output.textContent === nextValue) return;
    output.textContent = nextValue;
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches && typeof output.animate === "function") {
      output.animate([{ opacity: 0.72, transform: "translateY(3px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 260, easing: "ease-out" });
    }
  });
}

export function initRelationshipCounter() {
  const counters = [...document.querySelectorAll("[data-counter]")];
  if (!counters.length) return;
  const starts = Object.fromEntries(Object.entries(COUNTER_CONFIG.starts).map(([name, value]) => [name, parseStart(value)]));
  const dashboardSummary = document.querySelector("#dashboard-counter-summary");
  const update = () => {
    const now = zonedParts(new Date());
    counters.forEach((card) => {
      const start = starts[card.dataset.counter];
      if (start) renderCounter(card, calendarDuration(start, now));
    });
    if (dashboardSummary && starts.relationship) {
      const duration = calendarDuration(starts.relationship, now);
      const summary = `Juntos há ${duration.years} anos, ${duration.months} meses e ${duration.days} dias · ${String(duration.hours).padStart(2, "0")}:${String(duration.minutes).padStart(2, "0")}:${String(duration.seconds).padStart(2, "0")}`;
      if (dashboardSummary.textContent !== summary) dashboardSummary.textContent = summary;
    }
  };
  update();
  window.setInterval(update, 1000);
}
