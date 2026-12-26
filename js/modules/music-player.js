const DEFAULT_TRACK = {
  id: "default-those-eyes",
  title: "Those Eyes",
  artist: "New West",
  src: "assets/audio/New West - Those Eyes (Tradução_ Legendado).mp3",
  isDefault: true,
};
const DATABASE = "nosso-cantinho-music";
const STORE = "tracks";
const SETTINGS_KEY = "nosso-cantinho:music-settings:v1";

function readSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
    return {
      openingId: saved.openingId || DEFAULT_TRACK.id,
      volume: saved.volumeSet === true && Number.isFinite(Number(saved.volume)) ? Math.min(1, Math.max(0, Number(saved.volume))) : 0.5,
      volumeSet: true,
      shouldPlay: saved.shouldPlay !== false,
      muted: saved.muted === true,
      defaultRemoved: saved.defaultRemoved === true,
    };
  } catch {
    return { openingId: DEFAULT_TRACK.id, volume: 0.5, volumeSet: true, shouldPlay: true, muted: false, defaultRemoved: false };
  }
}

function openMusicDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("Este navegador não oferece armazenamento de áudio local.")); return; }
    const request = window.indexedDB.open(DATABASE, 1);
    request.addEventListener("upgradeneeded", () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE, { keyPath: "id" });
    });
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error || new Error("Não foi possível abrir a biblioteca local.")), { once: true });
  });
}

function databaseRequest(database, mode, operation) {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = operation(transaction.objectStore(STORE));
    request.addEventListener("success", () => resolve(request.result), { once: true });
    request.addEventListener("error", () => reject(request.error || new Error("Não foi possível acessar a biblioteca.")), { once: true });
    transaction.addEventListener("abort", () => reject(transaction.error || new Error("A biblioteca local não concluiu a operação.")), { once: true });
  });
}

function readableError(error) {
  if (error?.name === "QuotaExceededError") return "O navegador está sem espaço para guardar esta música.";
  return error?.message || "Não foi possível guardar a música neste navegador.";
}

export function initMusicPlayer() {
  const audio = document.querySelector("#background-audio");
  const player = document.querySelector("#music-player");
  const playButton = document.querySelector("#music-play-button");
  const nextButton = document.querySelector("#music-next-button");
  const muteButton = document.querySelector("#music-mute-button");
  const volumeInput = document.querySelector("#music-volume");
  const status = document.querySelector("#music-status");
  const titleOutput = document.querySelector("#music-track-title");
  const artistOutput = document.querySelector("#music-track-artist");
  const uploadForm = document.querySelector("#music-upload-form");
  const libraryList = document.querySelector("#music-library-list");
  const libraryStatus = document.querySelector("#music-library-status");
  if (!audio || !player || !playButton || !nextButton || !muteButton || !volumeInput || !status) return { play: async () => false, startFromWelcome: async () => false };

  const settings = readSettings();
  const uploadedTracks = [];
  let database;
  let currentId = settings.openingId;
  let objectUrl = "";
  let isPlaying = false;
  let loadFailed = false;

  const saveSettings = () => {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Playback still works for this visit. */ }
  };
  saveSettings();
  const tracks = () => [
    ...(!settings.defaultRemoved ? [DEFAULT_TRACK] : []),
    ...uploadedTracks,
  ];
  const currentTrack = () => tracks().find((track) => track.id === currentId) || tracks()[0] || null;

  function updateControls() {
    playButton.setAttribute("aria-pressed", String(isPlaying));
    playButton.setAttribute("aria-label", isPlaying ? "Pausar música" : "Tocar música");
    playButton.firstElementChild.textContent = isPlaying ? "Ⅱ" : "▶";
    muteButton.setAttribute("aria-pressed", String(settings.muted));
    muteButton.setAttribute("aria-label", settings.muted ? "Ativar som" : "Silenciar música");
    muteButton.textContent = settings.muted ? "♪̸" : "♫";
    nextButton.disabled = tracks().length < 2;
    player.classList.toggle("is-playing", isPlaying && !settings.muted);
  }

  function renderLibrary() {
    if (!libraryList) return;
    libraryList.replaceChildren();
    const currentTracks = tracks();
    if (!currentTracks.length) {
      const empty = document.createElement("li");
      empty.className = "music-library-empty";
      empty.textContent = "A biblioteca está vazia. Envie uma música para começar.";
      libraryList.append(empty);
      return;
    }
    currentTracks.forEach((track) => {
      const item = document.createElement("li");
      item.className = `music-library-item${track.id === currentId ? " is-current" : ""}`;
      const info = document.createElement("div");
      info.className = "music-library-info";
      const name = document.createElement("strong"); name.textContent = track.title;
      const artist = document.createElement("span"); artist.textContent = `${track.artist}${track.id === settings.openingId ? " · abertura" : ""}`;
      info.append(name, artist);
      const actions = document.createElement("div"); actions.className = "music-library-actions";
      const select = document.createElement("button"); select.type = "button"; select.className = "music-library-action"; select.textContent = track.id === currentId ? "selecionada" : "tocar"; select.disabled = track.id === currentId;
      select.setAttribute("aria-label", `Tocar ${track.title}`);
      select.addEventListener("click", async () => { await selectTrack(track.id); await play(); });
      const opening = document.createElement("button"); opening.type = "button"; opening.className = "music-library-action"; opening.textContent = track.id === settings.openingId ? "abertura ✓" : "usar na abertura";
      opening.setAttribute("aria-label", `Definir ${track.title} como música de abertura`);
      opening.addEventListener("click", () => {
        settings.openingId = track.id;
        saveSettings();
        loadTrack(track);
        renderLibrary();
        setStatus(`“${track.title}” será a música de abertura.`, false);
      });
      const remove = document.createElement("button"); remove.type = "button"; remove.className = "music-library-action is-remove"; remove.textContent = "remover";
      remove.setAttribute("aria-label", `Remover ${track.title}`);
      remove.addEventListener("click", () => removeTrack(track));
      actions.append(select, opening, remove);
      item.append(info, actions); libraryList.append(item);
    });
  }

  function setStatus(message, failed = false) {
    status.textContent = message;
    status.dataset.state = failed ? "error" : "ready";
  }

  function loadTrack(track) {
    if (!track) {
      audio.removeAttribute("src"); audio.load();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = ""; currentId = ""; loadFailed = true; isPlaying = false;
      titleOutput.textContent = "Nenhuma música selecionada"; artistOutput.textContent = "Envie uma faixa para começar";
      setStatus("biblioteca vazia", true); updateControls(); return;
    }
    if (track.id === currentId && audio.src) return;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = track.blob ? URL.createObjectURL(track.blob) : "";
    currentId = track.id;
    const source = objectUrl || track.src;
    audio.pause(); isPlaying = false;
    audio.src = source;
    audio.load();
    loadFailed = false;
    titleOutput.textContent = track.title;
    artistOutput.textContent = track.artist;
    setStatus(track.isDefault ? "arquivo local · Those Eyes" : "pronta para tocar");
    updateControls();
  }

  async function selectTrack(trackId) {
    const track = tracks().find((item) => item.id === trackId);
    if (!track) return false;
    loadTrack(track);
    saveSettings();
    renderLibrary();
    return true;
  }

  async function play() {
    const track = currentTrack();
    if (!track) { setStatus("envie uma música para começar", true); return false; }
    if (currentId !== track.id || !audio.src) loadTrack(track);
    settings.shouldPlay = true;
    saveSettings();
    audio.volume = settings.muted ? 0 : settings.volume;
    try {
      await audio.play();
      isPlaying = true; loadFailed = false;
      setStatus("tocando para nós"); updateControls();
      return true;
    } catch (error) {
      isPlaying = false; loadFailed = true;
      setStatus(error?.name === "NotAllowedError" ? "toque em reproduzir para liberar o áudio" : "adicione o arquivo de áudio para tocar", true);
      updateControls();
      return false;
    }
  }

  function pause() {
    audio.pause();
    isPlaying = false; settings.shouldPlay = false; saveSettings();
    setStatus("música pausada"); updateControls();
  }

  async function nextTrack() {
    const list = tracks();
    if (list.length < 2) return false;
    const index = Math.max(0, list.findIndex((track) => track.id === currentId));
    const next = list[(index + 1) % list.length];
    await selectTrack(next.id);
    return play();
  }

  async function removeTrack(track) {
    if (track.isDefault) {
      settings.defaultRemoved = true;
    } else {
      if (!database) { setStatus("biblioteca local indisponível", true); return; }
      try {
        await databaseRequest(database, "readwrite", (store) => store.delete(track.id));
        const index = uploadedTracks.findIndex((item) => item.id === track.id);
        if (index >= 0) uploadedTracks.splice(index, 1);
      } catch (error) { if (libraryStatus) libraryStatus.textContent = readableError(error); return; }
    }
    if (settings.openingId === track.id) settings.openingId = tracks()[0]?.id || "";
    if (currentId === track.id) {
      audio.pause(); isPlaying = false;
      loadTrack(tracks().find((item) => item.id === settings.openingId) || tracks()[0] || null);
    }
    saveSettings(); renderLibrary(); updateControls();
    if (libraryStatus) libraryStatus.textContent = `“${track.title}” foi removida da biblioteca deste navegador.`;
  }

  playButton.addEventListener("click", () => (isPlaying ? pause() : play()));
  nextButton.addEventListener("click", nextTrack);
  muteButton.addEventListener("click", () => {
    settings.muted = !settings.muted;
    audio.volume = settings.muted ? 0 : settings.volume;
    saveSettings(); updateControls();
  });
  volumeInput.value = String(settings.volume);
  audio.volume = settings.muted ? 0 : settings.volume;
  volumeInput.addEventListener("input", () => {
    settings.volume = Number(volumeInput.value);
    audio.volume = settings.muted ? 0 : settings.volume;
    saveSettings();
  });
  audio.addEventListener("playing", () => { isPlaying = true; updateControls(); });
  audio.addEventListener("pause", () => { isPlaying = false; updateControls(); });
  audio.addEventListener("ended", () => { isPlaying = false; if (tracks().length > 1) nextTrack(); else { setStatus("a música terminou", false); updateControls(); } });
  audio.addEventListener("error", () => {
    if (currentTrack()?.isDefault) setStatus("não foi possível abrir o arquivo de Those Eyes", true);
    else if (loadFailed) setStatus("não foi possível abrir este arquivo de áudio", true);
    isPlaying = false; updateControls();
  });

  uploadForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(uploadForm);
    const file = data.get("audio");
    if (!(file instanceof File) || !file.size) { if (libraryStatus) libraryStatus.textContent = "Escolha um arquivo de áudio."; return; }
    const accepted = file.type.startsWith("audio/") || /\.(mp3|m4a|ogg|wav|aac|flac)$/i.test(file.name);
    if (!accepted) { if (libraryStatus) libraryStatus.textContent = "Escolha um arquivo de áudio compatível."; return; }
    if (file.size > 100 * 1024 * 1024) { if (libraryStatus) libraryStatus.textContent = "O arquivo precisa ter até 100 MB."; return; }
    if (!database) { if (libraryStatus) libraryStatus.textContent = "O armazenamento de áudio não está disponível neste navegador. Abra o site por um servidor local (Live Server) e tente novamente."; return; }
    const track = { id: window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`, title: String(data.get("title") || "").trim(), artist: String(data.get("artist") || "").trim(), blob: file, createdAt: new Date().toISOString() };
    if (!track.title || !track.artist) return;
    try {
      await databaseRequest(database, "readwrite", (store) => store.put(track));
      uploadedTracks.push(track);
      if (data.get("opening")) settings.openingId = track.id;
      settings.shouldPlay = false; saveSettings();
      loadTrack(track); renderLibrary(); uploadForm.reset();
      if (libraryStatus) libraryStatus.textContent = `“${track.title}” foi guardada neste navegador e está pronta para tocar.`;
    } catch (error) { if (libraryStatus) libraryStatus.textContent = readableError(error); }
  });

  async function loadLibrary() {
    try {
      database = await openMusicDatabase();
      const saved = await databaseRequest(database, "readonly", (store) => store.getAll());
      uploadedTracks.push(...saved.map((track) => ({ ...track, isDefault: false })));
    } catch (error) {
      if (libraryStatus) libraryStatus.textContent = `${readableError(error)} Envie música usando Live Server.`;
    }
    const available = tracks();
    if (!available.some((track) => track.id === settings.openingId)) settings.openingId = available[0]?.id || "";
    currentId = settings.openingId;
    loadTrack(currentTrack());
    renderLibrary();
    updateControls();
  }

  void loadLibrary();
  return {
    play,
    pause,
    startFromWelcome: () => settings.shouldPlay ? play() : Promise.resolve(false),
  };
}
