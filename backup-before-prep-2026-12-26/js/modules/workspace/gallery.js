import { button, el, formatDateOnly, makeStoragePath, setStatus, signedMediaUrl } from "./common.js";

const BUCKET = "couple-private";

export function initGallery(context) {
  const { client, coupleId, user } = context;
  const albumForm = document.querySelector("#album-form");
  const albumTitle = document.querySelector("#album-title");
  const albumStatus = document.querySelector("#album-status");
  const albumSelect = document.querySelector("#gallery-album");
  const input = document.querySelector("#photo-input");
  const grid = document.querySelector("#gallery-grid");
  let albums = [];
  if (!grid || !albumSelect || !input) return { refresh: async () => {}, dispose: () => {} };

  async function loadAlbums() {
    const { data, error } = await client.from("albums").select("id, title, created_at").eq("couple_id", coupleId).order("created_at", { ascending: false });
    if (error) throw error;
    albums = data;
    const selected = albumSelect.value;
    albumSelect.replaceChildren(new Option("Todas as lembranças", ""));
    albums.forEach((album) => albumSelect.add(new Option(album.title, album.id)));
    if (albums.some((album) => album.id === selected)) albumSelect.value = selected;
  }

  async function refresh() {
    await loadAlbums();
    let query = client.from("gallery_assets").select("id, album_id, memory_id, storage_path, media_type, caption, happened_at, is_favorite, created_at").eq("couple_id", coupleId).order("created_at", { ascending: false });
    if (albumSelect.value) query = query.eq("album_id", albumSelect.value);
    const { data, error } = await query;
    if (error) throw error;
    grid.replaceChildren();
    if (!data.length) {
      const empty = el("div", "gallery-empty");
      empty.append(el("span", "", "♡"), el("p", "", albums.length ? "Este álbum ainda está esperando a primeira lembrança." : "Criem um álbum e guardem aqui os seus momentos."));
      grid.append(empty);
      return;
    }
    for (const asset of data) {
      const url = await signedMediaUrl(client, asset.storage_path);
      const figure = el("figure", "gallery-item remote-gallery-item");
      const preview = asset.media_type === "video" ? document.createElement("video") : document.createElement("img");
      preview.src = url;
      if (preview instanceof HTMLVideoElement) {
        preview.controls = true;
        preview.playsInline = true;
      } else {
        preview.alt = asset.caption || "Lembrança do casal";
        preview.loading = "lazy";
      }
      const caption = el("figcaption", "gallery-caption", asset.caption || "sem legenda");
      const date = asset.happened_at ? el("small", "gallery-date", formatDateOnly(asset.happened_at)) : null;
      const actions = el("div", "gallery-actions");
      actions.append(button(asset.is_favorite ? "♥" : "♡", asset.is_favorite ? "Remover dos favoritos" : "Marcar como favorita", "item-edit-button", async () => {
        const { error: updateError } = await client.from("gallery_assets").update({ is_favorite: !asset.is_favorite }).eq("id", asset.id).eq("couple_id", coupleId);
        if (updateError) setStatus(albumStatus, updateError.message, "error");
        else await refresh();
      }));
      actions.append(button("editar", "Editar legenda e data", "item-edit-button", () => editAsset(figure, asset)));
      actions.append(button("×", "Apagar mídia", "remove-button", async () => {
        if (!window.confirm("Apagar esta foto ou vídeo do espaço compartilhado?")) return;
        const { error: storageError } = await client.storage.from(BUCKET).remove([asset.storage_path]);
        if (storageError) {
          setStatus(albumStatus, storageError.message, "error");
          return;
        }
        const { error: rowError } = await client.from("gallery_assets").delete().eq("id", asset.id).eq("couple_id", coupleId);
        if (rowError) setStatus(albumStatus, rowError.message, "error");
        else await refresh();
      }));
      figure.append(preview, caption);
      if (date) figure.append(date);
      figure.append(actions);
      grid.append(figure);
    }
  }

  function editAsset(figure, asset) {
    const editor = document.createElement("form");
    editor.className = "gallery-inline-editor";
    const caption = document.createElement("input");
    caption.name = "caption";
    caption.maxLength = 500;
    caption.placeholder = "Legenda";
    caption.value = asset.caption || "";
    const date = document.createElement("input");
    date.name = "happened_at";
    date.type = "date";
    date.value = asset.happened_at || "";
    const save = el("button", "pill-button mini-button", "salvar");
    save.type = "submit";
    const cancel = el("button", "letter-clear", "cancelar");
    cancel.type = "button";
    cancel.addEventListener("click", refresh);
    editor.append(caption, date, save, cancel);
    editor.addEventListener("submit", async (event) => {
      event.preventDefault();
      const { error } = await client.from("gallery_assets").update({ caption: caption.value.trim(), happened_at: date.value || null }).eq("id", asset.id).eq("couple_id", coupleId);
      if (error) setStatus(albumStatus, error.message, "error");
      else await refresh();
    });
    figure.replaceChildren(editor);
  }

  albumForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const title = albumTitle.value.trim();
    if (!title) return;
    setStatus(albumStatus, "Criando álbum…");
    const { error } = await client.from("albums").insert({ couple_id: coupleId, created_by: user.id, title });
    if (error) setStatus(albumStatus, `Não consegui criar o álbum: ${error.message}`, "error");
    else {
      albumForm.reset();
      setStatus(albumStatus, "Álbum criado.", "success");
      await refresh();
    }
  });

  input.addEventListener("change", async () => {
    const files = [...(input.files || [])];
    if (!files.length) return;
    setStatus(albumStatus, "Enviando mídia para o armazenamento privado…");
    for (const file of files) {
      if (!(file.type.startsWith("image/") || file.type.startsWith("video/"))) continue;
      if (file.size > 100 * 1024 * 1024) {
        setStatus(albumStatus, `${file.name} excede o limite de 100 MB.`, "error");
        continue;
      }
      const path = makeStoragePath(coupleId, "gallery", albumSelect.value || "unfiled", file);
      const { error: uploadError } = await client.storage.from(BUCKET).upload(path, file, { upsert: false, contentType: file.type });
      if (uploadError) {
        setStatus(albumStatus, `Falha ao enviar ${file.name}: ${uploadError.message}`, "error");
        continue;
      }
      const { error: recordError } = await client.from("gallery_assets").insert({
        couple_id: coupleId, created_by: user.id, album_id: albumSelect.value || null,
        storage_path: path, media_type: file.type.startsWith("video/") ? "video" : "image",
      });
      if (recordError) {
        await client.storage.from(BUCKET).remove([path]);
        setStatus(albumStatus, `Falha ao registrar ${file.name}: ${recordError.message}`, "error");
      }
    }
    input.value = "";
    await refresh();
    if (!albumStatus.dataset.kind) setStatus(albumStatus, "Mídia guardada no álbum privado.", "success");
  });
  albumSelect.addEventListener("change", () => refresh().catch((error) => setStatus(albumStatus, error.message, "error")));

  const channel = client.channel(`gallery:${coupleId}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "gallery_assets", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(albumStatus, error.message, "error")))
    .on("postgres_changes", { event: "*", schema: "public", table: "albums", filter: `couple_id=eq.${coupleId}` }, () => refresh().catch((error) => setStatus(albumStatus, error.message, "error")))
    .subscribe();
  refresh().catch((error) => setStatus(albumStatus, `Não consegui carregar a galeria: ${error.message}`, "error"));
  return { refresh, dispose: () => client.removeChannel(channel) };
}
