import { storage } from "../storage.js";
import { setStatus } from "./common.js";

const SONGS_KEY = "nosso-cantinho:songs:v1";
const PLANS_KEY = "nosso-cantinho:plans:v1";
const LETTER_KEY = "nosso-cantinho:letter:v1";
const IMPORT_KEY = "nosso-cantinho:shared-import:v1";

export function initLocalImport({ client, coupleId, user }) {
  const panel = document.querySelector("#local-import");
  const summary = document.querySelector("#local-import-summary");
  const action = document.querySelector("#local-import-button");
  const status = document.querySelector("#local-import-status");
  if (!panel || !summary || !action) return { dispose() {} };

  const savedSongs = storage.read(SONGS_KEY);
  const savedPlans = storage.read(PLANS_KEY);
  const songs = (Array.isArray(savedSongs) ? savedSongs : []).filter((item) => item && typeof item.title === "string" && item.title.trim());
  const plans = (Array.isArray(savedPlans) ? savedPlans : []).filter((item) => item && typeof item.title === "string" && item.title.trim());
  const letter = storage.read(LETTER_KEY, "");
  const content = typeof letter === "string" ? letter.trim() : "";
  let imported = {};
  try { imported = JSON.parse(window.localStorage.getItem(IMPORT_KEY) || "{}"); } catch { imported = {}; }

  const pendingSongsAndPlans = !imported.plans && (songs.length + plans.length > 0);
  const pendingLetter = !imported.letter && Boolean(content);
  if (!pendingSongsAndPlans && !pendingLetter) return { dispose() {} };
  panel.hidden = false;
  const details = [];
  if (pendingSongsAndPlans) details.push(`${songs.length + plans.length} música(s) e plano(s)`);
  if (pendingLetter) details.push("1 carta escrita por você");
  summary.textContent = `Encontramos ${details.join(" e ")} guardado(s) neste navegador. A cópia vai para o espaço compartilhado; os originais continuam salvos aqui. Fotos antigas não entram porque eram prévias temporárias.`;

  action.addEventListener("click", async () => {
    if (!window.confirm("Copiar esses conteúdos para o espaço compartilhado do casal? Os dados locais originais serão mantidos neste aparelho.")) return;
    action.disabled = true;
    try {
      if (pendingSongsAndPlans) {
        const records = [
          ...songs.map((song) => ({
            couple_id: coupleId,
            created_by: user.id,
            title: song.title.trim(),
            category: "Música",
            details: [song.artist, song.url].filter(Boolean).join(" · "),
          })),
          ...plans.map((plan) => ({
            couple_id: coupleId,
            created_by: user.id,
            title: plan.title.trim(),
            category: plan.category || "Sonho",
            details: "",
            is_done: Boolean(plan.done),
            done_at: plan.done ? new Date().toISOString() : null,
            done_by: plan.done ? user.id : null,
          })),
        ];
        const { error } = await client.from("plans").insert(records);
        if (error) throw error;
        imported.plans = true;
        window.localStorage.setItem(IMPORT_KEY, JSON.stringify(imported));
      }
      if (pendingLetter) {
        const { error } = await client.from("letters").insert({
          couple_id: coupleId,
          created_by: user.id,
          title: "Nossa carta",
          body: content,
        });
        if (error) throw error;
        imported.letter = true;
        window.localStorage.setItem(IMPORT_KEY, JSON.stringify(imported));
      }
      setStatus(status, "Conteúdo copiado. Os dados originais seguem neste aparelho.", "success");
      action.hidden = true;
      window.setTimeout(() => { panel.hidden = true; }, 2200);
    } catch (error) {
      setStatus(status, `A cópia não terminou: ${error.message}. O conteúdo local foi preservado.`, "error");
      action.disabled = false;
    }
  });
  return { dispose() {} };
}
