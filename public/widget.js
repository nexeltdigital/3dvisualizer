(() => {
  const script = document.currentScript,
    base = new URL(script.src).origin;
  const panel = document.createElement("iframe");
  panel.src =
    base +
    (script.dataset.company
      ? "/embed/v/" + encodeURIComponent(script.dataset.company) + "?"
      : "/embed/visualizer?") +
    new URLSearchParams({
      product: script.dataset.product || "",
      room: script.dataset.room || "",
    });
  panel.title = "Room visualizer";
  panel.allowFullscreen = true;
  panel.style.cssText = "width:100%;height:85vh;border:0";
  script.after(panel);
  window.addEventListener("message", (event) => {
    if (
      event.origin === base &&
      event.source === panel.contentWindow &&
      event.data?.type === "forma:selection"
    )
      script.dispatchEvent(
        new CustomEvent("selection", { detail: event.data.sku, bubbles: true }),
      );
  });
})();
