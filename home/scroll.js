window.mountJianghuHome = () => {
  "use strict";

  const mount = document.getElementById("home-scroll");
  const { books, events } = window.WuxiaData;
  const characters = window.JianghuRelations.characters;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const bookById = new Map(books.map(book => [book.id, book]));
  const eventById = new Map(events.map(event => [event.id, event]));

  function yearText(year) {
    return year < 0 ? `公元前${-year}年` : `约 ${year} 年`;
  }

  function eventHref(event) {
    return `?year=${event.year}&plot=${encodeURIComponent(event.id)}#map`;
  }

  mount.innerHTML = `
    <section class="scroll-home__hero" aria-labelledby="scroll-home-title">
      <div class="scroll-home__landscape" aria-hidden="true"></div>
      <div class="scroll-home__mist" aria-hidden="true"></div>
      <canvas class="scroll-home__embers" aria-hidden="true"></canvas>
      <div class="scroll-home__hero-inner">
        <div class="scroll-home__intro">
          <p class="scroll-home__kicker"><span class="scroll-home__seal" aria-hidden="true">武</span> 金庸武侠图志</p>
          <h1 id="scroll-home-title">江湖纪行</h1>
          <p class="scroll-home__lede">从牛家村的雪夜到光明顶解围，沿小说编年游历山河，翻看人物的恩怨与师承。</p>
          <div class="scroll-home__actions">
            <a class="scroll-home__button scroll-home__button--primary" href="#map">展开剧情地图 <span aria-hidden="true">→</span></a>
            <a class="scroll-home__button scroll-home__button--secondary" href="#home-journey">沿年寻访 <span aria-hidden="true">↓</span></a>
          </div>
        </div>
      </div>
      <dl class="scroll-home__counts" aria-label="江湖纪行收录">
        <div><dt>部小说</dt><dd>${books.length}</dd></div>
        <div><dt>条剧情</dt><dd>${events.length}</dd></div>
        <div><dt>位人物</dt><dd>${characters.length}</dd></div>
      </dl>
    </section>
    <nav class="scroll-home__chapters" aria-label="长卷目录">
      <div class="scroll-home__chapters-inner">
        <a class="scroll-home__chapters-brand" href="#home">山河长卷</a>
        <div class="scroll-home__chapters-links">
          <a href="#home-journey">沿年寻访</a>
          <a href="#home-bonds">人物谱</a>
          <a href="#home-library">作品目录</a>
        </div>
      </div>
      <span class="scroll-home__progress" aria-hidden="true"></span>
    </nav>
    <section id="home-journey" data-scroll-reveal></section>
    <section id="home-bonds" data-scroll-reveal></section>
    <section id="home-library" data-scroll-reveal></section>
    <footer class="scroll-home__end">
      <div class="scroll-home__end-inner" data-scroll-reveal>
        <h2>随手翻一页</h2>
        <p>从编年里挑一段剧情，接着往下走。</p>
        <a class="scroll-home__discovery" aria-live="polite">
          <span data-discovery-meta></span>
          <strong data-discovery-title></strong>
          <span class="scroll-home__discovery-arrow" aria-hidden="true">↗</span>
        </a>
        <div class="scroll-home__end-actions">
          <button type="button" class="scroll-home__shuffle">换一段剧情</button>
          <a href="#home">回到卷首 <span aria-hidden="true">↑</span></a>
        </div>
      </div>
    </footer>
  `;

  const discoveryLink = mount.querySelector(".scroll-home__discovery");
  let discovery = eventById.get("chronology-295") || events.at(-1);

  function showDiscovery(event) {
    discovery = event;
    discoveryLink.href = eventHref(event);
    discoveryLink.querySelector("[data-discovery-meta]").textContent =
      `《${bookById.get(event.book).title}》 · ${yearText(event.year)}`;
    discoveryLink.querySelector("[data-discovery-title]").textContent = event.title;
  }

  showDiscovery(discovery);
  mount.querySelector(".scroll-home__shuffle").addEventListener("click", () => {
    const offset = 1 + Math.floor(Math.random() * (events.length - 1));
    showDiscovery(events[(events.indexOf(discovery) + offset) % events.length]);
    if (!reducedMotion.matches) {
      for (const animation of discoveryLink.getAnimations()) animation.cancel();
      discoveryLink.animate(
        [{ opacity: 0.36, transform: "translateY(4px)" }, { opacity: 1, transform: "translateY(0)" }],
        { duration: 240, easing: "ease-out" }
      );
    }
  });

  window.mountScrollJourney(document.getElementById("home-journey"));
  window.mountScrollBonds(document.getElementById("home-bonds"));
  window.mountScrollLibrary(document.getElementById("home-library"));

  const hero = mount.querySelector(".scroll-home__hero");
  const chapterLinks = [...mount.querySelectorAll(".scroll-home__chapters-links a")];
  const chapters = chapterLinks.map(link => document.querySelector(link.hash));
  let scrollFrame = 0;

  function syncReadingPosition() {
    scrollFrame = 0;
    const view = mount.getBoundingClientRect();
    if (!view.height) return;
    const span = Math.max(1, view.height - window.innerHeight);
    const progress = Math.max(0, Math.min(1, -view.top / span));
    mount.style.setProperty("--scroll-read", progress.toFixed(4));

    let active = -1;
    for (const [index, chapter] of chapters.entries()) {
      if (chapter.getBoundingClientRect().top <= window.innerHeight * 0.4) active = index;
    }
    for (const [index, link] of chapterLinks.entries()) {
      if (index === active) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
    if (!reducedMotion.matches && view.top < 0 && -view.top < hero.clientHeight) {
      hero.style.setProperty("--roll-offset", `${Math.round(-view.top * 0.091)}px`);
    } else {
      hero.style.setProperty("--roll-offset", "0px");
    }
  }

  function queueReadingPosition() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(syncReadingPosition);
  }

  window.addEventListener("scroll", queueReadingPosition, { passive: true });
  window.addEventListener("resize", queueReadingPosition);
  queueReadingPosition();

  const reveals = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-on-page");
      reveals.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -6% 0px" });
  for (const element of mount.querySelectorAll("[data-scroll-reveal]")) reveals.observe(element);

  hero.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || reducedMotion.matches) return;
    const bounds = hero.getBoundingClientRect();
    hero.style.setProperty("--look-x", `${Math.round((event.clientX - bounds.left - bounds.width / 2) / bounds.width * -30)}px`);
    hero.style.setProperty("--look-y", `${Math.round((event.clientY - bounds.top - bounds.height / 2) / bounds.height * -17)}px`);
  });
  hero.addEventListener("pointerleave", () => {
    hero.style.setProperty("--look-x", "0px");
    hero.style.setProperty("--look-y", "0px");
  });

  const canvas = mount.querySelector(".scroll-home__embers");
  const context = canvas.getContext("2d");
  const sparks = Array.from({ length: 34 }, () => ({
    x: Math.random(),
    y: Math.random(),
    phase: Math.random() * Math.PI * 2,
    radius: 0.5 + Math.random() * 1.15,
    drift: 0.009 + Math.random() * 0.019
  }));
  let width = 0;
  let height = 0;
  let sparkFrame = 0;
  let lastPaint = 0;
  let visible = false;

  function paintSparks(time) {
    sparkFrame = requestAnimationFrame(paintSparks);
    if (!context || time - lastPaint < 29) return;
    lastPaint = time;
    context.clearRect(0, 0, width, height);
    context.fillStyle = "#e8bb82";
    for (const spark of sparks) {
      const seconds = time / 1000;
      const x = ((spark.x + seconds * spark.drift * 0.32) % 1) * width;
      const y = (1 - ((spark.y + seconds * spark.drift) % 1)) * height;
      const pulse = (1 + Math.sin(spark.phase + seconds * 0.8)) / 2;
      context.globalAlpha = pulse * 0.45;
      context.beginPath();
      context.arc(x, y, spark.radius, 0, Math.PI * 2);
      context.fill();
    }
  }

  function syncSparks() {
    if (visible && width && !document.hidden && !reducedMotion.matches) {
      if (!sparkFrame) sparkFrame = requestAnimationFrame(paintSparks);
    } else if (sparkFrame) {
      cancelAnimationFrame(sparkFrame);
      sparkFrame = 0;
      context?.clearRect(0, 0, width, height);
    }
  }

  new ResizeObserver(([entry]) => {
    ({ width, height } = entry.contentRect);
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    syncSparks();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncSparks();
  }).observe(hero);
  reducedMotion.addEventListener("change", syncSparks);
  document.addEventListener("visibilitychange", syncSparks);
};
