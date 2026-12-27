export function initWelcome(musicPlayer) {
  const screen = document.querySelector("#welcome-screen");
  const button = document.querySelector("#welcome-enter");
  if (!screen || !button) return;

  button.addEventListener("click", () => {
    button.disabled = true;
    // The first visitor gesture is the only place browsers allow audio to start.
    musicPlayer.startFromWelcome();
    document.body.classList.add("welcome-leaving");
    window.setTimeout(() => {
      document.querySelectorAll(".site-header, .bottom-nav, main, .site-footer").forEach((element) => element.removeAttribute("inert"));
      document.body.classList.remove("welcome-pending", "welcome-leaving");
      document.body.classList.add("welcome-done");
      screen.setAttribute("aria-hidden", "true");
      document.querySelector("#inicio h1")?.focus({ preventScroll: true });
    }, 650);
  });
}
