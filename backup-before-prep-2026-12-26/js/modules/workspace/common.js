export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function button(text, label, className = "item-edit-button", onClick) {
  const node = el("button", className, text);
  node.type = "button";
  node.setAttribute("aria-label", label);
  node.addEventListener("click", onClick);
  return node;
}

export function setStatus(node, message, kind = "") {
  if (!node) return;
  node.textContent = message;
  node.dataset.kind = kind;
}

export function dateOnly(date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function saoPauloDateTimeParts(value) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(value)).map(({ type, value: partValue }) => [type, partValue]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export function saoPauloLocalToIso(date, time) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const targetWall = Date.UTC(year, month - 1, day, hour, minute, 0);
  let instant = targetWall;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const actual = saoPauloDateTimeParts(new Date(instant).toISOString());
    const [actualYear, actualMonth, actualDay] = actual.date.split("-").map(Number);
    const [actualHour, actualMinute] = actual.time.split(":").map(Number);
    const actualWall = Date.UTC(actualYear, actualMonth - 1, actualDay, actualHour, actualMinute, 0);
    instant = targetWall - (actualWall - instant);
  }
  return new Date(instant).toISOString();
}

export function formatDate(value, options = {}) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "long", year: "numeric", ...options }).format(new Date(value));
}

export function formatDateOnly(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" }).format(new Date(`${value}T12:00:00Z`));
}

export function formatDateTime(value) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export async function signedMediaUrl(client, storagePath, expiresIn = 3600) {
  const { data, error } = await client.storage.from("couple-private").createSignedUrl(storagePath, expiresIn);
  if (error) throw error;
  return data.signedUrl;
}

export function makeStoragePath(coupleId, area, parentId, file) {
  const safeName = file.name.normalize("NFKD").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-100) || "media";
  return `${coupleId}/${area}/${parentId}/${crypto.randomUUID()}-${safeName}`;
}
