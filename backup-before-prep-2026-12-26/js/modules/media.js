function addMediaItem(file, container, activeUrls) {
  const url = URL.createObjectURL(file);
  activeUrls.add(url);
  const figure = document.createElement("figure");
  figure.className = "gallery-item";
  if (container.id === "gallery-grid") figure.dataset.albumId = document.querySelector("#gallery-album")?.value || "";

  const preview = file.type.startsWith("video/") ? document.createElement("video") : document.createElement("img");
  preview.src = url;
  if (preview instanceof HTMLVideoElement) {
    preview.controls = true;
    preview.playsInline = true;
    preview.preload = "metadata";
    preview.setAttribute("aria-label", "Vídeo da nossa lembrança");
  } else {
    preview.alt = "Foto da nossa lembrança";
    preview.loading = "lazy";
  }

  const caption = document.createElement("input");
  caption.type = "text";
  caption.maxLength = 100;
  caption.placeholder = "Escreva uma legenda...";
  caption.setAttribute("aria-label", "Legenda da lembrança");

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "photo-remove";
  remove.textContent = "remover lembrança";
  remove.addEventListener("click", () => {
    URL.revokeObjectURL(url);
    activeUrls.delete(url);
    figure.remove();
    if (container.id === "gallery-grid" && !container.querySelector(".gallery-item")) {
      const empty = document.createElement("div");
      empty.className = "gallery-empty";
      const heart = document.createElement("span");
      heart.setAttribute("aria-hidden", "true");
      heart.textContent = "♡";
      const title = document.createElement("p");
      title.textContent = "Nosso álbum começa com uma lembrança.";
      const detail = document.createElement("small");
      detail.textContent = "Adicione uma foto para ver ela aqui.";
      empty.append(heart, title, detail);
      container.append(empty);
    }
  });

  figure.append(preview, caption, remove);
  container.append(figure);
}

function connectPicker(input, container, activeUrls, emptyState) {
  input.addEventListener("change", () => {
    const files = [...(input.files || [])].filter((file) => file.type.startsWith("image/") || file.type.startsWith("video/"));
    if (!files.length) return;
    container.querySelector(".gallery-empty")?.remove();
    files.forEach((file) => addMediaItem(file, container, activeUrls));
    input.value = "";
    if (emptyState) emptyState.hidden = true;
  });
}

export function initMediaPickers() {
  const activeUrls = new Set();
  const galleryInput = document.querySelector("#photo-input");
  const gallery = document.querySelector("#gallery-grid");
  if (galleryInput && gallery) connectPicker(galleryInput, gallery, activeUrls, null);

  document.querySelectorAll(".memory-card").forEach((card) => {
    const input = card.querySelector(".memory-media-input");
    const container = card.querySelector(".memory-media-list");
    if (input && container) connectPicker(input, container, activeUrls, null);
  });

  window.addEventListener("pagehide", () => activeUrls.forEach((url) => URL.revokeObjectURL(url)));
}
