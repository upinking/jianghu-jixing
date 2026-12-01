"use strict";

(() => {
  const pages = {
    home: document.getElementById("home-page"),
    map: document.getElementById("map-page"),
    relations: document.getElementById("relations-page")
  };
  const navigation = {
    home: document.getElementById("home-link"),
    map: document.getElementById("map-link"),
    relations: document.getElementById("relations-link")
  };
  let shownPage;
  let homeMounted = false;

  function showPage() {
    const hash = window.location.hash;
    const character = new URLSearchParams(window.location.search).get("character");
    const page = hash === "#relations" || (!hash && character) ? "relations" :
      hash === "#map" || (!hash && window.location.search) ? "map" : "home";

    if (shownPage === "map" && page !== "map") window.atlasApp?.stopAutoplay();
    for (const [id, section] of Object.entries(pages)) {
      section.hidden = id !== page;
      if (id === page) navigation[id].setAttribute("aria-current", "page");
      else navigation[id].removeAttribute("aria-current");
    }

    if (page === "home" && !homeMounted) {
      window.mountJianghuHome();
      homeMounted = true;
    }
    if (page === "relations") window.JianghuExplorer.show(character);
    if (page === "map") {
      if (window.atlasApp) window.dispatchEvent(new Event("resize"));
      else window.HistoricalAtlasController._bootOnce();
    }

    if (shownPage !== page) {
      const section = document.getElementById(hash.slice(1));
      if (page === "home" && section?.hasAttribute("data-scroll-reveal")) {
        section.scrollIntoView({ behavior: "instant" });
      } else {
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    }
    shownPage = page;
  }

  window.addEventListener("hashchange", showPage);
  showPage();
})();
