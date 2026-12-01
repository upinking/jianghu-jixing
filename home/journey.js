(() => {
  "use strict";

  const route = [
    "chronology-002",
    "chronology-013",
    "peach-island-trials",
    "ming-peak-siege",
    "chronology-185",
    "chronology-246"
  ];
  const atlasFrame = { west: 66, east: 142, south: 14, north: 55 };
  const scriptUrl = document.currentScript?.src ?? location.href;
  const reliefUrl = new URL("../atlas/assets/terrain_relief.webp", scriptUrl).href;
  const precisionText = { real: "实地地名", approx: "区域示意", fictional: "虚构地点示意" };

  function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function dateText(event) {
    return event.dateLabel || `约${event.year < 0 ? "公元前" : ""}${Math.abs(event.year)}年`;
  }

  function toMarkerDate(year) {
    return year < 0 ? `前 ${-year}` : String(year);
  }

  function hydroPaths(projection) {
    const source = window.HYDRO_DATA ?? { rivers: [], lakes: [] };
    const toPath = (parts, close) => {
      const path = new Path2D();
      for (const points of parts) {
        for (const [index, coords] of points.entries()) {
          const [x, y] = projection.toScreen(...coords);
          if (index === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        }
        if (close) path.closePath();
      }
      return path;
    };
    const withPaths = (element, parts, close) => ({
      start: element.appear ?? -Infinity,
      end: element.vanish ?? Infinity,
      path: toPath(parts, close)
    });
    return {
      rivers: source.rivers.filter(river => river.rank <= 2).map(river => withPaths(river, river.lines, false)),
      lakes: source.lakes.map(lake => withPaths(lake, lake.rings, true))
    };
  }

  window.mountScrollJourney = function (mount) {
    const { books, events } = window.WuxiaData;
    const bookTitles = new Map(books.map(book => [book.id, book.title]));
    const eventsById = new Map(events.map(event => [event.id, event]));
    const chapters = route.map(id => eventsById.get(id)).filter(Boolean);
    if (!chapters.length) return;

    mount.innerHTML = `
      <div class="journey-inner">
        <div class="journey-heading">
          <div>
            <h2 id="journey-title">沿年寻访</h2>
            <p>选一段故事，看看它在山河间的位置。</p>
          </div>
          <a class="journey-all" href="#map">浏览全部剧情 <span aria-hidden="true">↗</span></a>
        </div>
        <div class="journey-board" aria-labelledby="journey-title">
          <ol class="journey-steps" aria-label="剧情选读"></ol>
          <div class="journey-stage">
            <div class="journey-map" role="group" aria-label="选读地点地图">
              <canvas aria-hidden="true"></canvas>
              <div class="journey-marker-layer"></div>
              <span class="journey-not-mapped" hidden>这一处暂未定位</span>
              <span class="journey-north" aria-hidden="true">北<i></i></span>
              <a class="journey-map-source" href="https://github.com/DeanChensj/jiangshan-map"
                target="_blank" rel="noopener noreferrer">地形来自江山时序</a>
            </div>
            <article class="journey-caption" aria-labelledby="journey-caption-title">
              <div class="journey-caption-body" aria-live="polite">
                <p class="journey-caption-meta"><span data-journey-book></span><span data-journey-date></span></p>
                <h3 id="journey-caption-title"></h3>
                <p data-journey-summary></p>
              </div>
              <div class="journey-caption-aside">
                <p class="journey-location"><strong data-journey-place></strong><span data-journey-precision></span></p>
                <a class="journey-open">查看这条剧情 <span aria-hidden="true">↗</span></a>
              </div>
            </article>
          </div>
        </div>
      </div>`;

    const by = selector => mount.querySelector(selector);
    const surface = by(".journey-map");
    const canvas = by("canvas");
    const ctx = canvas.getContext("2d");
    const stageLink = by(".journey-open");
    const captionBody = by(".journey-caption-body");
    const notMapped = by(".journey-not-mapped");
    const projection = new window.MercatorProjector(1000, 700, atlasFrame);
    const hydrology = ctx ? hydroPaths(projection) : null;
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const relief = new Image();
    let state;
    let frameId;
    let captionAnimation;

    const chapterOptions = chapters.map(event => {
      const li = make("li");
      const choice = make("button", "journey-choice");
      choice.type = "button";
      const year = make("span", "journey-tab-year", toMarkerDate(event.year));
      const title = make("span", "journey-tab-title", event.title);
      choice.append(year, title);
      choice.addEventListener("click", () => show(event));
      li.append(choice);
      const hasLocation = Number.isFinite(event.lon) && Number.isFinite(event.lat);
      const point = hasLocation ? projection.toScreen(event.lon, event.lat) : null;
      let marker;
      if (point) {
        marker = make("button", "journey-pin");
        marker.type = "button";
        marker.setAttribute("aria-label", `${event.title}，${event.place}`);
        marker.dataset.precision = event.precision ?? "approx";
        marker.append(make("span", "journey-pin-ring"));
        marker.addEventListener("click", () => show(event));
      }
      return { event, li, choice, point, marker };
    });
    by(".journey-steps").append(...chapterOptions.map(option => option.li));
    by(".journey-marker-layer").append(...chapterOptions.flatMap(option => option.marker ? [option.marker] : []));

    const defaultOption = chapterOptions.find(option => option.event.id === "peach-island-trials") ?? chapterOptions[0];
    let camera = cameraFor(defaultOption);

    function cameraFor(option) {
      const point = option.point;
      return point ? { x: point[0] - 38, y: point[1] - 12, span: 450 } : { x: 535, y: 390, span: 690 };
    }

    function draw() {
      const width = surface.clientWidth;
      const height = surface.clientHeight;
      if (!width || !height || !ctx) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const pixelsWide = Math.round(width * ratio);
      const pixelsHigh = Math.round(height * ratio);
      if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
        canvas.width = pixelsWide;
        canvas.height = pixelsHigh;
      }
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      // The terrain image is aligned with the upstream SVG (-80, -40, 1160, 780).
      const scale = Math.max(width / camera.span, height / 414);
      const x = width / 2 - camera.x * scale;
      const y = height / 2 - camera.y * scale;
      ctx.fillStyle = "#e2dfd0";
      ctx.fillRect(0, 0, width, height);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      if (relief.complete && relief.naturalWidth) {
        ctx.globalAlpha = .85;
        ctx.drawImage(relief, -80, -40, 1160, 780);
        ctx.globalAlpha = 1;
      }
      const year = state?.event.year ?? defaultOption.event.year;
      ctx.fillStyle = "#869f9284";
      for (const lake of hydrology.lakes) {
        if (lake.start <= year && year < lake.end) ctx.fill(lake.path, "evenodd");
      }
      ctx.strokeStyle = "#5782789c";
      ctx.lineWidth = 1.1 / scale;
      for (const river of hydrology.rivers) {
        if (river.start <= year && year < river.end) ctx.stroke(river.path);
      }
      ctx.restore();

      ctx.lineWidth = .65;
      ctx.strokeStyle = "#52655044";
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      for (let lon = 70; lon < 145; lon += 5) {
        const [px] = projection.toScreen(lon, 30);
        ctx.moveTo(px * scale + x, 0);
        ctx.lineTo(px * scale + x, height);
      }
      for (let lat = 15; lat < 60; lat += 5) {
        const [, py] = projection.toScreen(110, lat);
        ctx.moveTo(0, py * scale + y);
        ctx.lineTo(width, py * scale + y);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      for (const { marker, point } of chapterOptions) {
        if (!marker) continue;
        const px = point[0] * scale + x;
        const py = point[1] * scale + y;
        marker.style.left = `${px}px`;
        marker.style.top = `${py}px`;
        marker.hidden = px < 12 || px > width - 12 || py < 12 || py > height - 12;
      }
    }

    function transition(next, animate) {
      cancelAnimationFrame(frameId);
      if (!animate || motionPreference.matches) {
        camera = next;
        draw();
        return;
      }
      const from = camera;
      let start;
      function tick(now) {
        start ??= now;
        const progress = Math.min(1, (now - start) / 550);
        const mix = 1 - (1 - progress) ** 3;
        camera = {
          x: from.x + (next.x - from.x) * mix,
          y: from.y + (next.y - from.y) * mix,
          span: from.span + (next.span - from.span) * mix
        };
        draw();
        if (progress < 1) frameId = requestAnimationFrame(tick);
      }
      frameId = requestAnimationFrame(tick);
    }

    function show(event) {
      const option = chapterOptions.find(entry => entry.event === event);
      if (!option || option === state) return;
      const changing = Boolean(state);
      state = option;
      for (const row of chapterOptions) {
        const selected = row === option;
        row.choice.setAttribute("aria-pressed", String(selected));
        row.marker?.setAttribute("aria-pressed", String(selected));
      }
      notMapped.hidden = Boolean(option.point);
      by("[data-journey-book]").textContent = `《${bookTitles.get(event.book)}》`;
      by("[data-journey-date]").textContent = dateText(event);
      by("#journey-caption-title").textContent = event.title;
      by("[data-journey-summary]").textContent = event.summary;
      by("[data-journey-place]").textContent = event.place ?? "地点待考";
      by("[data-journey-precision]").textContent = option.point ? precisionText[event.precision] ?? "位置示意" : "地图位置待考";
      stageLink.href = `?year=${event.year}&plot=${encodeURIComponent(event.id)}#map`;
      captionAnimation?.cancel();
      if (changing && !motionPreference.matches) {
        captionAnimation = captionBody.animate?.(
          [{ opacity: .36, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: 330, easing: "ease-out" }
        );
      }
      transition(cameraFor(option), changing);
    }

    relief.addEventListener("load", draw);
    relief.src = reliefUrl;
    const observer = new ResizeObserver(draw);
    observer.observe(surface);
    show(defaultOption.event);

    return () => {
      observer.disconnect();
      relief.removeEventListener("load", draw);
      cancelAnimationFrame(frameId);
      captionAnimation?.cancel();
    };
  };
})();
