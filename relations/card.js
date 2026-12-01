(() => {
  const cardWidth = 720;
  const textLeft = 170;
  const textWidth = 489;
  const lineHeight = 37;
  let view;
  let previousFocus;
  let cardName;

  function createDialog() {
    const dialog = document.createElement("dialog");
    dialog.className = "jianghu-card-dialog";
    dialog.setAttribute("aria-labelledby", "jianghu-card-title");
    dialog.innerHTML = `
      <div class="jianghu-card-layout">
        <div class="jianghu-card-header">
          <h2 id="jianghu-card-title"></h2>
          <button class="jianghu-card-close" type="button" aria-label="关闭人物名片" autofocus>×</button>
        </div>
        <div class="jianghu-card-preview">
          <canvas role="img" aria-label="人物名片预览" aria-describedby="jianghu-card-description"></canvas>
          <p id="jianghu-card-description" class="sr-only"></p>
        </div>
        <div class="jianghu-card-footer">
          <span class="jianghu-card-status" role="status"></span>
          <button class="jianghu-card-download" type="button">下载 PNG</button>
        </div>
      </div>
    `;
    document.body.append(dialog);

    const close = dialog.querySelector(".jianghu-card-close");
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("close", () => {
      if (!dialog.open && previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    });

    const canvas = dialog.querySelector("canvas");
    const status = dialog.querySelector(".jianghu-card-status");
    dialog.querySelector(".jianghu-card-download").addEventListener("click", () => {
      downloadCard(canvas, status);
    });

    return {
      dialog,
      canvas,
      status,
      title: dialog.querySelector("h2"),
      description: dialog.querySelector("#jianghu-card-description")
    };
  }

  function downloadCard(canvas, status) {
    const name = cardName.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "").slice(0, 80);
    canvas.toBlob(blob => {
      if (!blob) {
        status.textContent = "生成失败，请重试。";
        return;
      }

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `江湖纪行-${name || "人物名片"}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      status.textContent = "PNG 已生成";
    }, "image/png");
  }

  function wrapText(context, text) {
    const lines = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let line = "";
      for (const char of paragraph) {
        if (line && context.measureText(line + char).width > textWidth) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
      lines.push(line);
    }
    return lines;
  }

  function drawCard(canvas, name, fields) {
    const style = getComputedStyle(document.documentElement);
    const paper = style.getPropertyValue("--paper").trim() || "#f6f2e8";
    const lightPaper = style.getPropertyValue("--paper-light").trim() || "#fcf9f0";
    const ink = style.getPropertyValue("--ink").trim() || "#183638";
    const softInk = style.getPropertyValue("--ink-soft").trim() || "#405756";
    const vermilion = style.getPropertyValue("--vermilion").trim() || "#ac4833";
    const line = style.getPropertyValue("--line-strong").trim() || "#c8bfaa";
    const serif = style.getPropertyValue("--serif").trim() || "serif";
    const sans = style.getPropertyValue("--sans").trim() || "sans-serif";
    const context = canvas.getContext("2d");
    const bodyFont = `25px ${sans}`;
    context.font = bodyFont;
    const rows = fields.map(([label, value]) => ({ label, lines: wrapText(context, value) }));
    const contentHeight = rows.reduce((height, row) => height + row.lines.length * lineHeight + 21, 0);
    const cardHeight = Math.max(360, 246 + contentHeight);

    canvas.width = cardWidth;
    canvas.height = cardHeight;

    const background = context.createLinearGradient(0, 0, cardWidth, cardHeight);
    background.addColorStop(0, lightPaper);
    background.addColorStop(1, paper);
    context.fillStyle = background;
    context.fillRect(0, 0, cardWidth, cardHeight);

    context.strokeStyle = line;
    context.lineWidth = 1.5;
    context.strokeRect(23, 23, cardWidth - 46, cardHeight - 46);
    context.fillStyle = ink;
    context.fillRect(58, 201, 604, 2);

    context.textBaseline = "top";
    context.font = `700 26px ${serif}`;
    context.fillText("江湖纪行", 58, 52);
    context.font = `21px ${sans}`;
    context.fillStyle = softInk;
    context.textAlign = "right";
    context.fillText("人物名片", 662, 55);
    context.textAlign = "left";

    context.font = `700 66px ${serif}`;
    context.fillStyle = ink;
    context.fillText(name, 58, 110, 515);

    context.fillStyle = vermilion;
    context.fillRect(602, 114, 60, 60);
    context.strokeStyle = lightPaper;
    context.lineWidth = 1;
    context.strokeRect(607, 119, 50, 50);
    context.font = `700 34px ${serif}`;
    context.fillStyle = lightPaper;
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("侠", 632, 144);
    context.textAlign = "left";
    context.textBaseline = "top";

    let top = 230;
    for (const row of rows) {
      context.font = `700 21px ${sans}`;
      context.fillStyle = vermilion;
      context.fillText(row.label, 58, top + 2);

      context.font = bodyFont;
      context.fillStyle = ink;
      for (const lineText of row.lines) {
        context.fillText(lineText, textLeft, top);
        top += lineHeight;
      }

      top += 21;
    }
  }

  function open(character, bookTitles = []) {
    if (!character?.name) return;
    if (!view) view = createDialog();
    if (!view.dialog.open) previousFocus = document.activeElement;

    cardName = character.name;
    const fields = [
      ["别号", character.alias],
      ["门派", character.faction],
      ["身份", character.role],
      ["作品", bookTitles.map(title => `《${title}》`).join("、")],
      ["武学", character.skills?.join("、")],
      ["生平", character.bio]
    ].filter(([, value]) => typeof value === "string" && value.trim());

    view.title.textContent = `${cardName}的人物名片`;
    view.description.textContent = fields.map(([label, value]) => `${label}　${value}`).join("\n");
    view.status.textContent = "";
    drawCard(view.canvas, cardName, fields);

    if (!view.dialog.open) view.dialog.showModal();
  }

  window.JianghuCard = { open };
})();
