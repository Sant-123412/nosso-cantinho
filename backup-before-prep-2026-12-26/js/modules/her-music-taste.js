import { makeId, storage, safeHttpUrl } from "./storage.js";

const KEY = "nosso-cantinho:her-music-taste:v1";
const seed = {
  bands: [
    { id: "xdinary-heroes", name: "Xdinary Heroes", link: "https://open.spotify.com/artist/1khChLj7REGqjM043PlYyn" },
    { id: "5-seconds-of-summer", name: "5 Seconds of Summer", link: "https://open.spotify.com/artist/5Rl15oVamLq7FbSb0NNBNy" },
    { id: "get-scared", name: "Get Scared", link: "https://open.spotify.com/artist/5r9uIJCoquVtEkCkvcn8Ez" },
    { id: "pierce-the-veil", name: "Pierce the Veil", link: "https://open.spotify.com/artist/4iJLPqClelZOBCBifm8Fzv" },
  ],
  songs: [
    { id: "good-and-plenty", title: "Good & Plenty", artist: "Alex Isley", link: "https://open.spotify.com/track/1VAKnb1btGrQXcVZVSRkPe", cover: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e02d577928f641005ea1f9b44f5" },
    { id: "used-to-be", title: "Used to Be", artist: "Lucky Daye", link: "https://open.spotify.com/track/35KKSWbcIeeWFzBHmB8F4G", cover: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e025b8fa2825d9b199f008adf5c" },
    { id: "disasterology", title: "Disasterology", artist: "Pierce the Veil", link: "https://open.spotify.com/track/2zcDKH43LMkNjWKDjppAd2", cover: "https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e023c8674afa47336f571b13ebd" },
    { id: "homesick", title: "Homesick", artist: "wave to earth", link: "https://open.spotify.com/track/2FZIabCRMEWAYfN69Ijn1U", cover: "https://image-cdn-fa.spotifycdn.com/image/ab67616d00001e0224f8c3ad20b7c6cfecb5832e" },
  ],
};

function acceptedMusicUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return "";
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return host === "spotify.com" || host.endsWith(".spotify.com") || host === "youtu.be" || host === "youtube.com" || host.endsWith(".youtube.com") ? safe : "";
  } catch { return ""; }
}

function createLink(label, url, className) {
  const link = document.createElement("a");
  link.className = className;
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label", label);
  return link;
}

function removeButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "taste-remove";
  button.textContent = "×";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

export function initHerMusicTaste() {
  const bandList = document.querySelector("#taste-band-list");
  const songList = document.querySelector("#taste-song-list");
  const bandForm = document.querySelector("#taste-band-form");
  const songForm = document.querySelector("#taste-song-form");
  if (!bandList || !songList || !bandForm || !songForm) return;

  let exists = false;
  try { exists = window.localStorage.getItem(KEY) !== null; } catch { /* storage.read below returns the seed */ }
  const saved = storage.read(KEY, null);
  let bands = Array.isArray(saved?.bands) ? saved.bands : seed.bands.map((band) => ({ ...band }));
  let songs = Array.isArray(saved?.songs) ? saved.songs : seed.songs.map((song) => ({ ...song }));
  if (!exists || !saved || typeof saved !== "object") storage.write(KEY, { bands, songs });

  const persist = () => storage.write(KEY, { bands, songs });
  const setStatus = (id, message, error = false) => {
    const status = document.querySelector(`#${id}`);
    if (!status) return;
    status.textContent = message;
    status.dataset.kind = error ? "error" : "success";
  };

  function renderBands() {
    bandList.replaceChildren();
    bands.forEach((band, index) => {
      const item = document.createElement("li");
      item.className = "taste-band-card";
      const number = document.createElement("span"); number.className = "taste-band-number"; number.textContent = String(index + 1).padStart(2, "0");
      const link = createLink(`Conhecer as músicas de ${band.name} no Spotify ou YouTube`, band.link, "taste-band-link");
      const name = document.createElement("strong"); name.textContent = band.name;
      const note = document.createElement("small"); note.textContent = "conhecer suas músicas";
      const arrow = document.createElement("span"); arrow.className = "taste-band-arrow"; arrow.setAttribute("aria-hidden", "true"); arrow.textContent = "↗";
      link.append(name, note, arrow);
      const remove = removeButton(`Remover ${band.name}`, () => { bands = bands.filter((entry) => entry.id !== band.id); persist(); renderBands(); });
      item.append(number, link, remove); bandList.append(item);
    });
  }

  function renderSongs() {
    songList.replaceChildren();
    songs.forEach((song) => {
      const item = document.createElement("li"); item.className = "taste-song-card";
      const link = createLink(`Ouvir ${song.title}, de ${song.artist}, no Spotify ou YouTube`, song.link, "taste-song-link");
      const cover = document.createElement("span"); cover.className = "taste-song-cover";
      const ornament = document.createElement("span"); ornament.className = "taste-song-cover-ornament"; ornament.setAttribute("aria-hidden", "true"); ornament.textContent = "♫"; cover.append(ornament);
      if (song.cover) {
        const image = document.createElement("img"); image.src = song.cover; image.alt = `Capa do álbum de ${song.title}`; image.loading = "lazy";
        image.addEventListener("error", () => image.remove(), { once: true }); cover.append(image);
      }
      const copy = document.createElement("span"); copy.className = "taste-song-copy";
      const title = document.createElement("strong"); title.textContent = song.title;
      const artist = document.createElement("small"); artist.textContent = song.artist;
      const listen = document.createElement("span"); listen.className = "taste-song-listen"; listen.innerHTML = 'ouvir <span aria-hidden="true">↗</span>';
      copy.append(title, artist, listen); link.append(cover, copy);
      const remove = removeButton(`Remover ${song.title}`, () => { songs = songs.filter((entry) => entry.id !== song.id); persist(); renderSongs(); });
      item.append(link, remove); songList.append(item);
    });
  }

  bandForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(bandForm);
    const name = String(data.get("name") || "").trim();
    const link = acceptedMusicUrl(String(data.get("link") || "").trim());
    if (!name || !link) { setStatus("taste-band-status", "Use um link válido do Spotify ou YouTube.", true); return; }
    bands.unshift({ id: makeId(), name, link });
    persist(); renderBands(); bandForm.reset();
    setStatus("taste-band-status", `${name} foi adicionada.`);
  });

  songForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(songForm);
    const title = String(data.get("title") || "").trim();
    const artist = String(data.get("artist") || "").trim();
    const link = acceptedMusicUrl(String(data.get("link") || "").trim());
    const cover = String(data.get("cover") || "").trim() ? safeHttpUrl(String(data.get("cover") || "").trim()) : "";
    if (!title || !artist || !link) { setStatus("taste-song-status", "Preencha a música, o artista e um link válido do Spotify ou YouTube.", true); return; }
    if (String(data.get("cover") || "").trim() && !cover) { setStatus("taste-song-status", "O link da capa precisa começar com http:// ou https://.", true); return; }
    songs.unshift({ id: makeId(), title, artist, link, cover });
    persist(); renderSongs(); songForm.reset();
    setStatus("taste-song-status", `${title} foi adicionada.`);
  });

  renderBands();
  renderSongs();
}
