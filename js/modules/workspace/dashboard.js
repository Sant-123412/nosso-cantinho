import { dateOnly, formatDateTime, makeStoragePath, setStatus, signedMediaUrl } from "./common.js";

const BUCKET = "couple-private";

export function initDashboard(context) {
  const { client, coupleId, displayName } = context;
  const greeting = document.querySelector("#dashboard-title");
  const nextTitle = document.querySelector("#dashboard-next-title");
  const nextMeta = document.querySelector("#dashboard-next-meta");
  const memoryTitle = document.querySelector("#dashboard-memory-title");
  const memoryMeta = document.querySelector("#dashboard-memory-meta");
  const messageDisplay = document.querySelector("#dashboard-message");
  const form = document.querySelector("#message-form");
  const coverForm = document.querySelector("#dashboard-cover-form");
  const coverInput = document.querySelector("#dashboard-cover-input");
  const coverImage = document.querySelector("#dashboard-cover-image");
  const coverPlaceholder = document.querySelector("#dashboard-cover-placeholder");
  const coverStatus = document.querySelector("#dashboard-cover-status");
  const status = document.createElement("p");
  status.className = "form-hint";
  status.setAttribute("role", "status");
  form?.append(status);
  if (greeting) {
    greeting.replaceChildren(document.createTextNode("Olá, "));
    const name = document.createElement("em");
    name.textContent = displayName;
    greeting.append(name);
  }

  async function refresh() {
    const now = new Date().toISOString();
    const [eventResult, memoryResult, messageResult, coupleResult] = await Promise.all([
      client.from("calendar_events").select("id, title, starts_at, event_type").eq("couple_id", coupleId).eq("status", "scheduled").gte("starts_at", now).order("starts_at").limit(1).maybeSingle(),
      client.from("memories").select("id, title, happened_at").eq("couple_id", coupleId).order("happened_at", { ascending: false }).limit(1).maybeSingle(),
      client.from("couple_messages").select("id, body, show_on, created_at").eq("couple_id", coupleId).order("created_at", { ascending: false }).limit(20),
      client.from("couples").select("cover_path").eq("id", coupleId).maybeSingle(),
    ]);
    if (eventResult.error) throw eventResult.error;
    if (memoryResult.error) throw memoryResult.error;
    if (messageResult.error) throw messageResult.error;
    if (coupleResult.error) throw coupleResult.error;

    const nextEvent = eventResult.data;
    nextTitle.textContent = nextEvent?.title || "Ainda não há um próximo compromisso";
    nextMeta.textContent = nextEvent ? `${formatDateTime(nextEvent.starts_at)} · ${nextEvent.event_type}` : "Quando combinarem algo, ele aparece aqui.";
    const latestMemory = memoryResult.data;
    memoryTitle.textContent = latestMemory?.title || "A primeira lembrança ainda está por chegar";
    memoryMeta.textContent = latestMemory ? `Guardada em ${formatDateTime(`${latestMemory.happened_at}T12:00:00Z`)}` : "As lembranças que vocês criarem aparecem aqui.";
    const today = dateOnly(new Date());
    const message = messageResult.data.find((item) => !item.show_on || item.show_on === today);
    messageDisplay.textContent = message?.body || "Ainda não há uma mensagem guardada para hoje.";
    if (coupleResult.data?.cover_path) {
      coverImage.src = await signedMediaUrl(client, coupleResult.data.cover_path);
      coverImage.hidden = false;
      coverPlaceholder.hidden = true;
    } else {
      coverImage.removeAttribute("src");
      coverImage.hidden = true;
      coverPlaceholder.hidden = false;
    }
  }

  coverForm?.addEventListener("submit", (event) => event.preventDefault());
  coverInput?.addEventListener("change", async () => {
    const file = coverInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setStatus(coverStatus, "Escolha uma imagem para a foto do casal.", "error");
      coverInput.value = "";
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setStatus(coverStatus, "A foto precisa ter até 15 MB.", "error");
      coverInput.value = "";
      return;
    }
    setStatus(coverStatus, "Guardando a foto no espaço privado…");
    const path = makeStoragePath(coupleId, "cover", "dashboard", file);
    const { error: uploadError } = await client.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) {
      setStatus(coverStatus, `Não consegui enviar a foto: ${uploadError.message}`, "error");
      return;
    }
    const { data: previous, error: readError } = await client.from("couples").select("cover_path").eq("id", coupleId).maybeSingle();
    if (readError) {
      await client.storage.from(BUCKET).remove([path]);
      setStatus(coverStatus, `Não consegui atualizar o perfil do casal: ${readError.message}`, "error");
      return;
    }
    const { error: updateError } = await client.from("couples").update({ cover_path: path }).eq("id", coupleId);
    if (updateError) {
      await client.storage.from(BUCKET).remove([path]);
      setStatus(coverStatus, `Não consegui guardar a foto: ${updateError.message}`, "error");
      return;
    }
    if (previous?.cover_path) await client.storage.from(BUCKET).remove([previous.cover_path]);
    coverInput.value = "";
    setStatus(coverStatus, "Foto do casal atualizada para vocês dois.", "success");
    await refresh();
  });

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const body = String(values.get("body") || "").trim();
    if (!body) return;
    setStatus(status, "Guardando a mensagem…");
    const showOn = String(values.get("show_on") || "");
    const { error } = await client.from("couple_messages").insert({ couple_id: coupleId, created_by: context.user.id, body, show_on: showOn || null });
    if (error) {
      setStatus(status, `Não foi possível guardar: ${error.message}`, "error");
      return;
    }
    form.reset();
    setStatus(status, "Mensagem guardada no espaço compartilhado.", "success");
    await refresh();
  });

  const channel = client.channel(`dashboard:${coupleId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "calendar_events", filter: `couple_id=eq.${coupleId}` }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "memories", filter: `couple_id=eq.${coupleId}` }, refresh)
    .on("postgres_changes", { event: "*", schema: "public", table: "couple_messages", filter: `couple_id=eq.${coupleId}` }, refresh)
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "couples", filter: `id=eq.${coupleId}` }, refresh)
    .subscribe();
  refresh().catch((error) => {
    nextTitle.textContent = "Não consegui carregar o painel";
    setStatus(status, error.message, "error");
  });
  return { refresh, dispose: () => client.removeChannel(channel) };
}
