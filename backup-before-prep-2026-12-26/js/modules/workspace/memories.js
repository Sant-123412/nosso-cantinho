import { button, el, formatDateOnly, makeStoragePath, setStatus, signedMediaUrl } from "./common.js";

const BUCKET = "couple-private";

export function initMemories(context) {
  const { client, coupleId, user } = context;
  const form = document.querySelector("#memory-form");
  const list = document.querySelector("#memory-list");
  const status = document.querySelector("#memory-status");
  if (!form || !list) return { refresh: async () => {}, dispose: () => {} };

  async function uploadFiles(memoryId, files) {
    for (const file of files) {
      if (!(file.type.startsWith("image/") || file.type.startsWith("video/"))) continue;
      if (file.size > 100 * 1024 * 1024) throw new Error(`${file.name} excede o limite de 100 MB.`);
      const path = makeStoragePath(coupleId, "memories", memoryId, file);
      const { error: uploadError } = await client.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) throw uploadError;
      const { error: recordError } = await client.from("gallery_assets").insert({
        couple_id: coupleId, created_by: user.id, memory_id: memoryId,
        storage_path: path, media_type: file.type.startsWith("video/") ? "video" : "image",
      });
      if (recordError) {
        await client.storage.from(BUCKET).remove([path]);
        throw recordError;
      }
    }
  }

  async function renderMedia(container, assets) {
    container.replaceChildren();
    for (const asset of assets) {
      const url = await signedMediaUrl(client, asset.storage_path);
      const figure = el("figure", "memory-media-card");
      const media = asset.media_type === "video" ? document.createElement("video") : document.createElement("img");
      media.src = url;
      if (media instanceof HTMLVideoElement) {
        media.controls = true;
        media.playsInline = true;
      } else {
        media.alt = asset.caption || "Foto de uma lembrança";
        media.loading = "lazy";
      }
      figure.append(media);
      if (asset.caption) figure.append(el("figcaption", "", asset.caption));
      container.append(figure);
    }
  }

  async function refresh() {
    const { data: memories, error } = await client.from("memories").select("*").eq("couple_id", coupleId).order("happened_at", { ascending: true });
    if (error) throw error;
    list.replaceChildren();
    if (!memories.length) {
      list.append(el("p", "workspace-empty", "As lembranças iniciais ainda não foram adicionadas ao banco."));
      return;
    }
    const ids = memories.map((memory) => memory.id);
    const { data: assets, error: assetsError } = await client.from("gallery_assets").select("id, memory_id, storage_path, media_type, caption").eq("couple_id", coupleId).in("memory_id", ids);
    if (assetsError) throw assetsError;
    const byMemory = new Map();
    assets.forEach((asset) => byMemory.set(asset.memory_id, [...(byMemory.get(asset.memory_id) || []), asset]));

    memories.forEach((memory) => {
      const card = el("article", "memory-card memory-featured");
      const header = el("div", "memory-card-top");
      header.append(el("span", "memory-date", formatDateOnly(memory.happened_at)), el("span", "memory-category", memory.category));
      const title = el("h3", "", memory.title);
      const description = el("p", "", memory.description || "");
      const mediaList = el("div", "memory-media-list");
      const actions = el("div", "memory-actions");
      const edit = button("editar", `Editar lembrança ${memory.title}`, "item-edit-button", () => editMemory(card, memory));
      const remove = button("×", `Remover lembrança ${memory.title}`, "remove-button", async () => {
        if (!window.confirm("Apagar esta lembrança e as mídias dela?")) return;
        try {
          const related = byMemory.get(memory.id) || [];
          if (related.length) {
            const { error: storageError } = await client.storage.from(BUCKET).remove(related.map((asset) => asset.storage_path));
            if (storageError) throw storageError;
            const { error: assetDeleteError } = await client.from("gallery_assets").delete().in("id", related.map((asset) => asset.id));
            if (assetDeleteError) throw assetDeleteError;
          }
          const { error: deleteError } = await client.from("memories").delete().eq("id", memory.id).eq("couple_id", coupleId);
          if (deleteError) throw deleteError;
          await refresh();
        } catch (deleteError) {
          setStatus(status, `Não consegui apagar a lembrança: ${deleteError.message}`, "error");
        }
      });
      actions.append(edit, remove);
      const uploadLabel = el("label", "memory-upload", "＋ adicionar foto ou vídeo");
      const uploadInput = document.createElement("input");
      uploadInput.type = "file";
      uploadInput.accept = "image/*,video/*";
      uploadInput.multiple = true;
      uploadInput.addEventListener("change", async () => {
        try {
          await uploadFiles(memory.id, [...uploadInput.files]);
          setStatus(status, "Mídia guardada no álbum privado.", "success");
          await refresh();
        } catch (uploadError) {
          setStatus(status, `Não consegui enviar a mídia: ${uploadError.message}`, "error");
        }
      });
      uploadLabel.append(uploadInput);
      card.append(header, title, description, actions, uploadLabel, mediaList);
      list.append(card);
      renderMedia(mediaList, byMemory.get(memory.id) || []).catch((mediaError) => setStatus(status, mediaError.message, "error"));
    });
  }

  function editMemory(card, memory) {
    const editor = document.createElement("form");
    editor.className = "memory-inline-editor";
    const fields = [
      ["title", "Título", "text", memory.title],
      ["happened_at", "Data", "date", memory.happened_at],
      ["category", "Categoria", "text", memory.category],
    ];
    fields.forEach(([name, labelText, type, value]) => {
      const label = el("label", "", labelText);
      const input = document.createElement("input");
      input.name = name;
      input.type = type;
      input.value = value || "";
      input.required = name !== "category";
      label.append(input);
      editor.append(label);
    });
    const description = document.createElement("textarea");
    description.name = "description";
    description.value = memory.description || "";
    description.rows = 3;
    editor.append(description);
    const actions = el("div", "inline-edit-actions");
    const save = el("button", "pill-button mini-button", "salvar");
    save.type = "submit";
    const cancel = el("button", "letter-clear", "cancelar");
    cancel.type = "button";
    cancel.addEventListener("click", refresh);
    actions.append(save, cancel);
    editor.append(actions);
    editor.addEventListener("submit", async (event) => {
      event.preventDefault();
      const data = new FormData(editor);
      const update = Object.fromEntries(["title", "happened_at", "category", "description"].map((key) => [key, String(data.get(key) || "").trim()]));
      const { error } = await client.from("memories").update(update).eq("id", memory.id).eq("couple_id", coupleId);
      if (error) setStatus(status, error.message, "error");
      else await refresh();
    });
    card.replaceChildren(editor);
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim();
    if (!title) return;
    setStatus(status, "Guardando lembrança…");
    const { data: memory, error } = await client.from("memories").insert({
      couple_id: coupleId, created_by: user.id, title,
      happened_at: String(data.get("happened_at")),
      category: String(data.get("category") || "momento").trim(),
      description: String(data.get("description") || "").trim(),
    }).select().single();
    if (error) {
      setStatus(status, `Não consegui guardar: ${error.message}`, "error");
      return;
    }
    try {
      await uploadFiles(memory.id, [...(data.getAll("media") || []).filter((file) => file instanceof File && file.size)]);
      form.reset();
      setStatus(status, "Lembrança guardada no espaço do casal.", "success");
    } catch (uploadError) {
      setStatus(status, `A lembrança foi guardada, mas uma mídia falhou: ${uploadError.message}`, "error");
    }
    await refresh();
  });

  const channel = client.channel(`memories:${coupleId}`).on("postgres_changes", { event: "*", schema: "public", table: "memories", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(status, error.message, "error"))).subscribe();
  refresh().catch((error) => setStatus(status, `Não consegui carregar as lembranças: ${error.message}`, "error"));
  return { refresh, dispose: () => client.removeChannel(channel) };
}
