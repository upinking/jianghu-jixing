(() => {
  "use strict";

  const data = window.JianghuRelations;
  const { books, characters, relationships, relationStyles } = data;
  const byId = id => document.getElementById(id);
  const bookById = new Map(books.map(book => [book.id, book]));
  const characterById = new Map(characters.map(character => [character.id, character]));
  const relationshipsByCharacter = new Map(characters.map(character => [character.id, []]));
  for (const relationship of relationships) {
    relationshipsByCharacter.get(relationship.source).push(relationship);
    if (relationship.target !== relationship.source) {
      relationshipsByCharacter.get(relationship.target).push(relationship);
    }
  }

  const state = {
    book: "all",
    selectedId: null,
    neighborsOnly: false,
    types: new Set(Object.keys(relationStyles))
  };

  const searchArea = byId("relations-search");
  const searchInput = byId("character-search");
  const searchResults = byId("character-results");
  const profile = byId("character-profile");
  const bookSelect = byId("relations-book");
  const neighborsButton = byId("graph-neighbors");
  let graph;
  let matches = [];
  let activeMatch = -1;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(className, text) {
    const control = element("button", className, text);
    control.type = "button";
    return control;
  }

  function findOther(relationship, id) {
    return relationship.source === id ? relationship.target : relationship.source;
  }

  function isInBook(character, bookId = state.book) {
    return bookId === "all" || character.books.includes(bookId);
  }

  function bookTitles(character) {
    return character.books.map(id => bookById.get(id)?.title).filter(Boolean);
  }

  function changeBook(bookId, preferredId = state.selectedId) {
    state.book = bookId;
    bookSelect.value = bookId;
    const previous = characterById.get(preferredId);
    state.selectedId = previous && isInBook(previous) ? previous.id : null;
    if (!state.selectedId) state.neighborsOnly = false;
    profile.scrollTop = 0;
    refresh();
    graph.reset();
  }

  function selectCharacter(id, { focusGraph = false, focusProfile = false } = {}) {
    if (id !== null && !characterById.has(id)) return;
    const character = characterById.get(id);
    if (character && !isInBook(character)) {
      state.book = "all";
      bookSelect.value = "all";
    }
    state.selectedId = id;
    if (id === null) state.neighborsOnly = false;
    profile.scrollTop = 0;
    refresh();
    if (focusGraph && id) graph.focus(id);
    if (focusProfile) byId("profile-name")?.focus({ preventScroll: true });
  }

  function renderProfile() {
    const selected = characterById.get(state.selectedId);
    profile.hidden = !selected;
    if (!selected) {
      profile.replaceChildren();
      return;
    }

    const panel = element("div", "profile-bio");
    const close = button("profile-close", "×");
    close.title = "关闭人物资料";
    close.setAttribute("aria-label", close.title);
    close.addEventListener("click", () => {
      selectCharacter(null);
      byId("graph-reset").focus({ preventScroll: true });
    });
    panel.append(close);
    const meta = element("div", "profile-meta");
    if (selected.faction) meta.append(element("span", "profile-badge primary", selected.faction));
    if (selected.role) meta.append(element("span", "profile-badge", selected.role));

    const title = element("div", "profile-title");
    const heading = element("h2", "", selected.name);
    heading.id = "profile-name";
    heading.tabIndex = -1;
    const card = button("profile-card-button", "生成人物名片");
    card.addEventListener("click", () => window.JianghuCard.open(selected, bookTitles(selected)));
    title.append(heading, card);
    panel.append(meta, title);
    if (selected.alias) panel.append(element("p", "profile-alias", selected.alias));
    panel.append(element("p", "profile-text", selected.bio));

    if (selected.skills?.length) {
      const skills = element("ul", "profile-skills");
      skills.setAttribute("aria-label", "武学");
      for (const skill of selected.skills) skills.append(element("li", "", skill));
      panel.append(skills);
    }

    const appearances = element("div", "profile-book-links");
    appearances.setAttribute("role", "group");
    appearances.setAttribute("aria-label", "人物登场作品");
    for (const id of selected.books) {
      const book = bookById.get(id);
      if (!book) continue;
      const action = button("", book.title);
      action.setAttribute("aria-current", String(state.book === id));
      action.addEventListener("click", event => {
        if (state.book !== id) changeBook(id, selected.id);
        if (event.detail === 0) byId("profile-name")?.focus({ preventScroll: true });
      });
      appearances.append(action);
    }
    if (appearances.childElementCount) panel.append(appearances);

    const links = relationshipsByCharacter.get(selected.id)
      .filter(relationship => state.types.has(relationship.type));
    const listHeader = element("div", "profile-links-heading");
    listHeader.append(element("h3", "", "直接关系"), element("span", "", `${links.length} 条`));

    const list = element("ul", "profile-links");
    for (const relationship of links) {
      const other = characterById.get(findOther(relationship, selected.id));
      const type = relationStyles[relationship.type];
      const item = element("li");
      const link = button("", "");
      const mark = element("span", "profile-related-mark");
      mark.setAttribute("aria-hidden", "true");
      mark.style.setProperty("--relation-color", type.color);
      link.append(
        mark,
        element("strong", "", other.name),
        element("span", "profile-link-label", relationship.label || type.label)
      );
      link.addEventListener("click", event =>
        selectCharacter(other.id, { focusGraph: true, focusProfile: event.detail === 0 })
      );
      item.append(link);
      list.append(item);
    }

    const empty = element("p", "profile-no-links", "当前筛选下没有直接关系。");
    profile.replaceChildren(panel, listHeader, links.length ? list : empty);
  }

  function refresh() {
    let people = characters.filter(character => isInBook(character));
    const ids = new Set(people.map(character => character.id));
    let links = relationships.filter(relationship =>
      state.types.has(relationship.type) && ids.has(relationship.source) && ids.has(relationship.target)
    );

    if (state.neighborsOnly && state.selectedId) {
      links = links.filter(relationship =>
        relationship.source === state.selectedId || relationship.target === state.selectedId
      );
      const nearbyIds = new Set([state.selectedId]);
      for (const relationship of links) {
        nearbyIds.add(findOther(relationship, state.selectedId));
      }
      people = people.filter(character => nearbyIds.has(character.id));
    }

    graph.update({
      characters: people,
      relationships: links,
      selectedId: state.selectedId,
      bookFilter: state.book,
      books,
      relationStyles
    });
    byId("network-book").textContent = bookById.get(state.book)?.title ?? "全览";
    byId("network-count").textContent = `${people.length} 人 · ${links.length} 条关系`;
    neighborsButton.hidden = !state.selectedId;
    neighborsButton.setAttribute("aria-pressed", String(state.neighborsOnly));
    renderProfile();
  }

  function findMatches(query) {
    const normalize = text => text.toLowerCase().replace(/\s/g, "");
    const text = normalize(query);
    if (!text) return [];
    const scored = [];
    for (const character of characters) {
      const name = normalize(character.name);
      const alias = normalize(character.alias ?? "");
      const faction = normalize(character.faction ?? "");
      const rank = name === text ? 0
        : name.startsWith(text) ? 1
        : alias === text ? 2
        : name.includes(text) ? 3
        : alias.includes(text) ? 4
        : faction.includes(text) ? 5
        : -1;
      if (rank >= 0) scored.push({ character, rank, inBook: isInBook(character) });
    }
    scored.sort((first, second) => first.rank - second.rank || Number(second.inBook) - Number(first.inBook));
    return scored.slice(0, 8).map(result => result.character);
  }

  function closeMatches() {
    matches = [];
    activeMatch = -1;
    searchInput.setAttribute("aria-expanded", "false");
    searchInput.removeAttribute("aria-activedescendant");
    searchResults.hidden = true;
    byId("character-search-empty").hidden = true;
    byId("character-search-status").textContent = "";
  }

  function chooseMatch(index, { dismissKeyboard = false } = {}) {
    const character = matches[index];
    if (!character) return;
    searchInput.value = "";
    closeMatches();
    if (dismissKeyboard) searchInput.blur();
    selectCharacter(character.id, { focusGraph: true });
  }

  function renderMatches() {
    const query = searchInput.value.trim();
    if (!query) {
      closeMatches();
      return;
    }
    matches = findMatches(query);
    activeMatch = -1;
    searchInput.removeAttribute("aria-activedescendant");
    const options = matches.map((character, index) => {
      const option = element("li");
      option.id = `character-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      const context = [character.alias || character.faction, ...bookTitles(character)].filter(Boolean);
      option.append(element("strong", "", character.name), element("span", "", context.join(" · ")));
      option.addEventListener("click", () => chooseMatch(index, { dismissKeyboard: true }));
      return option;
    });

    searchResults.replaceChildren(...options);
    searchResults.hidden = !matches.length;
    byId("character-search-empty").hidden = Boolean(matches.length);
    byId("character-search-status").textContent = matches.length
      ? `${matches.length} 位匹配人物，可用方向键选择。`
      : "未找到匹配的人物。";
    searchInput.setAttribute("aria-expanded", String(Boolean(matches.length)));
  }

  function initSearch() {
    searchInput.addEventListener("input", renderMatches);
    searchInput.addEventListener("focus", renderMatches);
    searchInput.addEventListener("keydown", event => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === "Escape" || event.key === "Tab") {
        closeMatches();
        return;
      }
      if (!matches.length) return;
      if (event.key === "Enter") {
        event.preventDefault();
        chooseMatch(Math.max(activeMatch, 0));
        return;
      }
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

      event.preventDefault();
      if (activeMatch >= 0) searchResults.children[activeMatch].setAttribute("aria-selected", "false");
      const direction = event.key === "ArrowDown" ? 1 : -1;
      const base = activeMatch >= 0 ? activeMatch : (direction === 1 ? -1 : 0);
      activeMatch = (base + direction + matches.length) % matches.length;
      const active = searchResults.children[activeMatch];
      active.setAttribute("aria-selected", "true");
      searchInput.setAttribute("aria-activedescendant", active.id);
      active.scrollIntoView({ block: "nearest" });
    });
    document.addEventListener("pointerdown", event => {
      if (!searchArea.contains(event.target)) closeMatches();
    });
  }

  function initFilters() {
    const options = [{ id: "all", title: "全部作品" }, ...books].map(book => {
      const option = element("option", "", book.title);
      option.value = book.id;
      return option;
    });
    bookSelect.replaceChildren(...options);
    bookSelect.value = state.book;
    bookSelect.addEventListener("change", () => changeBook(bookSelect.value));

    const stylesInOrder = ["lover", "family", "master", "sworn", "enemy", "friend", "ally"];
    const filters = stylesInOrder.map(id => {
      const style = relationStyles[id];
      const control = button("relation-type", "");
      const namespace = "http://www.w3.org/2000/svg";
      const sample = document.createElementNS(namespace, "svg");
      sample.setAttribute("width", "28");
      sample.setAttribute("height", "6");
      sample.setAttribute("aria-hidden", "true");
      const line = document.createElementNS(namespace, "line");
      const attributes = {
        x1: "1", y1: "3", x2: "27", y2: "3",
        stroke: style.color, "stroke-width": "1.8", "stroke-linecap": "round"
      };
      if (style.dash) attributes["stroke-dasharray"] = style.dash;
      for (const [name, value] of Object.entries(attributes)) line.setAttribute(name, value);
      sample.append(line);
      control.append(sample, element("span", "", style.label));
      control.setAttribute("aria-pressed", "true");
      control.addEventListener("click", () => {
        if (!state.types.delete(id)) state.types.add(id);
        control.setAttribute("aria-pressed", String(state.types.has(id)));
        refresh();
      });
      return control;
    });
    byId("relation-types").replaceChildren(...filters);
  }

  function show(preferredId) {
    const linkedId = characterById.has(preferredId) ? preferredId : null;
    if (graph) {
      if (linkedId && linkedId !== state.selectedId) selectCharacter(linkedId, { focusGraph: true });
      return;
    }
    graph = window.JianghuGraph.create(byId("relationship-graph"), {
      onSelect: id => selectCharacter(id)
    });
    initSearch();
    initFilters();
    if (window.matchMedia("(max-width: 735px)").matches) byId("ink-legend").open = false;
    byId("graph-zoom-in").addEventListener("click", () => graph.zoom(1.24));
    byId("graph-zoom-out").addEventListener("click", () => graph.zoom(1 / 1.24));
    byId("graph-reset").addEventListener("click", () => graph.reset());
    neighborsButton.addEventListener("click", () => {
      state.neighborsOnly = !state.neighborsOnly;
      refresh();
      graph.reset();
    });
    if (linkedId) state.selectedId = linkedId;
    refresh();
    const smallScreen = window.matchMedia("(max-width: 735px)").matches;
    graph.focus(linkedId || "guojing", smallScreen ? 0.43 : 0.68);
  }

  window.JianghuExplorer = { show };
})();
