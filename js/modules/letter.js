import { makeId, storage } from "./storage.js";

const LEGACY_KEY = "nosso-cantinho:letter:v1";
const LETTERS_KEY = "nosso-cantinho:letters:v1";

function element(tag, className, value = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.textContent = value;
  return node;
}

function makeAction(label, title, onClick, className = "item-edit-button") {
  const button = element("button", className, title);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

export function initLetter() {
  const form = document.querySelector("#letter-form");
  const list = document.querySelector("#letter-list");
  const status = document.querySelector("#letter-status");
  const scheduled = document.querySelector("#letter-scheduled");
  const openAt = document.querySelector("#letter-open-at");
  if (!form || !list) return;
  let letters = storage.read(LETTERS_KEY);
  if (!Array.isArray(letters)) letters = [];

  scheduled?.addEventListener("change", () => {
    openAt.disabled = !scheduled.checked;
    openAt.required = scheduled.checked;
    if (!scheduled.checked) openAt.value = "";
  });

  function save() { storage.write(LETTERS_KEY, letters); }
  function render() {
    list.replaceChildren();
    const oldLetter = storage.read(LEGACY_KEY, "");
    if (typeof oldLetter === "string" && oldLetter.trim()) {
      const card = element("article", "love-letter shared-letter", "");
      card.append(element("span", "letter-mark", "“"), element("p", "letter-date", "Carta guardada anteriormente neste aparelho"), element("h3", "", "Nossa carta"));
      const body = element("div", "letter-body", "");
      oldLetter.trim().split(/\n\s*\n/).forEach((paragraph) => body.append(element("p", "", paragraph)));
      card.append(body); list.append(card);
    }
    if (!letters.length && !(typeof oldLetter === "string" && oldLetter.trim())) {
      list.append(element("p", "workspace-empty", "As cartas que vocês escreverem neste aparelho aparecem aqui."));
      return;
    }
    letters.forEach((letter) => {
      const card = element("article", "love-letter shared-letter", "");
      const locked = letter.open_at && new Date(letter.open_at) > new Date();
      card.append(element("span", "letter-mark", locked ? "✧" : "“"));
      card.append(element("p", "letter-date", locked ? `para abrir em ${new Date(letter.open_at).toLocaleString("pt-BR")}` : `guardada em ${new Date(letter.created_at).toLocaleDateString("pt-BR")}`));
      card.append(element("h3", "", letter.title));
      if (locked) card.append(element("p", "", "Esta cartinha abre na data escolhida."));
      else {
        const body = element("div", "letter-body", "");
        letter.body.split(/\n\s*\n/).forEach((paragraph) => body.append(element("p", "", paragraph)));
        card.append(body);
      }
      const actions = document.createElement("div");
      actions.className = "letter-card-actions";
      actions.append(makeAction(letter.is_favorite ? "Remover dos favoritos" : "Guardar nos favoritos", letter.is_favorite ? "♥" : "♡", () => {
        letter.is_favorite = !letter.is_favorite; save(); render();
      }));
      actions.append(makeAction(`Editar carta ${letter.title}`, "editar", () => editLetter(card, letter)));
      actions.append(makeAction(`Apagar carta ${letter.title}`, "×", () => {
        if (!window.confirm("Apagar esta carta salva neste aparelho?")) return;
        letters = letters.filter((item) => item.id !== letter.id); save(); render();
      }, "remove-button"));
      card.append(actions); list.append(card);
    });
  }

  function editLetter(card, letter) {
    const editor = document.createElement("form");
    editor.className = "letter-inline-editor inline-edit-form";
    const title = document.createElement("input"); title.name = "title"; title.value = letter.title; title.required = true; title.maxLength = 160;
    const body = document.createElement("textarea"); body.name = "body"; body.value = letter.body; body.rows = 8; body.required = true; body.maxLength = 20000;
    const saveButton = element("button", "pill-button mini-button", "salvar alterações"); saveButton.type = "submit";
    const cancel = element("button", "letter-clear", "cancelar"); cancel.type = "button"; cancel.addEventListener("click", render);
    editor.append(title, body, saveButton, cancel);
    editor.addEventListener("submit", (event) => {
      event.preventDefault();
      letter.title = title.value.trim(); letter.body = body.value.trim(); letter.updated_at = new Date().toISOString();
      save(); render();
    });
    card.replaceChildren(editor);
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    const body = String(data.get("body") || "").trim();
    if (!title || !body) return;
    const openAtValue = scheduled?.checked && openAt?.value ? new Date(openAt.value).toISOString() : null;
    letters.unshift({ id: makeId(), title, body, open_at: openAtValue, is_favorite: false, created_at: new Date().toISOString() });
    save(); form.reset();
    if (openAt) { openAt.disabled = true; openAt.required = false; }
    if (status) { status.textContent = "Carta salva neste aparelho."; status.dataset.kind = "success"; }
    render();
  });
  render();
}
