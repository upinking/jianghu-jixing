(() => {
  "use strict";

  const featured = {
    qiaofeng: ["azhu", "duanyu", "xuzhu", "xiaoyuanshan", "murongfu"],
    guojing: ["huangrong", "hongqigong", "guoxiang", "yangkang", "ouyangfeng"],
    yangguo: ["xiaolongnv", "shendiao_bird", "guojing", "yangkang", "jinlunfawang"],
    zhangwuji: ["zhaomin", "zhangcuishan", "xiexun", "yangxiao", "miejueshishai"],
    linghuchong: ["renyingying", "fengqingyang", "yuebuqun", "xiangwentian", "dongfangbubai"],
    wei_xiaobao: ["shuang_er", "chen_jinnan", "kang_xi", "mao_shiba", "ao_bai"]
  };

  function make(parent, tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    parent.append(element);
    return element;
  }

  function bioPreview(bio) {
    if (bio.length <= 102) return bio;
    const excerpt = bio.slice(0, 102);
    const stop = excerpt.lastIndexOf("。");
    return stop >= 49 ? excerpt.slice(0, stop + 1) : excerpt + "…";
  }

  window.mountScrollBonds = mount => {
    mount.setAttribute("aria-labelledby", "home-bonds-title");
    mount.innerHTML = `
      <div class="home-bonds__inner">
        <h2 id="home-bonds-title">循人识江湖</h2>
        <div class="home-bonds__choices" role="toolbar" aria-label="选看人物"></div>
        <div class="home-bonds__spread" id="home-bonds-profile">
          <article class="home-bonds__profile" aria-labelledby="home-bonds-name"></article>
          <section class="home-bonds__acquaintances" aria-labelledby="home-bonds-acquaintances"></section>
        </div>
      </div>`;

    const { characters, relationships, books, relationStyles } = window.JianghuRelations;
    const bookById = new Map(books.map(book => [book.id, book]));
    const characterById = new Map(characters.map(character => [character.id, character]));
    const connections = new Map(characters.map(character => [character.id, new Map()]));
    for (const relation of relationships) {
      const from = connections.get(relation.source);
      const to = connections.get(relation.target);
      if (!from || !to || from === to) continue;
      if (!from.has(relation.target)) from.set(relation.target, relation);
      if (!to.has(relation.source)) to.set(relation.source, relation);
    }

    const choices = mount.querySelector(".home-bonds__choices");
    const profile = mount.querySelector(".home-bonds__profile");
    const acquaintances = mount.querySelector(".home-bonds__acquaintances");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const buttons = new Map();
    const previousCharacters = [];
    let activeChoice;
    let selected;

    function show(id, focusProfile = false) {
      const character = characterById.get(id);
      if (!character || id === selected) return;
      const previous = selected;
      selected = id;

      if (buttons.has(id)) activeChoice = id;
      for (const [choiceId, button] of buttons) {
        button.setAttribute("aria-pressed", String(choiceId === id));
        button.tabIndex = choiceId === activeChoice ? 0 : -1;
      }

      profile.replaceChildren();
      const entry = make(profile, "div", "home-bonds__entry");
      const titles = character.books.map(book => bookById.get(book)?.title).filter(Boolean);
      if (titles.length) {
        make(entry, "p", "home-bonds__books", titles.map(title => `《${title}》`).join(""));
      }
      const name = make(entry, "h3", "home-bonds__name", character.name);
      name.id = "home-bonds-name";
      name.tabIndex = -1;
      if (character.alias) make(entry, "p", "home-bonds__alias", character.alias);
      if (character.role || character.faction) {
        make(entry, "p", "home-bonds__role", character.role || character.faction.replaceAll(" / ", " · "));
      }
      if (character.bio) make(entry, "p", "home-bonds__bio", bioPreview(character.bio));

      const actions = make(profile, "div", "home-bonds__actions");
      const link = make(actions, "a", "home-bonds__link", "查看完整图谱");
      link.href = `?character=${encodeURIComponent(id)}#relations`;
      link.setAttribute("aria-label", `查看${character.name}的完整图谱`);
      make(link, "span", "home-bonds__link-arrow", "↗").setAttribute("aria-hidden", "true");

      const previousId = previousCharacters.at(-1);
      if (previousId) {
        const back = make(actions, "button", "home-bonds__back", `返回${characterById.get(previousId).name}`);
        back.type = "button";
        back.addEventListener("click", () => show(previousCharacters.pop(), true));
      }

      const direct = connections.get(id);
      const preferred = featured[id] ?? previousCharacters.slice(-1);
      const relatedIds = [...new Set([...preferred, ...direct.keys()])].filter(other => direct.has(other)).slice(0, 5);

      acquaintances.replaceChildren();
      const heading = make(acquaintances, "h3", "home-bonds__list-title", "交游与恩怨");
      heading.id = "home-bonds-acquaintances";
      if (relatedIds.length) {
        const list = make(acquaintances, "ul", "home-bonds__list");
        for (const otherId of relatedIds) {
          const relation = direct.get(otherId);
          const other = characterById.get(otherId);
          const relationship = relation.label || relationStyles[relation.type]?.label;
          const row = make(list, "li");
          const button = make(row, "button", "home-bonds__person");
          button.type = "button";
          make(button, "span", "home-bonds__person-name", other.name);
          if (relationship) make(button, "span", "home-bonds__relationship", relationship);
          make(button, "span", "home-bonds__person-arrow", "›").setAttribute("aria-hidden", "true");
          button.addEventListener("click", () => {
            previousCharacters.push(id);
            show(otherId, true);
          });
        }
      } else {
        make(acquaintances, "p", "home-bonds__empty", "暂无已收录的关系。");
      }

      if (previous && !reducedMotion.matches) {
        const frames = [{ opacity: .3, transform: "translateY(5px)" }, { opacity: 1, transform: "translateY(0)" }];
        entry.animate(frames, { duration: 230, easing: "ease-out" });
        acquaintances.lastElementChild.animate(frames, { duration: 280, easing: "ease-out" });
      }
      if (focusProfile) {
        name.focus({ preventScroll: true });
        if (name.getBoundingClientRect().top < 72) name.scrollIntoView({ block: "start" });
      }
    }

    function showFeatured(id) {
      if (id === selected) return;
      previousCharacters.length = 0;
      show(id);
    }

    for (const id of Object.keys(featured)) {
      const character = characterById.get(id);
      if (!character) continue;
      const choice = make(choices, "button", "home-bonds__choice", character.name);
      choice.type = "button";
      choice.setAttribute("aria-controls", "home-bonds-profile");
      choice.addEventListener("click", () => showFeatured(id));
      buttons.set(id, choice);
    }

    const choicesInOrder = [...buttons];
    choices.addEventListener("keydown", event => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const index = choicesInOrder.findIndex(([, button]) => button === event.target);
      if (index < 0) return;
      event.preventDefault();
      const direction = event.key === "ArrowLeft" ? -1 : 1;
      const [nextId, button] = choicesInOrder[(index + direction + choicesInOrder.length) % choicesInOrder.length];
      showFeatured(nextId);
      button.focus({ preventScroll: true });
    });

    show(choicesInOrder[0]?.[0] ?? characters[0]?.id);
  };
})();
