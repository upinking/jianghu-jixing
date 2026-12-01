(() => {
  const filters = [
    { id: "all", label: "全部", matches: () => true },
    { id: "early", label: "春秋", matches: (book) => book.start < 0 },
    { id: "song-yuan", label: "宋元", matches: (book) => book.start > 0 && book.start < 1368 },
    { id: "ming-qing", label: "明清", matches: (book) => book.start >= 1368 }
  ];

  const plotIds = {
    yuenvjian: ["chronology-001", "chronology-002"],
    tianlong: ["chronology-032", "chronology-036", "chronology-043"],
    shediao: ["ox-village", "steppe-archery", "peach-island-trials"],
    shendiao: ["zhongnan-ancient-tomb", "valley-promise", "xiangyang-final"],
    yitian: ["wudang-centennial", "ming-peak-siege", "shaolin-lion-meeting"],
    xiaoao: ["chronology-178", "chronology-183", "chronology-185"],
    xiakexing: ["chronology-196", "chronology-203", "chronology-204"],
    bixuejian: ["chronology-219", "chronology-221", "chronology-229"],
    ludingji: ["chronology-246", "chronology-247", "chronology-261"],
    shujianenchoulu: ["chronology-272", "chronology-282", "chronology-287"],
    feihuwaizhuan: ["chronology-291", "chronology-293", "chronology-294"],
    xueshanfeihu: ["chronology-275", "chronology-295"]
  };

  function append(parent, tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  function yearLabel(year) {
    return year < 0 ? `前${-year}年` : `${year}年`;
  }

  function bookYears(book) {
    if (book.start === book.end) return `约${yearLabel(book.start)}`;
    if (book.end < 0) return `约公元前${-book.start}—${-book.end}年`;
    return `约${book.start < 0 ? `公元前${-book.start}` : book.start}—${book.end}年`;
  }

  function plotLink(parent, event) {
    const item = append(parent, "li");
    const link = append(item, "a");
    link.href = `?year=${event.year}&plot=${encodeURIComponent(event.id)}#map`;
    append(link, "span", event.title, "scroll-library__plot-name");
    append(link, "span", yearLabel(event.year), "scroll-library__plot-year");
    append(link, "span", "↗", "scroll-library__plot-arrow").setAttribute("aria-hidden", "true");
  }

  function showFeature(feature, book, events) {
    const isUpdate = feature.childElementCount > 0;
    feature.replaceChildren();
    const page = append(feature, "div", "", "scroll-library__feature-page");
    if (isUpdate) page.classList.add("scroll-library__feature-page--turn");
    const cover = append(page, "header", "", "scroll-library__book-heading");
    append(cover, "h3", book.title);
    const meta = append(cover, "p", "", "scroll-library__book-meta");
    append(meta, "span", bookYears(book));
    append(meta, "span", `${events.length} 条剧情`);

    const plotList = append(page, "ul", "", "scroll-library__plots");
    plotList.setAttribute("aria-label", "选读剧情");
    const byId = new Map(events.map((event) => [event.id, event]));
    const highlights = (plotIds[book.id] || []).map((id) => byId.get(id)).filter(Boolean);
    const entries = highlights.length >= 2 ? highlights : events.slice(0, 3);
    for (const event of entries) plotLink(plotList, event);
  }

  window.mountScrollLibrary = (mount) => {
    const { books, events } = window.WuxiaData;
    const eventsByBook = new Map(books.map((book) => [book.id, []]));
    for (const event of events) eventsByBook.get(event.book)?.push(event);

    mount.classList.add("scroll-library");
    mount.setAttribute("aria-labelledby", "scroll-library-heading");
    mount.innerHTML = `
      <div class="scroll-library__inner">
        <div class="scroll-library__header">
          <h2 id="scroll-library-heading">作品索引</h2>
          <div class="scroll-library__filters" role="group" aria-label="按剧情年代筛选作品"></div>
        </div>
        <div class="scroll-library__layout">
          <ul class="scroll-library__shelf" aria-label="书架"></ul>
          <div class="scroll-library__feature" id="scroll-library-feature"></div>
        </div>
        <p class="sr-only" role="status"></p>
      </div>`;

    const shelf = mount.querySelector(".scroll-library__shelf");
    const feature = mount.querySelector(".scroll-library__feature");
    const filterBar = mount.querySelector(".scroll-library__filters");
    const status = mount.querySelector("[role=status]");
    const filterButtons = new Map();
    const bookButtons = new Map();
    let activeFilter = filters[0];
    let activeBook = books.find((book) => book.id === "shediao") || books[0];

    function selectBook(book, announce) {
      activeBook = book;
      const bookEvents = eventsByBook.get(book.id);
      for (const [id, button] of bookButtons) button.setAttribute("aria-pressed", String(id === book.id));
      showFeature(feature, book, bookEvents);
      if (announce) status.textContent = `已选《${book.title}》，收录 ${bookEvents.length} 条剧情。`;
    }

    function selectFilter(filter, announce) {
      activeFilter = filter;
      const visibleBooks = books.filter(filter.matches);
      for (const [id, button] of filterButtons) button.setAttribute("aria-pressed", String(id === filter.id));
      shelf.replaceChildren();
      bookButtons.clear();
      for (const book of visibleBooks) {
        const item = append(shelf, "li");
        const button = append(item, "button", "", "scroll-library__spine");
        button.type = "button";
        button.style.setProperty("--spine-color", book.color);
        button.setAttribute("aria-controls", feature.id);
        append(button, "span", book.title, "scroll-library__spine-title");
        button.addEventListener("click", () => {
          if (book !== activeBook) selectBook(book, true);
        });
        bookButtons.set(book.id, button);
      }
      selectBook(visibleBooks.includes(activeBook) ? activeBook : visibleBooks[0], false);
      if (announce) status.textContent = `${filter.label}，共 ${visibleBooks.length} 部作品。已选《${activeBook.title}》。`;
    }

    for (const filter of filters) {
      const button = append(filterBar, "button", filter.label);
      button.type = "button";
      button.addEventListener("click", () => {
        if (filter !== activeFilter) selectFilter(filter, true);
      });
      filterButtons.set(filter.id, button);
    }
    selectFilter(activeFilter, false);
  };
})();
