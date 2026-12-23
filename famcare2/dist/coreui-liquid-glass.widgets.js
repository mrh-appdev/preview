/* CoreUI Liquid Glass Kit v4.3.0 — Widget Behaviors */
(() => {
  function initTabs(root = document) {
    root.querySelectorAll(".lg-tabs-bar").forEach((bar) => {
      const tabs = Array.from(bar.querySelectorAll(".lg-tab-btn"));
      const activate = (tab) => {
        tabs.forEach((t) => {
          const selected = t === tab;
          t.setAttribute("aria-selected", String(selected));
          t.tabIndex = selected ? 0 : -1;
          const panelId = t.getAttribute("aria-controls");
          const panel = panelId ? document.getElementById(panelId) : null;
          if (panel) panel.hidden = !selected;
        });
      };
      tabs.forEach((tab, idx) => {
        tab.addEventListener("click", () => activate(tab));
        tab.addEventListener("keydown", (e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); const next = tabs[(idx + 1) % tabs.length]; next.focus(); activate(next); }
          if (e.key === "ArrowLeft") { e.preventDefault(); const prev = tabs[(idx - 1 + tabs.length) % tabs.length]; prev.focus(); activate(prev); }
        });
      });
    });
  }
  function initSortableTables(root = document) {
    root.querySelectorAll(".lg-table[data-sortable]").forEach((table) => {
      const headers = Array.from(table.querySelectorAll("thead th"));
      headers.forEach((th, colIdx) => {
        th.style.cursor = "pointer";
        th.addEventListener("click", () => {
          const tbody = table.querySelector("tbody");
          if (!tbody) return;
          const current = th.getAttribute("aria-sort");
          const dir = current === "ascending" ? "descending" : "ascending";
          headers.forEach((h) => h.removeAttribute("aria-sort"));
          th.setAttribute("aria-sort", dir);
          const rows = Array.from(tbody.querySelectorAll("tr"));
          rows.sort((a, b) => {
            const av = a.children[colIdx]?.textContent?.trim() ?? "";
            const bv = b.children[colIdx]?.textContent?.trim() ?? "";
            const cmp = av.localeCompare(bv, undefined, { numeric: true, sensitivity: "base" });
            return dir === "ascending" ? cmp : -cmp;
          });
          rows.forEach((r) => tbody.appendChild(r));
        });
      });
    });
  }
  function initSplitViews(root = document) {
    root.querySelectorAll(".lg-split-view").forEach((view) => {
      const resizer = view.querySelector(".lg-resizer");
      if (!resizer) return;
      let dragging = false;
      resizer.addEventListener("pointerdown", (e) => { dragging = true; resizer.setPointerCapture(e.pointerId); });
      resizer.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const rect = view.getBoundingClientRect();
        const pct = Math.min(75, Math.max(20, ((e.clientX - rect.left) / rect.width) * 100));
        view.style.setProperty("--split-left", `${pct.toFixed(1)}%`);
      });
      const stop = () => { dragging = false; };
      resizer.addEventListener("pointerup", stop);
      resizer.addEventListener("pointercancel", stop);
    });
  }
  function initEscapeClose() {
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      document.querySelectorAll(".lg-modal-backdrop.is-open, .lg-menu.is-open").forEach((el) => el.classList.remove("is-open"));
    });
  }
  function initAll(root = document) { initTabs(root); initSortableTables(root); initSplitViews(root); initEscapeClose(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => initAll());
  else initAll();
  window.CoreUIKitWidgets = Object.freeze({ initAll, initTabs, initSortableTables, initSplitViews });
})();
