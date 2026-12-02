(() => {
  const id = "bkn-standalone-home-med";
  function update() {
    const cell = Array.from(document.querySelectorAll("td.md-cell")).find((node) =>
      node.getClientRects().length && node.textContent.trim().toUpperCase() === "DISCHARGE MEDICATION");
    const button = document.getElementById(id);
    if (!cell) {
      button?.remove();
      return;
    }
    if (button) return;
    const launch = document.createElement("button");
    launch.id = id;
    launch.type = "button";
    launch.textContent = "🏠💊 Home Medication Sheet (BKN)";
    Object.assign(launch.style, {position: "fixed", bottom: "16px", right: "16px",
      zIndex: 1000, padding: "8px 12px", background: "#e8f5e9", color: "#173c2d"});
    launch.addEventListener("click", async () => {
      launch.disabled = true;
      try {
        const result = await chrome.runtime.sendMessage({kind: "launch"});
        if (!result?.ok) throw new Error(result?.error || "Open the IPD discharge encounter.");
      } catch (error) {
        window.alert(error.message);
      } finally {
        launch.disabled = false;
      }
    });
    document.body.append(launch);
  }
  let pending;
  new MutationObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = null; update(); });
  }).observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ["class", "style", "hidden"]});
  update();
})();
