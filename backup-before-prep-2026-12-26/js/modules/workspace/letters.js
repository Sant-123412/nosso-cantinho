import { button, el, formatDateTime, setStatus } from "./common.js";

export function initLetters(context) {
  const { client, coupleId, user } = context;
  const form = document.querySelector("#letter-form");
  const list = document.querySelector("#letter-list");
  const status = document.querySelector("#letter-status");
  const scheduled = document.querySelector("#letter-scheduled");
  const openAt = document.querySelector("#letter-open-at");
  if (!form || !list) return { refresh: async () => {}, dispose: () => {} };

  scheduled?.addEventListener("change", () => {
    openAt.disabled = !scheduled.checked;
    openAt.required = scheduled.checked;
    if (!scheduled.checked) openAt.value = "";
  });

  async function renderVersions(letter, host) {
    const region = el("div", "letter-versions");
    const { data, error } = await client.from("letter_versions").select("title, body, edited_by, saved_at").eq("letter_id", letter.id).order("saved_at", { ascending: false });
    if (error) throw error;
    if (!data.length) region.append(el("p", "workspace-empty", "Esta carta ainda não tem versões anteriores."));
    data.forEach((version) => {
      const item = el("article", "letter-version");
      item.append(el("small", "", formatDateTime(version.saved_at)), el("h4", "", version.title), el("p", "", version.body));
      region.append(item);
    });
    host.replaceChildren(region);
  }

  async function refresh() {
    const { data: letters, error } = await client.from("letters").select("id, created_by, title, body, is_favorite, open_at, created_at, updated_at").eq("couple_id", coupleId).order("updated_at", { ascending: false });
    if (error) throw error;
    list.replaceChildren();
    if (!letters.length) {
      list.append(el("p", "workspace-empty", "As cartas de vocês vão aparecer aqui depois de serem guardadas."));
      return;
    }
    letters.forEach((letter) => {
      const card = el("article", "love-letter shared-letter");
      card.append(el("span", "letter-mark", "“"));
      card.append(el("p", "letter-date", letter.open_at && new Date(letter.open_at) > new Date() ? `para abrir em ${formatDateTime(letter.open_at)}` : `guardada em ${formatDateTime(letter.created_at)}`));
      card.append(el("h3", "", letter.title));
      card.append(el("p", "letter-body", letter.body));
      const actions = el("div", "shared-letter-actions");
      const favorite = button(letter.is_favorite ? "♥" : "♡", letter.is_favorite ? "Remover dos favoritos" : "Guardar nos favoritos", "item-edit-button", async () => {
        const { error: updateError } = await client.from("letters").update({ is_favorite: !letter.is_favorite }).eq("id", letter.id).eq("couple_id", coupleId);
        if (updateError) setStatus(status, updateError.message, "error");
        else await refresh();
      });
      const history = button("versões", `Ver versões de ${letter.title}`, "item-edit-button", async () => {
        try {
          if (card.querySelector(".letter-versions")) card.querySelector(".letter-versions").remove();
          else await renderVersions(letter, card);
        } catch (error) { setStatus(status, error.message, "error"); }
      });
      const edit = button("editar", `Editar carta ${letter.title}`, "item-edit-button", () => editLetter(card, letter));
      const remove = button("×", `Apagar carta ${letter.title}`, "remove-button", async () => {
        if (!window.confirm("Apagar esta carta e o histórico de versões?")) return;
        const { error: deleteError } = await client.from("letters").delete().eq("id", letter.id).eq("couple_id", coupleId);
        if (deleteError) setStatus(status, deleteError.message, "error");
        else await refresh();
      });
      actions.append(favorite, history, edit, remove);
      card.append(actions);
      list.append(card);
    });
  }

  function editLetter(card, letter) {
    const editor = document.createElement("form");
    editor.className = "letter-inline-editor";
    const title = document.createElement("input");
    title.name = "title";
    title.maxLength = 160;
    title.value = letter.title;
    title.required = true;
    const body = document.createElement("textarea");
    body.name = "body";
    body.maxLength = 20_000;
    body.rows = 8;
    body.value = letter.body;
    body.required = true;
    const save = el("button", "pill-button mini-button", "salvar alterações");
    save.type = "submit";
    const cancel = el("button", "letter-clear", "cancelar");
    cancel.type = "button";
    cancel.addEventListener("click", refresh);
    editor.append(title, body, save, cancel);
    editor.addEventListener("submit", async (event) => {
      event.preventDefault();
      const { error } = await client.from("letters").update({ title: title.value.trim(), body: body.value.trim() }).eq("id", letter.id).eq("couple_id", coupleId);
      if (error) setStatus(status, `Não consegui editar a carta: ${error.message}`, "error");
      else {
        setStatus(status, "Carta atualizada e versão anterior arquivada.", "success");
        await refresh();
      }
    });
    card.replaceChildren(editor);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    const body = String(data.get("body") || "").trim();
    const openAtValue = String(data.get("open_at") || "");
    setStatus(status, "Guardando a carta…");
    const { error } = await client.from("letters").insert({
      couple_id: coupleId,
      created_by: user.id,
      title,
      body,
      open_at: openAtValue ? new Date(openAtValue).toISOString() : null,
    });
    if (error) {
      setStatus(status, `Não consegui guardar a carta: ${error.message}`, "error");
      return;
    }
    form.reset();
    openAt.disabled = true;
    setStatus(status, "Carta guardada no espaço do casal.", "success");
    await refresh();
  });

  const channel = client.channel(`letters:${coupleId}`).on("postgres_changes", { event: "*", schema: "public", table: "letters", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(status, error.message, "error"))).subscribe();
  refresh().catch((error) => setStatus(status, `Não consegui carregar as cartas: ${error.message}`, "error"));
  return { refresh, dispose: () => client.removeChannel(channel) };
}
