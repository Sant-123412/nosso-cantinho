import { button, el, setStatus } from "./common.js";

const CATEGORIES = ["Filme", "Música", "Restaurante", "Cinema", "Museu", "Lugar especial", "Viagem", "Encontro", "Sonho", "Sonho e plano", "Experiência"];
const SONG_CATEGORY = "Música";

export function initPlans(context) {
  const { client, coupleId, user } = context;
  const form = document.querySelector("#plan-form");
  const list = document.querySelector("#plan-list");
  const status = document.querySelector("#plan-status");
  const songForm = document.querySelector("#song-form");
  const songList = document.querySelector("#song-list");
  const songStatus = document.querySelector("#playlist-status");
  if (!form || !list) return { refresh: async () => {}, dispose: () => {} };

  async function refresh() {
    const [{ data: plans, error }, { data: votes, error: votesError }] = await Promise.all([
      client.from("plans").select("id, title, category, details, is_done, done_by, created_by, created_at").eq("couple_id", coupleId).order("created_at", { ascending: false }),
      client.from("plan_votes").select("plan_id, user_id, vote").eq("couple_id", coupleId),
    ]);
    if (error) throw error;
    if (votesError) throw votesError;
    const sharedPlans = plans.filter((plan) => plan.category !== SONG_CATEGORY);
    const sharedSongs = plans.filter((plan) => plan.category === SONG_CATEGORY);
    list.replaceChildren();
    songList?.replaceChildren();
    if (!sharedPlans.length) list.append(el("li", "workspace-empty", "Ainda não há planos guardados. Adicionem a primeira ideia juntos."));
    if (songList && !sharedSongs.length) songList.append(el("li", "workspace-empty", "Ainda não há músicas guardadas na playlist."));
    sharedPlans.forEach((plan) => renderPlan(plan, votes, list, status));
    sharedSongs.forEach((plan) => songList && renderPlan(plan, votes, songList, songStatus, true));
  }

  function renderPlan(plan, votes, target, feedback, isSong = false) {
      const row = el("li", `plan-item remote-plan-item${plan.is_done ? " is-done" : ""}${isSong ? " remote-song-item" : ""}`);
      const checkbox = document.createElement("input");
      checkbox.className = "plan-check";
      checkbox.type = "checkbox";
      checkbox.checked = plan.is_done;
      checkbox.setAttribute("aria-label", `Marcar como realizado: ${plan.title}`);
      checkbox.addEventListener("change", async () => {
        const { error: updateError } = await client.from("plans").update({ is_done: checkbox.checked, done_at: checkbox.checked ? new Date().toISOString() : null, done_by: checkbox.checked ? user.id : null }).eq("id", plan.id).eq("couple_id", coupleId);
        if (updateError) setStatus(feedback, updateError.message, "error");
        else await refresh();
      });
      const copy = el("div", "item-copy");
      copy.append(el("small", "plan-category", plan.category), el("strong", "", plan.title));
      if (plan.details) copy.append(el("small", "plan-details", plan.details));
      const planVotes = votes.filter((vote) => vote.plan_id === plan.id);
      const ownVote = planVotes.find((vote) => vote.user_id === user.id);
      const actions = el("div", "item-actions plan-actions");
      const vote = button(ownVote ? "♥" : "♡", ownVote ? "Retirar meu voto" : "Votar neste plano", "item-edit-button", async () => {
        const response = ownVote
          ? await client.from("plan_votes").delete().eq("plan_id", plan.id).eq("user_id", user.id)
          : await client.from("plan_votes").insert({ plan_id: plan.id, couple_id: coupleId, user_id: user.id, vote: 1 });
        if (response.error) setStatus(feedback, response.error.message, "error");
        else await refresh();
      });
      vote.title = `${planVotes.length} voto(s)`;
      const count = el("small", "plan-vote-count", `${planVotes.length} voto${planVotes.length === 1 ? "" : "s"}`);
      actions.append(vote, count, button("editar", `Editar plano ${plan.title}`, "item-edit-button", () => editPlan(row, plan, feedback)));
      actions.append(button("×", `Apagar plano ${plan.title}`, "remove-button", async () => {
        if (!window.confirm("Apagar este plano compartilhado?")) return;
        const { error: deleteError } = await client.from("plans").delete().eq("id", plan.id).eq("couple_id", coupleId);
        if (deleteError) setStatus(feedback, deleteError.message, "error");
        else await refresh();
      }));
      row.append(checkbox, copy, actions);
      target.append(row);
  }

  function editPlan(row, plan, feedback = status) {
    const editor = document.createElement("form");
    editor.className = "inline-edit-form plan-inline-editor";
    const title = document.createElement("input");
    title.name = "title";
    title.maxLength = 160;
    title.value = plan.title;
    title.required = true;
    const category = document.createElement("select");
    category.name = "category";
    CATEGORIES.forEach((value) => category.add(new Option(value, value)));
    category.value = plan.category;
    const details = document.createElement("input");
    details.name = "details";
    details.maxLength = 1000;
    details.value = plan.details || "";
    details.placeholder = "Detalhe ou link";
    const save = el("button", "pill-button mini-button", "salvar");
    save.type = "submit";
    const cancel = el("button", "letter-clear", "cancelar");
    cancel.type = "button";
    cancel.addEventListener("click", refresh);
    editor.append(title, category, details, save, cancel);
    editor.addEventListener("submit", async (event) => {
      event.preventDefault();
      const { error } = await client.from("plans").update({ title: title.value.trim(), category: category.value, details: details.value.trim() }).eq("id", plan.id).eq("couple_id", coupleId);
      if (error) setStatus(feedback, error.message, "error");
      else await refresh();
    });
    row.replaceChildren(editor);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    if (!title) return;
    const { error } = await client.from("plans").insert({ couple_id: coupleId, created_by: user.id, title, category: String(data.get("category") || "Sonho") });
    if (error) setStatus(status, `Não consegui guardar: ${error.message}`, "error");
    else {
      form.reset();
      setStatus(status, "Plano compartilhado guardado.", "success");
      await refresh();
    }
  });

  songForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(songForm);
    const title = String(values.get("title") || "").trim();
    const details = String(values.get("details") || "").trim();
    if (!title) return;
    const { error } = await client.from("plans").insert({ couple_id: coupleId, created_by: user.id, title, category: SONG_CATEGORY, details });
    if (error) setStatus(songStatus, `Não consegui guardar a música: ${error.message}`, "error");
    else {
      songForm.reset();
      setStatus(songStatus, "Música guardada na playlist compartilhada.", "success");
      await refresh();
    }
  });

  const channel = client.channel(`plans:${coupleId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "plans", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(status, error.message, "error")))
    .on("postgres_changes", { event: "*", schema: "public", table: "plan_votes", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(status, error.message, "error")))
    .subscribe();
  refresh().catch((error) => setStatus(status, `Não consegui carregar os planos: ${error.message}`, "error"));
  return { refresh, dispose: () => client.removeChannel(channel) };
}
