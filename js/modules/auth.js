import { getSupabaseClient, isSupabaseConfigured } from "./supabase-client.js";

const protectedShell = () => [...document.querySelectorAll("body > .site-header, body > .bottom-nav, body > main, body > .site-footer")];

export function initAuth({ onAuthenticated, onSignedOut } = {}) {
  const gate = document.querySelector("#auth-screen");
  const form = document.querySelector("#login-form");
  const status = document.querySelector("#auth-status");
  const setupNote = document.querySelector("#auth-setup-note");
  const submit = document.querySelector("#login-submit");
  const signOut = document.querySelector("#sign-out");
  const accountLabel = document.querySelector("#account-label");
  let client;
  let authSubscription;
  let unlocked = false;
  let authorizingUserId = null;

  const setStatus = (message, kind = "") => {
    status.textContent = message;
    status.dataset.kind = kind;
  };
  const lockShell = () => {
    protectedShell().forEach((element) => element.setAttribute("inert", ""));
    unlocked = false;
    signOut.hidden = true;
    accountLabel.hidden = true;
  };
  const unlockShell = (context) => {
    protectedShell().forEach((element) => element.removeAttribute("inert"));
    gate.hidden = true;
    unlocked = true;
    accountLabel.textContent = context.displayName;
    accountLabel.hidden = false;
    signOut.hidden = false;
    onAuthenticated?.(context);
  };

  async function authorizeUser(user) {
    if (unlocked || authorizingUserId === user.id) return false;
    authorizingUserId = user.id;
    try {
      const { data: access, error: accessError } = await client
        .from("couple_access")
        .select("couple_id, member_slot, display_name")
        .eq("auth_user_id", user.id)
        .maybeSingle();
      if (accessError) {
        setStatus(`Não consegui validar o espaço compartilhado: ${accessError.message}`, "error");
        return false;
      }
      if (!access) {
        setStatus("Digite seu usuário e a senha compartilhada para abrir o cantinho.");
        return false;
      }
      const { data: couple, error: coupleError } = await client.from("couples").select("id, name").eq("id", access.couple_id).maybeSingle();
      if (coupleError || !couple) {
        setStatus(coupleError?.message || "O espaço do casal não foi encontrado.", "error");
        return false;
      }
      const { data: currentSession } = await client.auth.getSession();
      if (currentSession.session?.user.id !== user.id) return false;
      setStatus("");
      unlockShell({
        client,
        user,
        coupleId: couple.id,
        coupleName: couple.name,
        memberSlot: access.member_slot,
        displayName: access.display_name,
      });
      return true;
    } finally {
      authorizingUserId = null;
    }
  }

  async function startAfterWelcome() {
    lockShell();
    gate.hidden = false;
    if (!isSupabaseConfigured()) {
      setStatus("O acesso está bloqueado até a configuração do Supabase.", "pending");
      setupNote.textContent = "Configure o projeto em js/config.js, execute a migração SQL, ative o acesso anônimo e publique a função authorize-couple. Defina COUPLE_ID e COUPLE_SHARED_PASSWORD como segredos da função. O guia supabase/SETUP.md tem os passos.";
      submit.disabled = true;
      return;
    }

    submit.disabled = false;
    setStatus("Conectando ao espaço compartilhado…");
    try {
      client = await getSupabaseClient();
      if (!client) throw new Error("A configuração do projeto está incompleta.");
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session?.user.is_anonymous) await authorizeUser(data.session.user);
      else {
        if (data.session) await client.auth.signOut();
        setStatus("Entre com seu usuário e a senha compartilhada.");
      }
      authSubscription = client.auth.onAuthStateChange((event) => {
        if (event === "SIGNED_OUT") {
          lockShell();
          gate.hidden = false;
          setStatus("Você saiu do espaço compartilhado.");
          onSignedOut?.();
        }
      }).data.subscription;
    } catch (error) {
      setStatus(`Não foi possível conectar: ${error.message}`, "error");
    }
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!client) return;
    const data = new FormData(form);
    const username = String(data.get("username") || "").trim();
    const password = String(data.get("password") || "");
    if (!username || !password) return;
    submit.disabled = true;
    setStatus("Conferindo seu acesso…");
    try {
      let { data: sessionData, error: sessionError } = await client.auth.getSession();
      if (sessionError) throw sessionError;
      if (!sessionData.session?.user.is_anonymous) {
        if (sessionData.session) await client.auth.signOut();
        const anonymousResult = await client.auth.signInAnonymously();
        if (anonymousResult.error) throw anonymousResult.error;
        sessionData = { session: anonymousResult.data.session };
      }
      const { error: accessError } = await client.functions.invoke("authorize-couple", {
        body: { username, password },
      });
      if (accessError) {
        const response = accessError.context;
        const message = response?.json ? (await response.json().catch(() => null))?.error : null;
        setStatus(message || "Não consegui liberar o acesso. Confira o usuário e a senha.", "error");
        return;
      }
      await authorizeUser(sessionData.session.user);
      form.reset();
    } catch (error) {
      setStatus(`Não foi possível entrar: ${error.message}`, "error");
    } finally {
      submit.disabled = false;
    }
  });

  signOut.addEventListener("click", async () => {
    if (!client) return;
    signOut.disabled = true;
    const { error } = await client.auth.signOut();
    signOut.disabled = false;
    if (error) setStatus(`Não consegui encerrar a sessão: ${error.message}`, "error");
  });

  return { startAfterWelcome, getClient: () => client, dispose: () => authSubscription?.unsubscribe() };
}
