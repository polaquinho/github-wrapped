// Dibuja el resumen en un canvas y lo descarga como PNG. No se envía a ningún sitio.
(function (root) {
  const WIDTH = 1080;
  const HEIGHT = 1350;
  const MARGIN = 80;
  const CONTENT = WIDTH - MARGIN * 2;
  const AVATAR_TOP = 192;
  const BACKGROUND = "#d9ff66";
  const INK = "#0b2a20";
  const LEVEL_OPACITY = [0.1, 0.32, 0.54, 0.77, 1];
  const SITE = "polaquinho.github.io/github-wrapped";
  const FAMILY = '"Bricolage Grotesque", system-ui, sans-serif';

  function measure(ctx, text, { size, weight = 400 }) {
    ctx.font = `${weight} ${size}px ${FAMILY}`;
    ctx.letterSpacing = weight === 800 ? `${size * -0.03}px` : "0px";
    return ctx.measureText(text).width;
  }

  // Escribe una línea y reduce la letra lo necesario para que quepa.
  function write(ctx, text, x, y, { size, weight = 400, maxWidth = CONTENT }) {
    const width = measure(ctx, text, { size, weight });
    if (width > maxWidth) measure(ctx, text, { size: size * maxWidth / width, weight });
    ctx.fillText(text, x, y);
  }

  function box(ctx, x, y, width, height, radius) {
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
  }

  async function loadAvatar(url) {
    try {
      const response = await fetch(url);
      return response.ok ? await createImageBitmap(await response.blob()) : null;
    } catch {
      return null;
    }
  }

  function drawAvatar(ctx, avatar, login, top, size) {
    ctx.save();
    box(ctx, MARGIN, top, size, size, 14);
    if (avatar) {
      ctx.clip();
      ctx.drawImage(avatar, MARGIN, top, size, size);
    } else {
      ctx.fill();
      ctx.fillStyle = BACKGROUND;
      ctx.textAlign = "center";
      write(ctx, login[0].toUpperCase(), MARGIN + size / 2, top + size * 0.7, { size: size * 0.6, weight: 800 });
    }
    ctx.restore();
  }

  function drawHeatmap(ctx, days, top) {
    const offset = root.Stats.weekdayIndex(days[0].date);
    const step = CONTENT / Math.ceil((offset + days.length) / 7);
    const cell = step * 0.83;
    days.forEach((day, i) => {
      const position = offset + i;
      ctx.globalAlpha = LEVEL_OPACITY[day.level];
      box(ctx, MARGIN + Math.floor(position / 7) * step, top + (position % 7) * step, cell, cell, 3);
      ctx.fill();
    });
    ctx.globalAlpha = 1;
  }

  function drawFacts(ctx, facts, top) {
    const columns = 3;
    const gap = 40;
    const width = (CONTENT - gap * (columns - 1)) / columns;
    facts.forEach(([label, value], i) => {
      const x = MARGIN + (i % columns) * (width + gap);
      const y = top + Math.floor(i / columns) * 132;
      write(ctx, label, x, y, { size: 28, maxWidth: width });
      write(ctx, value, x, y + 52, { size: 48, weight: 800, maxWidth: width });
    });
  }

  // Si el número es corto, la palabra va a su lado para no dejar un hueco; si es largo, debajo.
  // Devuelve dónde empieza el calendario.
  function drawTotal(ctx, number, label) {
    const labelSize = 68;
    const gap = 24;
    const big = { size: 290, weight: 800 };
    const small = { size: labelSize, weight: 800 };
    const numberWidth = measure(ctx, number, big);
    if (numberWidth + gap + measure(ctx, label, small) <= CONTENT) {
      write(ctx, number, MARGIN - 8, 552, big);
      write(ctx, label, MARGIN - 8 + numberWidth + gap, 552, small);
      return 626;
    }
    write(ctx, number, MARGIN - 8, 502, { size: 240, weight: 800 });
    write(ctx, label, MARGIN, 606, small);
    return 650;
  }

  async function render(summary, t) {
    const { user, year, contributions: c, persona } = summary;
    const personaName = t.personas[persona.id][0];
    const [avatar] = await Promise.all([
      loadAvatar(user.avatar),
      ...[400, 800].map((weight) => document.fonts.load(`${weight} 40px "Bricolage Grotesque"`).catch(() => null)),
    ]);

    const canvas = document.createElement("canvas");
    canvas.width = WIDTH;
    canvas.height = HEIGHT;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = INK;

    write(ctx, t.imageTitle(year), MARGIN - 4, 142, { size: 88, weight: 800 });

    const avatarSize = 96;
    const nameX = MARGIN + avatarSize + 24;
    const nameWidth = WIDTH - MARGIN - nameX;
    drawAvatar(ctx, avatar, user.login, AVATAR_TOP, avatarSize);
    write(ctx, `@${user.login}`, nameX, AVATAR_TOP + 44, { size: 46, weight: 800, maxWidth: nameWidth });
    write(ctx, personaName, nameX, AVATAR_TOP + 84, { size: 30, maxWidth: nameWidth });

    const facts = root.Slides.summaryFacts(summary, t);
    if (c) {
      const heatmapTop = drawTotal(ctx, root.Slides.format(c.total), t.contribution[c.total === 1 ? 0 : 1]);
      drawHeatmap(ctx, c.days, heatmapTop);
      // El total ya va en grande; su hueco lo ocupan los días activos.
      facts.splice(0, 2, facts[1], [t.facts.activeDays, root.Slides.format(c.activeDays)]);
    } else {
      write(ctx, personaName, MARGIN, 600, { size: 200, weight: 800 });
    }
    drawFacts(ctx, facts, 846);

    const footer = { size: 34 };
    write(ctx, t.imageFooter, MARGIN, HEIGHT - 72, footer);
    write(ctx, SITE, MARGIN + measure(ctx, `${t.imageFooter} `, footer), HEIGHT - 72, { ...footer, weight: 800 });
    return canvas;
  }

  async function download(summary, t) {
    const canvas = await render(summary, t);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) throw new Error("No se ha podido crear la imagen");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `github-wrapped-${summary.year}-${summary.user.login}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
  }

  root.SummaryImage = { download };
})(globalThis);
