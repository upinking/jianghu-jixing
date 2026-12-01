/* 武侠剧情与江山时序原版控制器的连接。底图快照和投影仍由原控制器负责。 */
(() => {
  "use strict";

  const { books, events, timelineSource } = window.WuxiaData;
  const dynasties = window.DYNASTY_DATA;
  const initialEvent = events.find(event => event.id === "ox-village") || events[0];
  const firstMapYear = dynasties[0].fromYear;
  const earlyKey = "spring-autumn";
  const bookById = new Map(books.map(book => [book.id, book]));
  const plot = events.map(event => ({
    year: event.year,
    headline: event.title,
    site: event.place,
    coord: Number.isFinite(event.lon) && Number.isFinite(event.lat) ? [event.lon, event.lat] : undefined,
    event
  }));
  const plotById = new Map(plot.map(milestone => [milestone.event.id, milestone]));
  const firstPlotYear = plot[0].year;
  if (firstPlotYear < firstMapYear) {
    dynasties.unshift({
      key: earlyKey,
      title: "春秋",
      badge: "春秋",
      fromYear: firstPlotYear,
      toYear: firstMapYear - 1,
      focusYear: firstPlotYear,
      tint: "#89745c",
      seat: "暂无政区资料",
      summary: "江山时序的疆域和政区覆盖始于公元前403年。",
      phases: [],
      settlements: []
    });
    window.ATLAS_SNAPSHOTS["s_" + earlyKey] = {
      polities: [], prefectures: [], regions: [], note: "", caption: ""
    };
  }

  let bookFilter = "all";
  let visiblePlot;
  const sectLayer = window.createWuxiaSectLayer();
  function dynastyAt(year) {
    return dynasties.findLast(dynasty => dynasty.fromYear <= year) || dynasties[0];
  }

  function assignMilestones() {
    visiblePlot = bookFilter === "all" ? plot : plot.filter(m => m.event.book === bookFilter);
    for (const dynasty of dynasties) dynasty.milestones = [];
    for (const milestone of visiblePlot) dynastyAt(milestone.year).milestones.push(milestone);
  }
  assignMilestones();

  const prototype = window.HistoricalAtlasController.prototype;
  const base = Object.fromEntries([
    "jumpToYear", "_applyCamera", "_ensureDynastySnapshots",
    "_linkedBootYear", "_urlStateParams", "_renderChroniclePane", "_renderMilestones", "_highlightCurrentMilestone",
    "_syncAutoMilestoneBalloon", "_updateMobileChronicleBtn",
    "_renderGhostDiff", "_currentTimelineEraLabel", "_eventEraLabel",
    "openMilestoneBalloon", "stepTimelineNode", "startAutoplay", "_autoplayTick", "applyLocale",
    "_queryQuickSearch", "_selectSearchResult"
  ].map(method => [method, prototype[method]]));

  function setText(parent, tag, text, className) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (className) node.className = className;
    parent.append(node);
    return node;
  }

  function eventDate(event) {
    return event.dateLabel || (event.year < 0 ? `约公元前${-event.year}年` : `约${event.year}年`);
  }

  function selectedMilestone(app, dynasty) {
    const milestones = dynasty.milestones;
    return milestones[app._activeMilestoneIndex(dynasty)];
  }

  function syncDetail(app, dynasty) {
    const detail = app._id("wuxia-event-detail");
    const coverage = app._id("wuxia-coverage-notice");
    coverage.hidden = dynasty.key !== earlyKey || Boolean(app.activePolity);
    const milestone = !app.activePolity && selectedMilestone(app, dynasty);
    if (!milestone) {
      detail.hidden = true;
      return;
    }

    const event = milestone.event;
    detail.hidden = false;
    if (detail.dataset.eventId === event.id) return;
    detail.dataset.eventId = event.id;
    detail.replaceChildren();
    setText(detail, "p", `《${bookById.get(event.book).title}》 · ${eventDate(event)}`, "wuxia-event-meta");
    setText(detail, "h4", event.title);
    const status = { approx: "位置推定", fictional: "虚构地点示意" }[event.precision];
    const location = [event.place || "地点待考", milestone.coord ? status : "未在地图标定"].filter(Boolean);
    if (milestone.coord) {
      const [x, y] = app.projector.toScreen(...milestone.coord);
      if (x < -80 || x > 1080 || y < -40 || y > 740) location.push("超出原图地形覆盖");
    }
    setText(detail, "p", location.join(" · "), "wuxia-event-meta");
    setText(detail, "p", event.summary);
    if (event.source) setText(detail, "p", `原著线索 · ${event.source}`, "wuxia-event-source");
    if (event.reference) {
      const source = setText(detail, "p", "年代参考 · ", "wuxia-event-source");
      const link = setText(source, "a", timelineSource.title);
      link.href = timelineSource.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }

  function chooseEvent(app, milestone) {
    app.selectedWuxiaId = milestone.event.id;
    if (app.year !== milestone.year) app.jumpToYear(milestone.year);
    const dynasty = dynastyAt(milestone.year);
    app.openMilestoneBalloon(dynasty, milestone, { fromStep: true });
    if (milestone.coord) app._panToward(...milestone.coord);
  }

  function nextEvent(app, direction) {
    const dynasty = app.dynasties[app.dynastyIdx];
    const current = selectedMilestone(app, dynasty);
    const index = visiblePlot.indexOf(current);
    if (index >= 0) return visiblePlot[index + direction];
    return direction > 0
      ? visiblePlot.find(milestone => milestone.year > app.year)
      : visiblePlot.findLast(milestone => milestone.year < app.year);
  }

  function initFilter(app) {
    const select = app._id("wuxia-book-filter");
    if (select.options.length) return;
    select.add(new Option("全部作品", "all"));
    for (const book of books) select.add(new Option(book.title, book.id));
    select.addEventListener("change", () => {
      app.stopAutoplay();
      const old = app.selectedWuxiaId;
      bookFilter = select.value;
      assignMilestones();
      app._timelineStepYears = null;
      app._autoplayStopList = null;
      app.dismissedCalloutIds.clear();
      app.closeMilestoneBalloon();
      if (app.activePolity) app.closePolity();
      const dynasty = app.dynasties[app.dynastyIdx];
      const target = visiblePlot.find(m => m.event.id === old) ||
        visiblePlot.find(m => m.year === app.year) ||
        (bookFilter === "all" ? null : visiblePlot[0]);
      app._renderMilestones(dynasty);
      app._renderChroniclePane(dynasty);
      if (target) chooseEvent(app, target);
      sectLayer.sync(app, bookFilter);
    });
  }

  prototype.jumpToYear = function (year) {
    const result = base.jumpToYear.call(this, year);
    sectLayer.sync(this, bookFilter);
    return result;
  };

  prototype._applyCamera = function (forceTypography) {
    base._applyCamera.call(this, forceTypography);
    sectLayer.paint();
  };

  prototype._ensureDynastySnapshots = function (key, snapshot) {
    if (key === earlyKey) return Promise.resolve(this.snapshots);
    return base._ensureDynastySnapshots.call(this, key, snapshot);
  };

  prototype._linkedBootYear = function () {
    const id = new URLSearchParams(location.search).get("plot");
    const milestone = plotById.get(id);
    if (milestone) {
      this.selectedWuxiaId = id;
      return milestone.year;
    }
    const year = base._linkedBootYear.call(this);
    if (year === null) this.selectedWuxiaId = initialEvent.id;
    return year ?? initialEvent.year;
  };

  prototype._urlStateParams = function () {
    const params = base._urlStateParams.call(this);
    const selected = plotById.get(this.selectedWuxiaId);
    if (selected?.year === this.year && !this.activePerson && !this.activePolity) {
      params.set("plot", selected.event.id);
    }
    return params;
  };

  prototype._syncDocumentSeoMeta = function () {
    // Keep the shared page's title and metadata while the atlas changes year.
  };

  prototype._renderGhostDiff = function (...args) {
    if (this.year < firstMapYear) {
      this.grpGhostDiff.replaceChildren();
      return;
    }
    return base._renderGhostDiff.apply(this, args);
  };

  prototype._currentTimelineEraLabel = function (dynasty) {
    if (dynasty?.key === earlyKey) return "春秋";
    return base._currentTimelineEraLabel.call(this, dynasty);
  };

  prototype._eventEraLabel = function (dynasty, milestone) {
    if (dynasty?.key === earlyKey) return "春秋";
    return base._eventEraLabel.call(this, dynasty, milestone);
  };

  prototype.applyLocale = function (options) {
    base.applyLocale.call(this, options);
    this._id("txt-seal").textContent = "江湖时序";
    this._id("txt-subtitle").textContent = "历代疆域与武侠剧情";
    this._id("act-home").href = "#map";
    this._id("lbl-milestones").textContent = "武侠事件";
    this._id("txt-milestones-heading").textContent = "武侠事件";
    this._id("lbl-github-star").textContent = "底图来源";
    this._id("txt-disclaimer").replaceChildren(
      document.createTextNode("历史疆域与一级政区采用示意边界，剧情日期沿用小说编年。本站基于 "),
      Object.assign(document.createElement("a"), {
        href: "https://github.com/DeanChensj/jiangshan-map",
        textContent: "江山时序",
        target: "_blank",
        rel: "noopener noreferrer"
      }),
      document.createTextNode("，是非官方衍生站。"),
      Object.assign(document.createElement("a"), { href: "sources.html", textContent: "资料来源与许可" }),
      document.createTextNode("。")
    );
  };

  prototype._searchPlaceholder = function () {
    return "搜剧情 / 地名 / 年号";
  };

  // The old translations, event stories and sources are indexed by historical year/position.
  // Use the supplied novel text and its own provenance for the replacement events.
  prototype._enMilestoneHeadline = (_dynasty, milestone) => milestone.headline;
  prototype._enMilestoneSite = (_dynasty, milestone) => milestone.site || "";
  prototype._findRelicStopForMilestone = () => null;
  prototype._findStoryForMilestone = () => null;
  prototype._syncMilestoneSource = function (dynasty) { syncDetail(this, dynasty); };

  prototype._activeMilestoneIndex = function (dynasty) {
    let firstOfYear = -1;
    for (const [index, milestone] of (dynasty.milestones || []).entries()) {
      if (milestone.year !== this.year) continue;
      if (milestone.event.id === this.selectedWuxiaId) return index;
      if (firstOfYear < 0) firstOfYear = index;
    }
    return firstOfYear;
  };

  prototype._highlightCurrentMilestone = function (dynasty) {
    if (this.activePolity) return base._highlightCurrentMilestone.call(this, dynasty);
    if (!dynasty) return;
    const list = this._id("milestone-list");
    const selectedId = selectedMilestone(this, dynasty)?.event.id;
    let currentRow;
    for (const row of list.children) {
      const current = Boolean(selectedId && row.dataset.eventId === selectedId);
      row.classList.toggle("is-current", current);
      if (current) {
        row.setAttribute("aria-current", "true");
        currentRow = row;
      }
      else row.removeAttribute("aria-current");
    }
    if (currentRow && !this._isMobileViewport() && list.clientHeight) {
      const itemRect = currentRow.getBoundingClientRect();
      const listRect = list.getBoundingClientRect();
      if (itemRect.top < listRect.top) list.scrollTop += itemRect.top - listRect.top;
      else if (itemRect.bottom > listRect.bottom) list.scrollTop += itemRect.bottom - listRect.bottom;
    }
    syncDetail(this, dynasty);
  };

  prototype._updateMobileChronicleBtn = function (dynasty) {
    base._updateMobileChronicleBtn.call(this, dynasty);
    const button = this._id("act-mobile-chronicle");
    button.textContent = this.mobileChronicleOpen ? "剧情 ▼" : "剧情 ▲";
  };

  prototype._syncAutoMilestoneBalloon = function (dynasty) {
    base._syncAutoMilestoneBalloon.call(this, dynasty);
    if (!dynasty || !this._isMobileViewport()) return;
    const milestone = selectedMilestone(this, dynasty);
    if (milestone && !milestone.coord) this._syncMobileChroniclePeek(dynasty, milestone);
  };

  prototype._renderChroniclePane = function (dynasty) {
    base._renderChroniclePane.call(this, dynasty);
    initFilter(this);
    if (this.activePolity) {
      syncDetail(this, dynasty);
      return;
    }
    this._id("lnk-dynasty-topic").hidden = dynasty.key === earlyKey;
    const list = this._id("milestone-list");
    const listEvents = bookFilter === "all" ? dynasty.milestones : visiblePlot;
    if (bookFilter !== "all") {
      list.replaceChildren();
      for (const milestone of listEvents) {
        const row = document.createElement("li");
        const yearLabel = milestone.year < 0 ? `前${-milestone.year} 年` : `${milestone.year} 年`;
        setText(row, "span", yearLabel, "ev-yr");
        setText(row, "span", milestone.headline);
        row.addEventListener("click", () => {
          this.stopAutoplay();
          if (milestone.coord && this.mobileChronicleOpen) this.toggleMobileChronicle(false);
          chooseEvent(this, milestone);
        });
        list.append(row);
      }
    }
    for (const [index, item] of Array.from(list.children).entries()) {
      const milestone = listEvents[index];
      if (!milestone) continue;
      item.dataset.eventId = milestone.event.id;
      item.tabIndex = 0;
      item.setAttribute("role", "button");
      item.addEventListener("keydown", event => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.stopPropagation();
        event.preventDefault();
        item.click();
      });
    }
    this._id("wuxia-event-count").textContent =
      `本时期 ${dynasty.milestones.length} 件 · ${bookFilter === "all" ? "全览" : "作品共"} ${visiblePlot.length} 件`;
    if (!listEvents.length) {
      setText(list, "li", "这一时期暂无所选作品事件。", "wuxia-no-events");
    }
    this._highlightCurrentMilestone(dynasty);
  };

  prototype._renderMilestones = function (dynasty) {
    base._renderMilestones.call(this, dynasty);
    for (const pin of this.grpMilestones.querySelectorAll(".milestone-pin")) {
      const event = dynasty.milestones[Number(pin.dataset.idx)].event;
      pin.dataset.eventId = event.id;
      pin.dataset.precision = event.precision;
    }
  };

  prototype.openMilestoneBalloon = function (dynasty, milestone, options) {
    if (!options?.isAuto && milestone.event) this.selectedWuxiaId = milestone.event.id;
    base.openMilestoneBalloon.call(this, dynasty, milestone, options);
    if (!milestone.coord && this._isMobileViewport()) this._syncMobileChroniclePeek(dynasty, milestone);
    syncDetail(this, dynasty);
  };

  prototype.stepTimelineNode = function (direction) {
    if (this.challenge || this.activeCustomRoute || this.activePerson || this._isMilestonesHidden()) {
      return base.stepTimelineNode.call(this, direction);
    }
    this.stopAutoplay();
    const next = nextEvent(this, direction > 0 ? 1 : -1);
    if (next) chooseEvent(this, next);
  };

  prototype.startAutoplay = function () {
    if (!this.challenge && !this._isMilestonesHidden() && !nextEvent(this, 1)) {
      chooseEvent(this, visiblePlot[0]);
    }
    return base.startAutoplay.call(this);
  };

  prototype._autoplayTick = function () {
    if (this._isMilestonesHidden() || this.playHoldTicks > 0 || (this.narrating && this._narratorSpeaking)) {
      return base._autoplayTick.call(this);
    }
    const next = nextEvent(this, 1);
    if (!next) {
      this.stopAutoplay();
      return;
    }
    this.playHoldTicks = 4;
    chooseEvent(this, next);
    if (this.narrating && typeof this.speakCurrentState === "function") this.speakCurrentState();
  };

  prototype._queryQuickSearch = function (raw) {
    const input = this._toHans(raw.trim());
    if (!input) return [];
    const matches = visiblePlot.filter(m => {
      const book = bookById.get(m.event.book).title;
      return [m.headline, m.site || "", book, eventDate(m.event), m.event.summary]
        .some(value => value.includes(input));
    }).slice(0, 7).map(milestone => ({
      kind: "event",
      dynasty: dynastyAt(milestone.year),
      year: milestone.year,
      milestone,
      coord: milestone.coord,
      titleZh: milestone.headline,
      subZh: `《${bookById.get(milestone.event.book).title}》 · ${eventDate(milestone.event)}`,
      titleEn: milestone.headline,
      subEn: eventDate(milestone.event)
    }));
    const places = base._queryQuickSearch.call(this, raw).filter(item => item.kind !== "event");
    return [...matches, ...places].slice(0, 12);
  };

  prototype._selectSearchResult = function (item) {
    if (!item.milestone?.event) return base._selectSearchResult.call(this, item);
    this.stopAutoplay();
    this._clearQuickSearchInput();
    chooseEvent(this, item.milestone);
  };
})();
