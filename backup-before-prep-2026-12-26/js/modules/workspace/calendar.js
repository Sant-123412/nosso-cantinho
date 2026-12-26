import { button, el, formatDateTime, saoPauloDateTimeParts, saoPauloLocalToIso, setStatus } from "./common.js";

export function initCalendar(context) {
  const { client, coupleId, user } = context;
  const form = document.querySelector("#calendar-form");
  const grid = document.querySelector("#calendar-days");
  const label = document.querySelector("#calendar-month-label");
  const list = document.querySelector("#calendar-event-list");
  const status = document.querySelector("#calendar-status");
  const cancelEdit = document.querySelector("#calendar-edit-cancel");
  const submit = form?.querySelector('button[type="submit"]');
  const dateField = form?.elements.namedItem("event_date");
  let month;
  let editingId = null;
  let monthEvents = [];
  if (!form || !grid || !label || !list || !dateField) return { refresh: async () => {}, dispose: () => {} };

  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [year, monthNumber] = today.split("-").map(Number);
  month = new Date(Date.UTC(year, monthNumber - 1, 1));

  function monthDate(date) {
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  }

  function monthLabel(date) {
    return new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "long", year: "numeric" }).format(date);
  }

  async function refresh() {
    const start = `${monthDate(month)}-01`;
    const nextMonth = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
    const end = `${monthDate(nextMonth)}-01`;
    const from = saoPauloLocalToIso(start, "00:00");
    const to = saoPauloLocalToIso(end, "00:00");
    const { data, error } = await client.from("calendar_events").select("id, title, description, event_type, starts_at, ends_at, status, unavailable_reason, created_by").eq("couple_id", coupleId).gte("starts_at", from).lt("starts_at", to).order("starts_at");
    if (error) throw error;
    monthEvents = data;
    renderMonth();
    renderEvents();
  }

  function renderMonth() {
    label.textContent = monthLabel(month);
    grid.replaceChildren();
    const yearValue = month.getUTCFullYear();
    const monthValue = month.getUTCMonth();
    const dayCount = new Date(Date.UTC(yearValue, monthValue + 1, 0)).getUTCDate();
    const leading = (new Date(Date.UTC(yearValue, monthValue, 1)).getUTCDay() + 6) % 7;
    for (let blank = 0; blank < leading; blank += 1) grid.append(el("span", "calendar-blank"));
    for (let day = 1; day <= dayCount; day += 1) {
      const dateKey = `${yearValue}-${String(monthValue + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const dayEvents = monthEvents.filter((event) => saoPauloDateTimeParts(event.starts_at).date === dateKey && event.status !== "cancelled");
      const cell = el("button", `calendar-day${dateKey === today ? " is-today" : ""}${dayEvents.length ? " has-event" : ""}`, String(day));
      cell.type = "button";
      cell.setAttribute("aria-label", `${day} de ${monthLabel(month)}${dayEvents.length ? `, ${dayEvents.length} compromisso(s)` : ""}`);
      if (dayEvents.length) cell.append(el("i", "calendar-day-mark"));
      cell.addEventListener("click", () => {
        dateField.value = dateKey;
        dateField.focus();
        form.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      grid.append(cell);
    }
  }

  function renderEvents() {
    list.replaceChildren();
    if (!monthEvents.length) {
      list.append(el("p", "workspace-empty", "Este mês ainda não tem compromissos cadastrados."));
      return;
    }
    monthEvents.forEach((event) => {
      const card = el("article", `calendar-event${event.status === "cancelled" ? " is-cancelled" : ""}${event.status === "unavailable" ? " is-unavailable" : ""}`);
      const date = saoPauloDateTimeParts(event.starts_at);
      card.append(el("span", "calendar-event-date", `${formatDateTime(event.starts_at)} · ${event.event_type}`));
      card.append(el("h3", "", event.title));
      if (event.description) card.append(el("p", "", event.description));
      if (event.unavailable_reason) card.append(el("small", "", `motivo: ${event.unavailable_reason}`));
      if (event.ends_at) card.append(el("small", "", `até ${formatDateTime(event.ends_at)}`));
      const actions = el("div", "calendar-event-actions");
      actions.append(button("editar ou remarcar", `Editar ${event.title}`, "item-edit-button", () => startEditing(event)));
      if (event.status === "scheduled") actions.append(button("cancelar", `Cancelar ${event.title}`, "item-edit-button", async () => {
        const { error } = await client.from("calendar_events").update({ status: "cancelled" }).eq("id", event.id).eq("couple_id", coupleId);
        if (error) setStatus(status, error.message, "error");
        else await refresh();
      }));
      actions.append(button("×", `Apagar ${event.title}`, "remove-button", async () => {
        if (!window.confirm("Apagar este compromisso do calendário compartilhado?")) return;
        const { error } = await client.from("calendar_events").delete().eq("id", event.id).eq("couple_id", coupleId);
        if (error) setStatus(status, error.message, "error");
        else await refresh();
      }));
      card.append(actions);
      list.append(card);
    });
  }

  function startEditing(event) {
    editingId = event.id;
    const parts = saoPauloDateTimeParts(event.starts_at);
    const end = event.ends_at ? saoPauloDateTimeParts(event.ends_at) : { date: "", time: "" };
    form.elements.namedItem("title").value = event.title;
    form.elements.namedItem("event_type").value = event.event_type === "indisponibilidade" ? "indisponibilidade" : event.event_type;
    form.elements.namedItem("event_date").value = parts.date;
    form.elements.namedItem("event_time").value = parts.time;
    form.elements.namedItem("end_date").value = end.date;
    form.elements.namedItem("end_time").value = end.time;
    form.elements.namedItem("description").value = event.description || event.unavailable_reason || "";
    submit.textContent = "salvar remarcação";
    cancelEdit.hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function resetEditor() {
    editingId = null;
    form.reset();
    submit.textContent = "guardar no calendário ＋";
    cancelEdit.hidden = true;
  }

  cancelEdit.addEventListener("click", resetEditor);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const startDate = String(data.get("event_date") || "");
    const startTime = String(data.get("event_time") || "");
    const endDate = String(data.get("end_date") || "");
    const endTime = String(data.get("end_time") || "");
    if (Boolean(endDate) !== Boolean(endTime)) {
      setStatus(status, "Preencha a data e o horário final, ou deixe os dois vazios.", "error");
      return;
    }
    const startsAt = saoPauloLocalToIso(startDate, startTime);
    const endsAt = endDate ? saoPauloLocalToIso(endDate, endTime) : null;
    if (endsAt && new Date(endsAt) < new Date(startsAt)) {
      setStatus(status, "O término não pode ser anterior ao início.", "error");
      return;
    }
    const eventType = String(data.get("event_type"));
    const patch = {
      couple_id: coupleId,
      title: String(data.get("title") || "").trim(),
      description: String(data.get("description") || "").trim(),
      event_type: eventType,
      starts_at: startsAt,
      ends_at: endsAt,
      status: eventType === "indisponibilidade" ? "unavailable" : "scheduled",
      unavailable_reason: eventType === "indisponibilidade" ? String(data.get("description") || "").trim() : "",
    };
    setStatus(status, editingId ? "Atualizando compromisso…" : "Guardando no calendário…");
    const response = editingId
      ? await client.from("calendar_events").update(patch).eq("id", editingId).eq("couple_id", coupleId)
      : await client.from("calendar_events").insert({ ...patch, created_by: user.id });
    if (response.error) {
      setStatus(status, `Não consegui guardar: ${response.error.message}`, "error");
      return;
    }
    resetEditor();
    setStatus(status, "Compromisso compartilhado atualizado.", "success");
    await refresh();
  });

  document.querySelector("#calendar-prev").addEventListener("click", () => {
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() - 1, 1));
    refresh().catch((error) => setStatus(status, error.message, "error"));
  });
  document.querySelector("#calendar-next").addEventListener("click", () => {
    month = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 1));
    refresh().catch((error) => setStatus(status, error.message, "error"));
  });

  const channel = client.channel(`calendar:${coupleId}`).on("postgres_changes", { event: "*", schema: "public", table: "calendar_events", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(status, error.message, "error"))).subscribe();
  refresh().catch((error) => setStatus(status, `Não consegui carregar o calendário: ${error.message}`, "error"));
  return { refresh, dispose: () => client.removeChannel(channel) };
}
