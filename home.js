const wire = document.querySelector("#wire");
const motion = document.querySelector("#motion");

if (wire.querySelector("canvas")) {
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let pausedByUser = false;

  function syncMotion() {
    wire.toggleAttribute("paused", pausedByUser || reducedMotion.matches);
    motion.hidden = reducedMotion.matches;
    motion.querySelector("span").textContent = pausedByUser ? "播放动效" : "暂停动效";
  }

  motion.addEventListener("click", () => {
    pausedByUser = !pausedByUser;
    syncMotion();
  });
  reducedMotion.addEventListener("change", syncMotion);
  syncMotion();
}

const sections = document.querySelectorAll('.signal-nav a[href^="#"]');

function markCurrentSection() {
  const current = location.hash || "#top";
  for (const link of sections) {
    if (link.hash === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

window.addEventListener("hashchange", markCurrentSection);
markCurrentSection();
