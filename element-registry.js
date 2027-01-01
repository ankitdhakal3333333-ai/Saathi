/* Saathi Unified Element Registry — Number ID only (No x,y exposed) */
(function (global) {
  const elementRegistry = new Map();
  let nextId = 1;
  let snapshotVersion = 0;
  let updatedAt = 0;

  function centerOf(b) {
    if (!b) return null;
    const x1 = Math.min(b[0], b[2]), y1 = Math.min(b[1], b[3]);
    const x2 = Math.max(b[0], b[2]), y2 = Math.max(b[1], b[3]);
    return [Math.round((x1 + x2) / 2), Math.round((y1 + y2) / 2)];
  }

  function overlap(a, b) {
    const ix1 = Math.max(a[0], b[0]), iy1 = Math.max(a[1], b[1]);
    const ix2 = Math.min(a[2], b[2]), iy2 = Math.min(a[3], b[3]);
    if (ix2 <= ix1 || iy2 <= iy1) return 0;
    const inter = (ix2 - ix1) * (iy2 - iy1);
    const areaA = Math.max(1, (a[2] - a[0]) * (a[3] - a[1]));
    const areaB = Math.max(1, (b[2] - b[0]) * (b[3] - b[1]));
    return inter / Math.min(areaA, areaB);
  }

  function registerElements(elements = []) {
    elementRegistry.clear();
    nextId = 1;
    snapshotVersion++;
    updatedAt = Date.now();

    const merged = [];
    for (const el of elements) {
      const b = el.bounds || el.bbox;
      if (!b || b.length < 4) continue;
      merged.push({
        id: nextId++,
        source: el.source || "ui",
        text: (el.text || el.label || "").toString().trim(),
        cls: el.cls || el.className || el.resourceId || "",
        bounds: b,
        center: centerOf(b),
        confidence: el.confidence ?? 1,
        clickable: !!el.clickable,
        editable: !!el.editable,
        meta: el.meta || {}
      });
    }

    const uiBoxes = merged.filter(e => e.source === "ui").map(e => e.bounds);
    const finalList = [];
    for (const item of merged) {
      if (item.source !== "ui" && uiBoxes.length) {
        const dup = uiBoxes.some(ub => overlap(ub, item.bounds) > 0.65);
        if (dup) continue;
      }
      finalList.push(item);
    }

    finalList.forEach((item, idx) => {
      item.id = idx + 1;
      elementRegistry.set(item.id, item);
    });
    nextId = finalList.length + 1;
    return finalList;
  }

  function getElement(id) { return elementRegistry.get(Number(id)); }
  function listElements() { return Array.from(elementRegistry.values()); }

  function buildPromptList() {
    if (!elementRegistry.size) return "(no elements — take screenshot / dump UI first)";
    return listElements().map(e => {
      const tag = e.source !== "ui" ? `(${e.source})` : "";
      const label = e.text ? ` "${e.text.slice(0, 40)}"` : "";
      const cls = e.cls ? `[${e.cls.slice(-25)}]` : "";
      const conf = e.source !== "ui" ? ` c=${e.confidence.toFixed(2)}` : "";
      return `#${e.id}${tag}${cls}${label}${conf}`;
    }).join("\n");
  }

  function getSnapshot() {
    return { version: snapshotVersion, updatedAt, count: elementRegistry.size };
  }

  global.SaathiRegistry = {
    registerElements, getElement, listElements,
    buildPromptList, getSnapshot,
    clear: () => { elementRegistry.clear(); nextId = 1; }
  };

  if (typeof module !== "undefined" && module.exports) module.exports = global.SaathiRegistry;
})(typeof window !== "undefined" ? window : globalThis);
