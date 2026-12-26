import { makeId, storage } from "./storage.js";

const KEYS = {
  memories: "nosso-cantinho:memories:v1",
  albums: "nosso-cantinho:albums:v1",
  events: "nosso-cantinho:calendar:v1",
  messages: "nosso-cantinho:messages:v1",
  cover: "nosso-cantinho:cover:v1",
};

const firstMemories = [
  {
    id: "primeiro-beijo-2026-09-13",
    title: "Nosso primeiro beijo",
    happened_at: "2026-09-13",
    category: "Primeiro beijo",
    description: "Esse foi o começo de algo muito especial. Foi quando comecei a me apaixonar cada vez mais por ela e percebi que estava nascendo algo verdadeiro entre nós. Essa data representa o começo dos nossos sentimentos e de tudo que começamos a construir juntos.",
  },
  {
    id: "namoro-oficial-2026-12-01",
    title: "Nosso namoro oficial",
    happened_at: "2026-12-01",
    category: "Namoro",
    description: "O dia em que assumimos nosso relacionamento e começamos oficialmente nossa história como namorados.",
  },
];

function readList(key) {
  const value = storage.read(key);
  return Array.isArray(value) ? value : [];
}

function text(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}

function action(label, content, onClick, className = "item-edit-button") {
  const node = document.createElement("button");
  node.type = "button";
  node.className = className;
  node.textContent = content;
  node.setAttribute("aria-label", label);
  node.addEventListener("click", onClick);
  return node;
}

function formatDate(value, options = {}) {
  if (!value) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", ...options }).format(new Date(`${value}T12:00:00`));
}

export function initLocalSpace() {
  let memories = readList(KEYS.memories);
  if (!memories.length) {
    memories = firstMemories.map((memory) => ({ ...memory }));
    storage.write(KEYS.memories, memories);
  }
  let albums = readList(KEYS.albums);
  let events = readList(KEYS.events);
  let messages = readList(KEYS.messages);
  const volatileMedia = new Map();
  const volatileUrls = new Set();

  const memoryList = document.querySelector("#memory-list");
  const memoryForm = document.querySelector("#memory-form");
  const memoryStatus = document.querySelector("#memory-status");
  const albumForm = document.querySelector("#album-form");
  const albumTitle = document.querySelector("#album-title");
  const albumSelect = document.querySelector("#gallery-album");
  const albumStatus = document.querySelector("#album-status");
  const dashboardMessage = document.querySelector("#dashboard-message");
  const messageForm = document.querySelector("#message-form");
  const dashboardCoverInput = document.querySelector("#dashboard-cover-input");
  const dashboardCoverImage = document.querySelector("#dashboard-cover-image");
  const dashboardCoverPlaceholder = document.querySelector("#dashboard-cover-placeholder");
  const dashboardCoverHint = document.querySelector(".dashboard-cover-hint");
  const dashboardCoverStatus = document.querySelector("#dashboard-cover-status");
  let selectedMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  let editingEventId = null;

  function setStatus(node, message, kind = "") {
    if (!node) return;
    node.textContent = message;
    node.dataset.kind = kind;
  }

  function saveMemories() { storage.write(KEYS.memories, memories); }
  function saveEvents() { storage.write(KEYS.events, events); }

  function renderMemories() {
    if (!memoryList) return;
    for (const url of volatileUrls) URL.revokeObjectURL(url);
    volatileUrls.clear();
    memoryList.replaceChildren();
    memories.sort((a, b) => a.happened_at.localeCompare(b.happened_at));
    memories.forEach((memory) => {
      const card = document.createElement("article");
      card.className = "memory-card memory-featured";
      card.append(text("div", "memory-date", formatDate(memory.happened_at)));
      card.append(text("span", "memory-category", memory.category || "Momento"));
      card.append(text("h3", "", memory.title));
      if (memory.description) card.append(text("p", "", memory.description));
      const actions = document.createElement("div");
      actions.className = "memory-actions";
      actions.append(action(`Editar lembrança ${memory.title}`, "editar", () => editMemory(card, memory)));
      actions.append(action(`Apagar lembrança ${memory.title}`, "×", () => {
        if (!window.confirm("Apagar esta lembrança deste aparelho?")) return;
        memories = memories.filter((item) => item.id !== memory.id);
        volatileMedia.delete(memory.id);
        saveMemories();
        renderMemories();
        refreshDashboard();
      }, "remove-button"));
      card.append(actions);

      const uploadLabel = text("label", "memory-upload", "+ adicionar foto ou vídeo");
      const upload = document.createElement("input");
      upload.type = "file";
      upload.accept = "image/*,video/*";
      upload.multiple = true;
      upload.setAttribute("aria-label", `Adicionar mídia temporária a ${memory.title}`);
      upload.addEventListener("change", () => {
        const files = [...(upload.files || [])].filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/"));
        if (files.some((file) => file.size > 100 * 1024 * 1024)) {
          setStatus(memoryStatus, "Cada arquivo precisa ter até 100 MB.", "error");
          return;
        }
        volatileMedia.set(memory.id, files);
        setStatus(memoryStatus, "Mídia exibida como prévia temporária neste aparelho.");
        renderMemories();
      });
      uploadLabel.append(upload);
      card.append(uploadLabel);
      const media = volatileMedia.get(memory.id) || [];
      if (media.length) {
        const mediaList = document.createElement("div");
        mediaList.className = "memory-media-list";
        media.forEach((file) => {
          const url = URL.createObjectURL(file);
          volatileUrls.add(url);
          const figure = document.createElement("figure");
          figure.className = "memory-media-card";
          const element = file.type.startsWith("video/") ? document.createElement("video") : document.createElement("img");
          element.src = url;
          if (element instanceof HTMLVideoElement) { element.controls = true; element.playsInline = true; }
          else { element.alt = file.name || "Foto de uma lembrança"; element.loading = "lazy"; }
          figure.append(element);
          mediaList.append(figure);
        });
        card.append(mediaList);
      }
      memoryList.append(card);
    });
  }

  function editMemory(card, memory) {
    const editor = document.createElement("form");
    editor.className = "memory-inline-editor";
    const title = document.createElement("input");
    title.name = "title"; title.value = memory.title; title.required = true; title.maxLength = 120;
    const date = document.createElement("input");
    date.name = "happened_at"; date.type = "date"; date.value = memory.happened_at; date.required = true;
    const category = document.createElement("input");
    category.name = "category"; category.value = memory.category || "momento"; category.maxLength = 60;
    const description = document.createElement("textarea");
    description.name = "description"; description.value = memory.description || ""; description.rows = 3;
    const save = text("button", "pill-button mini-button", "salvar"); save.type = "submit";
    const cancel = text("button", "letter-clear", "cancelar"); cancel.type = "button"; cancel.addEventListener("click", renderMemories);
    editor.append(title, date, category, description, save, cancel);
    editor.addEventListener("submit", (event) => {
      event.preventDefault();
      memory.title = title.value.trim(); memory.happened_at = date.value;
      memory.category = category.value.trim() || "momento"; memory.description = description.value.trim();
      saveMemories(); renderMemories(); refreshDashboard();
    });
    card.replaceChildren(editor);
  }

  memoryForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(memoryForm);
    const title = String(data.get("title") || "").trim();
    if (!title) return;
    const files = (data.getAll("media") || []).filter((file) => file instanceof File && file.size);
    const memory = {
      id: makeId(), title, happened_at: String(data.get("happened_at") || ""),
      category: String(data.get("category") || "momento").trim(),
      description: String(data.get("description") || "").trim(),
    };
    memories.push(memory); saveMemories();
    if (files.length) volatileMedia.set(memory.id, files);
    memoryForm.reset();
    setStatus(memoryStatus, files.length ? "Lembrança salva neste aparelho; as mídias são prévias temporárias." : "Lembrança salva neste aparelho.", "success");
    renderMemories(); refreshDashboard();
  });

  function renderAlbums() {
    if (!albumSelect) return;
    const selected = albumSelect.value;
    albumSelect.replaceChildren(new Option("Todas as lembranças", ""));
    albums.forEach((album) => albumSelect.add(new Option(album.title, album.id)));
    if (albums.some((album) => album.id === selected)) albumSelect.value = selected;
  }
  albumForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const title = albumTitle.value.trim();
    if (!title) return;
    albums.unshift({ id: makeId(), title, created_at: new Date().toISOString() });
    storage.write(KEYS.albums, albums);
    albumForm.reset(); renderAlbums();
    setStatus(albumStatus, "Álbum salvo neste aparelho.", "success");
  });
  albumSelect?.addEventListener("change", () => {
    document.querySelectorAll("#gallery-grid .gallery-item").forEach((item) => {
      item.hidden = Boolean(albumSelect.value && item.dataset.albumId !== albumSelect.value);
    });
  });

  function renderCalendar() {
    const grid = document.querySelector("#calendar-days");
    const label = document.querySelector("#calendar-month-label");
    const list = document.querySelector("#calendar-event-list");
    if (!grid || !label || !list) return;
    label.textContent = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(selectedMonth);
    grid.replaceChildren();
    const year = selectedMonth.getFullYear();
    const month = selectedMonth.getMonth();
    const startOffset = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = new Date(year, month + 1, 0).getDate();
    for (let i = 0; i < startOffset; i += 1) grid.append(text("span", "calendar-blank", ""));
    for (let day = 1; day <= days; day += 1) {
      const date = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const hasEvent = events.some((item) => item.event_date === date && item.status !== "cancelled");
      const cell = text("button", `calendar-day${hasEvent ? " has-event" : ""}`, String(day));
      cell.type = "button";
      cell.addEventListener("click", () => {
        const form = document.querySelector("#calendar-form");
        form?.elements.namedItem("event_date") && (form.elements.namedItem("event_date").value = date);
        form?.scrollIntoView({ behavior: "smooth", block: "center" });
      });
      grid.append(cell);
    }
    list.replaceChildren();
    const monthKey = `${year}-${String(month + 1).padStart(2, "0")}`;
    const monthEvents = events.filter((item) => item.event_date?.startsWith(monthKey)).sort((a, b) => `${a.event_date}T${a.event_time}`.localeCompare(`${b.event_date}T${b.event_time}`));
    if (!monthEvents.length) list.append(text("p", "workspace-empty", "Este mês ainda não tem compromissos cadastrados."));
    monthEvents.forEach((item) => {
      const card = document.createElement("article");
      card.className = `calendar-event${item.status === "cancelled" ? " is-cancelled" : ""}${item.status === "unavailable" ? " is-unavailable" : ""}`;
      card.append(text("span", "calendar-event-date", `${formatDate(item.event_date)} · ${item.event_time || "sem horário"} · ${item.event_type}`));
      card.append(text("h3", "", item.title));
      if (item.description) card.append(text("p", "", item.description));
      const actions = document.createElement("div"); actions.className = "calendar-event-actions";
      actions.append(action(`Editar ${item.title}`, "editar ou remarcar", () => editEvent(item)));
      if (item.status === "scheduled") actions.append(action(`Cancelar ${item.title}`, "cancelar", () => { item.status = "cancelled"; saveEvents(); renderCalendar(); refreshDashboard(); }));
      actions.append(action(`Apagar ${item.title}`, "×", () => {
        if (!window.confirm("Apagar este compromisso salvo neste aparelho?")) return;
        events = events.filter((event) => event.id !== item.id); saveEvents(); renderCalendar(); refreshDashboard();
      }, "remove-button"));
      card.append(actions); list.append(card);
    });
  }

  function editEvent(item) {
    const form = document.querySelector("#calendar-form");
    if (!form) return;
    editingEventId = item.id;
    form.elements.namedItem("title").value = item.title;
    form.elements.namedItem("event_type").value = item.event_type;
    form.elements.namedItem("event_date").value = item.event_date;
    form.elements.namedItem("event_time").value = item.event_time || "";
    form.elements.namedItem("end_date").value = item.end_date || "";
    form.elements.namedItem("end_time").value = item.end_time || "";
    form.elements.namedItem("description").value = item.description || "";
    form.querySelector('button[type="submit"]').textContent = "salvar remarcação";
    document.querySelector("#calendar-edit-cancel").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const calendarForm = document.querySelector("#calendar-form");
  const calendarStatus = document.querySelector("#calendar-status");
  const calendarCancel = document.querySelector("#calendar-edit-cancel");
  calendarCancel?.addEventListener("click", () => {
    editingEventId = null; calendarForm?.reset();
    if (calendarForm) calendarForm.querySelector('button[type="submit"]').textContent = "guardar no calendário ＋";
    calendarCancel.hidden = true;
  });
  calendarForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(calendarForm);
    const eventDate = String(data.get("event_date") || "");
    const eventTime = String(data.get("event_time") || "");
    const endDate = String(data.get("end_date") || "");
    const endTime = String(data.get("end_time") || "");
    if (Boolean(endDate) !== Boolean(endTime)) { setStatus(calendarStatus, "Preencha data e horário final, ou deixe ambos vazios.", "error"); return; }
    const eventType = String(data.get("event_type") || "encontro");
    const record = {
      id: editingEventId || makeId(), title: String(data.get("title") || "").trim(), event_type: eventType,
      event_date: eventDate, event_time: eventTime, end_date: endDate, end_time: endTime,
      description: String(data.get("description") || "").trim(),
      status: eventType === "indisponibilidade" ? "unavailable" : "scheduled",
    };
    if (editingEventId) events = events.map((item) => item.id === editingEventId ? { ...item, ...record } : item);
    else events.push(record);
    saveEvents();
    selectedMonth = new Date(`${eventDate}T12:00:00`);
    editingEventId = null; calendarForm.reset();
    calendarForm.querySelector('button[type="submit"]').textContent = "guardar no calendário ＋";
    if (calendarCancel) calendarCancel.hidden = true;
    setStatus(calendarStatus, "Compromisso salvo neste aparelho.", "success");
    renderCalendar(); refreshDashboard();
  });
  document.querySelector("#calendar-prev")?.addEventListener("click", () => { selectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() - 1, 1); renderCalendar(); });
  document.querySelector("#calendar-next")?.addEventListener("click", () => { selectedMonth = new Date(selectedMonth.getFullYear(), selectedMonth.getMonth() + 1, 1); renderCalendar(); });

  function refreshDashboard() {
    const today = new Date();
    const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const upcoming = events.filter((item) => item.status === "scheduled" && `${item.event_date}T${item.event_time || "00:00"}` >= `${todayKey}T00:00`).sort((a, b) => `${a.event_date}T${a.event_time}`.localeCompare(`${b.event_date}T${b.event_time}`))[0];
    const nextTitle = document.querySelector("#dashboard-next-title");
    const nextMeta = document.querySelector("#dashboard-next-meta");
    if (nextTitle) nextTitle.textContent = upcoming?.title || "Ainda não há um próximo compromisso";
    if (nextMeta) nextMeta.textContent = upcoming ? `${formatDate(upcoming.event_date)} · ${upcoming.event_time || "sem horário"}` : "Quando combinarem algo, ele aparece aqui.";
    const recent = [...memories].sort((a, b) => b.happened_at.localeCompare(a.happened_at))[0];
    const recentTitle = document.querySelector("#dashboard-memory-title");
    const recentMeta = document.querySelector("#dashboard-memory-meta");
    if (recentTitle) recentTitle.textContent = recent?.title || "A primeira lembrança ainda está por chegar";
    if (recentMeta) recentMeta.textContent = recent ? `Guardada em ${formatDate(recent.happened_at)}` : "As lembranças que vocês criarem aparecem aqui.";
    const messageDate = document.querySelector("#message-date")?.value || "";
    const currentMessage = messages.find((message) => !message.show_on || message.show_on === todayKey) || (messageDate ? messages.find((message) => message.show_on === messageDate) : null);
    if (dashboardMessage) dashboardMessage.textContent = currentMessage?.body || "Ainda não há uma mensagem guardada para hoje.";
  }

  messageForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(messageForm);
    const body = String(data.get("body") || "").trim();
    if (!body) return;
    messages.unshift({ id: makeId(), body, show_on: String(data.get("show_on") || ""), created_at: new Date().toISOString() });
    storage.write(KEYS.messages, messages); messageForm.reset(); refreshDashboard();
  });

  const coverData = storage.read(KEYS.cover, "");
  if (typeof coverData === "string" && coverData.startsWith("data:image/")) {
    dashboardCoverImage.src = coverData; dashboardCoverImage.hidden = false;
    if (dashboardCoverPlaceholder) dashboardCoverPlaceholder.hidden = true;
    if (dashboardCoverHint) dashboardCoverHint.textContent = "trocar foto deste aparelho";
  }
  dashboardCoverInput?.addEventListener("change", () => {
    const file = dashboardCoverInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 1_500_000) {
      setStatus(dashboardCoverStatus, "Escolha uma imagem de até 1,5 MB para salvar neste aparelho.", "error");
      dashboardCoverInput.value = ""; return;
    }
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      const result = String(reader.result || "");
      if (!storage.write(KEYS.cover, result)) { setStatus(dashboardCoverStatus, "Não há espaço local suficiente para guardar esta foto.", "error"); return; }
      dashboardCoverImage.src = result; dashboardCoverImage.hidden = false;
      if (dashboardCoverPlaceholder) dashboardCoverPlaceholder.hidden = true;
      if (dashboardCoverHint) dashboardCoverHint.textContent = "trocar foto deste aparelho";
      setStatus(dashboardCoverStatus, "Foto salva neste aparelho.", "success");
    });
    reader.readAsDataURL(file);
  });

  renderAlbums();
  renderMemories();
  renderCalendar();
  refreshDashboard();
  window.addEventListener("pagehide", () => volatileUrls.forEach((url) => URL.revokeObjectURL(url)), { once: true });
}
