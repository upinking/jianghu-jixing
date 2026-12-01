/* 门派钮叠在原地图之上，使用原图投影和视口，缩放时保持点击区域大小。 */
window.createWuxiaSectLayer = function () {
  "use strict";

  const data = window.WuxiaSectData;
  const books = new Map(window.WuxiaData.books.map(book => [book.id, book.title]));
  const kindLabel = { landmark: "地标参照", schematic: "区域示意", activity: "剧情活动点" };
  const toggle = document.getElementById("chk-wuxia-sects");
  if (new URLSearchParams(window.location.search).get("sect") === "1") toggle.checked = true;
  const status = document.getElementById("wuxia-sect-status");
  const empty = document.getElementById("wuxia-sect-empty");
  const layer = document.getElementById("wuxia-sect-layer");
  const card = document.getElementById("wuxia-sect-card");
  const cardContent = document.getElementById("wuxia-sect-card-content");
  const closeButton = document.getElementById("wuxia-sect-close");
  const stage = layer.parentElement;
  let app;
  let bookFilter;
  let bounds = { width: 0, height: 0 };
  let active = [];
  let pins = new Map();
  let selected = [];
  let returnFocus;

  function append(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function showCard(entries) {
    selected = entries.map(entry => entry.sect.id);
    cardContent.replaceChildren();
    for (const { sect, bookIds } of entries) {
      const section = document.createElement("div");
      section.className = "wuxia-sect-entry";
      append(section, "h3", sect.name);
      append(section, "p", `${kindLabel[sect.kind]} · ${sect.site}`, "wuxia-sect-place");
      append(section, "p", sect.evidence);
      append(section, "p", bookIds.map(id => `《${books.get(id)}》`).join(" "), "wuxia-sect-source");
      cardContent.append(section);
    }
    card.hidden = false;
  }

  function closeCard(restoreFocus = false) {
    selected = [];
    card.hidden = true;
    if (restoreFocus && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    returnFocus = null;
    for (const button of pins.values()) button.setAttribute("aria-expanded", "false");
  }

  function keepMapShortcutsLocal(event) {
    if (event.key === " " || event.key === "Enter") event.stopPropagation();
    if (event.key === "Escape" && !card.hidden) {
      event.preventDefault();
      event.stopPropagation();
      closeCard(true);
    }
  }

  function createPin(group) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "wuxia-sect-pin";
    button.dataset.kind = group.members.length > 1 ? "group" : group.members[0].sect.kind;
    const names = group.members.map(entry => entry.sect.name);
    const ids = group.members.map(entry => entry.sect.id);
    button.dataset.sects = ids.join(" ");
    button.title = names.join("、");
    button.setAttribute("aria-label", `查看门派：${button.title}`);
    button.setAttribute("aria-controls", card.id);
    append(button, "span", "", "wuxia-sect-symbol").setAttribute("aria-hidden", "true");
    const label = names.length === 1 ? names[0] : `${names[0]} +${names.length - 1}`;
    append(button, "span", label, "wuxia-sect-pin-label").setAttribute("aria-hidden", "true");
    button.addEventListener("keydown", keepMapShortcutsLocal);
    button.addEventListener("click", () => {
      app.stopAutoplay();
      app.hoverTip.classList.add("is-hidden");
      showCard(active.filter(entry => ids.includes(entry.sect.id)));
      returnFocus = button;
      paint();
      closeButton.focus({ preventScroll: true });
    });
    layer.append(button);
    return button;
  }

  function paint() {
    if (!toggle.checked || !app?.camera) return;
    const { width, height } = bounds;
    if (!width || !height) return;
    const camera = app.camera;
    const scale = Math.min(width / camera.w, height / camera.h);
    const offsetX = (width - camera.w * scale) / 2;
    const offsetY = (height - camera.h * scale) / 2;
    const groups = [];
    for (const entry of active) {
      const x = (entry.x - camera.x) * scale + offsetX;
      const y = (entry.y - camera.y) * scale + offsetY;
      if (x < 12 || x > width - 12 || y < 28 || y > height - 8) continue;
      const group = groups.find(other => Math.hypot(other.x - x, other.y - y) < 26);
      if (group) group.members.push(entry);
      else groups.push({ x, y, members: [entry] });
    }
    const liveKeys = new Set();
    const labels = [];
    for (const group of groups) {
      const key = group.members.map(entry => entry.sect.id).join("|");
      liveKeys.add(key);
      const button = pins.get(key) || createPin(group);
      pins.set(key, button);
      button.style.translate = `${group.x.toFixed(1)}px ${group.y.toFixed(1)}px`;
      const isSelected = group.members.some(entry => selected.includes(entry.sect.id));
      button.setAttribute("aria-expanded", String(isSelected));

      // Flip labels that would clip at the right edge and give nearby labels breathing room.
      const labelSize = button.lastElementChild.textContent.length * 11 + 11;
      const left = group.x + 15 + labelSize > width;
      const labelX = left ? group.x - labelSize - 11 : group.x + 11;
      const fits = labelX >= 0 && labels.every(other =>
        Math.abs(other.y - group.y) >= 21 || labelX + labelSize <= other.left || labelX >= other.right
      );
      button.classList.toggle("label-left", left);
      button.classList.toggle("label-collides", !fits);
      if (fits) labels.push({ left: labelX, right: labelX + labelSize, y: group.y });
    }
    for (const [key, button] of pins) {
      if (!liveKeys.has(key)) {
        button.remove();
        pins.delete(key);
      }
    }
  }

  function sync(currentApp = app, filter = bookFilter) {
    app = currentApp;
    bookFilter = filter;
    if (!app) return;
    const enabled = toggle.checked;
    layer.hidden = !enabled;
    status.hidden = !enabled;
    if (!enabled) {
      empty.hidden = true;
      closeCard();
      return;
    }
    const year = app.year;
    active = data.flatMap(sect => {
      const bookIds = Object.keys(sect.periods).filter(id =>
        (bookFilter === "all" || bookFilter === id) &&
        sect.periods[id].some(([from, to]) => from <= year && year <= to)
      );
      if (!bookIds.length) return [];
      const [x, y] = app.projector.toScreen(...sect.coord);
      return [{ sect, bookIds, x, y }];
    });
    status.textContent = active.length
      ? `当前 ${active.length} 处 · ◆ 地标参照 · ◇ 区域示意 · ▫ 活动地点`
      : "所选年份暂无可标注的门派地点";
    empty.hidden = active.length > 0;
    if (!active.length) {
      layer.replaceChildren();
      pins.clear();
    }

    const previousSelection = active.filter(entry => selected.includes(entry.sect.id));
    if (previousSelection.length) showCard(previousSelection);
    else closeCard();
    paint();
  }

  toggle.addEventListener("change", () => {
    sync();
    app?._scheduleUrlSync();
  });
  closeButton.addEventListener("click", () => closeCard(true));
  card.addEventListener("keydown", keepMapShortcutsLocal);
  new ResizeObserver(([entry]) => {
    bounds = entry.contentRect;
    paint();
  }).observe(stage);

  return { sync, paint };
};
