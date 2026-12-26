import { makeId, safeHttpUrl, storage } from "./storage.js";

const SONGS_KEY = "nosso-cantinho:songs:v1";
const PLANS_KEY = "nosso-cantinho:plans:v1";

function makeButton(label, text, className = "remove-button") {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", label);
  button.textContent = text;
  return button;
}

function makeInput(value, placeholder, type = "text") {
  const input = document.createElement("input");
  input.type = type;
  input.value = value || "";
  input.placeholder = placeholder;
  input.maxLength = 120;
  return input;
}

function renderEditForm(row, values, onSave, onCancel) {
  const form = document.createElement("form");
  form.className = "inline-edit-form";
  const fields = values.map((value) => {
    if (value.type !== "select") return makeInput(value.value, value.placeholder, value.type || "text");
    const select = document.createElement("select");
    value.options.forEach((optionValue) => {
      const option = document.createElement("option");
      option.value = optionValue;
      option.textContent = optionValue;
      select.append(option);
    });
    select.value = value.value;
    return select;
  });
  fields.forEach((field) => form.append(field));
  const actions = document.createElement("div");
  actions.className = "inline-edit-actions";
  const save = document.createElement("button");
  save.type = "submit";
  save.className = "pill-button mini-button";
  save.textContent = "salvar";
  const cancel = document.createElement("button");
  cancel.type = "button";
  cancel.className = "letter-clear";
  cancel.textContent = "cancelar";
  cancel.addEventListener("click", onCancel);
  actions.append(save, cancel);
  form.append(actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    onSave(fields.map((field) => field.value.trim()));
  });
  row.replaceChildren(form);
  fields[0]?.focus();
}

export function initSharedLists() {
  initSongs();
  initPlans();
}

function initSongs() {
  const form = document.querySelector("#song-form");
  const list = document.querySelector("#song-list");
  if (!form || !list) return;
  const savedSongs = storage.read(SONGS_KEY);
  let songs = (Array.isArray(savedSongs) ? savedSongs : []).filter((item) => item && typeof item.title === "string");

  const save = () => storage.write(SONGS_KEY, songs);
  const render = () => {
    list.replaceChildren();
    songs.forEach((song) => {
      const row = document.createElement("li");
      row.className = "song-item";
      const icon = document.createElement("span");
      icon.className = "song-icon";
      icon.setAttribute("aria-hidden", "true");
      icon.textContent = "♫";
      const copy = document.createElement("div");
      copy.className = "item-copy";
      const title = document.createElement("strong");
      title.textContent = song.title;
      const artist = document.createElement("small");
      artist.textContent = song.details || song.artist || "uma música nossa";
      copy.append(title, artist);
      row.append(icon, copy);
      const url = safeHttpUrl(song.url);
      if (url) {
        const link = document.createElement("a");
        link.className = "song-link";
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "ouvir ↗";
        link.setAttribute("aria-label", `Ouvir ${song.title} em nova aba`);
        row.append(link);
      }
      const actions = document.createElement("div");
      actions.className = "item-actions";
      const edit = makeButton(`Editar ${song.title}`, "editar", "item-edit-button");
      edit.addEventListener("click", () => renderEditForm(row, [
        { value: song.title, placeholder: "Nome da música" },
        { value: song.details || song.artist, placeholder: "Artista ou detalhe" },
        { value: song.url, placeholder: "Link para ouvir", type: "url" },
      ], ([newTitle, newArtist, newUrl]) => {
        if (!newTitle) return;
        song.title = newTitle;
        song.details = newArtist;
        song.artist = "";
        song.url = safeHttpUrl(newUrl);
        save();
        render();
      }, render));
      const remove = makeButton(`Remover ${song.title}`, "×");
      remove.addEventListener("click", () => {
        songs = songs.filter((item) => item.id !== song.id);
        save();
        render();
      });
      actions.append(edit, remove);
      row.append(actions);
      list.append(row);
    });
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    if (!title) return;
    const details = String(data.get("details") || data.get("artist") || "").trim();
    const url = safeHttpUrl(String(data.get("url") || details).trim());
    songs.unshift({ id: makeId(), title, artist: String(data.get("artist") || "").trim(), details, url });
    save();
    render();
    form.reset();
    form.querySelector("input")?.focus();
  });
  render();
}

function initPlans() {
  const form = document.querySelector("#plan-form");
  const list = document.querySelector("#plan-list");
  if (!form || !list) return;
  const savedPlans = storage.read(PLANS_KEY);
  let plans = (Array.isArray(savedPlans) ? savedPlans : []).filter((item) => item && typeof item.title === "string");

  const save = () => storage.write(PLANS_KEY, plans);
  const render = () => {
    list.replaceChildren();
    plans.forEach((plan) => {
      const row = document.createElement("li");
      row.className = `plan-item${plan.done ? " is-done" : ""}`;
      const checkbox = document.createElement("input");
      checkbox.className = "plan-check";
      checkbox.type = "checkbox";
      checkbox.checked = Boolean(plan.done);
      checkbox.setAttribute("aria-label", `Marcar como realizado: ${plan.title}`);
      checkbox.addEventListener("change", () => {
        plan.done = checkbox.checked;
        save();
        render();
      });
      const copy = document.createElement("div");
      copy.className = "item-copy";
      const category = document.createElement("small");
      category.className = "plan-category";
      category.textContent = plan.category || "Sonho e plano";
      const title = document.createElement("strong");
      title.textContent = plan.title;
      copy.append(category, title);
      const actions = document.createElement("div");
      actions.className = "item-actions";
      const edit = makeButton(`Editar plano: ${plan.title}`, "editar", "item-edit-button");
      edit.addEventListener("click", () => renderEditForm(row, [
        { value: plan.title, placeholder: "Nosso plano" },
        { value: plan.category || "Sonho e plano", type: "select", options: ["Filme", "Música", "Restaurante", "Cinema", "Museu", "Lugar especial", "Viagem", "Encontro", "Sonho", "Sonho e plano", "Experiência"] },
      ], ([newTitle, newCategory]) => {
        if (!newTitle) return;
        plan.title = newTitle;
        plan.category = newCategory;
        save();
        render();
      }, render));
      const remove = makeButton(`Remover plano: ${plan.title}`, "×");
      remove.addEventListener("click", () => {
        plans = plans.filter((item) => item.id !== plan.id);
        save();
        render();
      });
      actions.append(edit, remove);
      row.append(checkbox, copy, actions);
      list.append(row);
    });
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    if (!title) return;
    plans.unshift({ id: makeId(), title, category: String(data.get("category") || "Sonho e plano"), done: false });
    save();
    render();
    form.reset();
    form.querySelector("input")?.focus();
  });
  render();
}
