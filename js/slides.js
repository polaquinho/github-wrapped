// Convierte el resumen en tarjetas. Todo el texto externo entra como nodo de texto, nunca como HTML.
(function (root) {
  const { MONTHS, WEEKDAYS, weekdayIndex } = root.Stats;
  const SVG = "http://www.w3.org/2000/svg";

  const format = (n) => n.toLocaleString("es-ES", { useGrouping: "always" });
  const count = (n, one, many) => `${format(n)} ${n === 1 ? one : many}`;
  const contributions = (n) => count(n, "contribución", "contribuciones");
  const longDate = (date) => `${Number(date.slice(8))} de ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
  const capitalize = (text) => text[0].toUpperCase() + text.slice(1);

  function h(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (key === "style") for (const [name, v] of Object.entries(value)) node.style.setProperty(name, v);
      else node.setAttribute(key, value);
    }
    node.append(...children.filter((child) => child !== null));
    return node;
  }

  function slide(theme, ...children) {
    return h("section", { class: `slide ${theme}`, tabindex: "-1" }, h("div", { class: "content" }, ...children));
  }

  function heatmap(days) {
    const CELL = 10;
    const STEP = 12;
    const offset = weekdayIndex(days[0].date);
    const weeks = Math.ceil((offset + days.length) / 7);
    const svg = document.createElementNS(SVG, "svg");
    svg.setAttribute("viewBox", `0 0 ${weeks * STEP - 2} ${7 * STEP - 2}`);
    svg.setAttribute("class", "heatmap");
    svg.setAttribute("role", "img");
    svg.setAttribute("aria-label", "Calendario de contribuciones del año, un cuadro por día");
    days.forEach((day, i) => {
      const position = offset + i;
      const week = Math.floor(position / 7);
      const rect = document.createElementNS(SVG, "rect");
      rect.setAttribute("x", week * STEP);
      rect.setAttribute("y", (position % 7) * STEP);
      rect.setAttribute("width", CELL);
      rect.setAttribute("height", CELL);
      rect.setAttribute("rx", 2);
      rect.setAttribute("class", `level-${day.level}`);
      rect.style.setProperty("--delay", `${week * 12}ms`);
      rect.dataset.tip = `${longDate(day.date)}: ${contributions(day.count)}`;
      svg.append(rect);
    });
    return svg;
  }

  function columns(labels, values, highlight, shortLength) {
    const max = Math.max(...values, 1);
    return h("div", { class: "columns" }, ...values.map((value, i) => {
      const bar = h("div", { class: i === highlight ? "bar top" : "bar", style: { "--size": value / max, "--delay": `${i * 40}ms` } });
      if (i === highlight) bar.append(h("span", { class: "bar-value" }, format(value)));
      return h("div", {
        class: "column", tabindex: "0", role: "img",
        "aria-label": `${labels[i]}: ${contributions(value)}`,
        "data-tip": `${capitalize(labels[i])}: ${contributions(value)}`,
      }, h("div", { class: "track" }, bar), h("span", { class: "tick" }, labels[i].slice(0, shortLength)));
    }));
  }

  function rows(items) {
    const max = Math.max(...items.map((item) => item.count));
    return h("ol", { class: "rows" }, ...items.map((item, i) =>
      h("li", {},
        h("span", { class: "row-name" }, item.name),
        h("span", { class: "row-value" }, count(item.count, "repo", "repos")),
        h("div", { class: "row-bar", style: { "--size": item.count / max, "--delay": `${i * 80}ms` } }))));
  }

  const intro = ({ user, year }) => slide("green",
    h("img", { class: "avatar", src: user.avatar, alt: "", width: "120", height: "120" }),
    h("h2", {}, `${user.name}, este fue tu ${year}`),
    h("p", {}, "Un repaso a tu actividad pública en GitHub."));

  const total = ({ contributions: c }) => slide("lime",
    h("p", {}, "Este año sumaste"),
    h("p", { class: "huge", "data-count": c.total }, format(c.total)),
    h("h2", {}, c.total === 1 ? "contribución" : "contribuciones"),
    heatmap(c.days),
    h("p", {}, `Hubo actividad en ${format(c.activeDays)} de ${count(c.elapsedDays, "día", "días")}.`));

  const streak = ({ contributions: c }) => slide("orange",
    h("p", {}, "Tu racha más larga"),
    h("p", { class: "huge" }, format(c.streak.length)),
    h("h2", {}, c.streak.length === 1 ? "día" : "días seguidos"),
    h("p", {}, c.streak.length === 1 ? `Fue el ${longDate(c.streak.from)}.` : `Del ${longDate(c.streak.from)} al ${longDate(c.streak.to)}.`),
    h("p", { class: "aside" }, `Tu día más intenso fue el ${longDate(c.bestDay.date)}, con ${contributions(c.bestDay.count)}.`));

  const rhythm = ({ contributions: c }) => slide("lilac",
    h("h2", {}, `${capitalize(MONTHS[c.topMonth])} fue tu mes`),
    columns(MONTHS, c.byMonth, c.topMonth, 3),
    h("h2", { class: "second" }, `Y el ${WEEKDAYS[c.topWeekday]}, tu día`),
    columns(WEEKDAYS, c.byWeekday, c.topWeekday, 3));

  const languages = ({ repos }) => slide("blue",
    h("h2", {}, repos.languages.length === 1 ? `Todo fue ${repos.languages[0].name}` : `Lo tuyo es ${repos.languages[0].name}`),
    rows(repos.languages.slice(0, 5)),
    h("p", { class: "aside" }, "Según el lenguaje principal de tus repos públicos activos, sin contar forks."));

  const topRepo = ({ repos }) => slide("pink",
    h("p", {}, "Tu repo más destacado"),
    h("h2", { class: "repo-name" }, repos.top.name),
    repos.top.description ? h("p", {}, repos.top.description) : null,
    h("dl", { class: "facts" },
      fact("Estrellas del repo", format(repos.top.stargazers_count)),
      fact("Repos activos", format(repos.activeCount)),
      fact("Repos nuevos", format(repos.createdCount))));

  const teamwork = ({ pullRequests, issues }) => slide("green",
    h("h2", {}, "Así participaste en proyectos"),
    h("dl", { class: "facts big" },
      pullRequests === null ? null : fact(pullRequests === 1 ? "Pull request abierta" : "Pull requests abiertas", format(pullRequests)),
      issues === null ? null : fact(issues === 1 ? "Issue abierta" : "Issues abiertas", format(issues))));

  const persona = ({ persona: p }) => slide("orange",
    h("p", {}, "Tu perfil del año"),
    h("h2", { class: "persona" }, p.name),
    h("p", {}, p.why));

  function fact(label, value) {
    return h("div", {}, h("dt", {}, label), h("dd", {}, value));
  }

  function summary({ user, year, contributions: c, repos, pullRequests, persona: p }) {
    const facts = [
      c && fact("Contribuciones", format(c.total)),
      c && fact("Mejor racha", count(c.streak.length, "día", "días")),
      c && c.total > 0 && fact("Mejor mes", capitalize(MONTHS[c.topMonth])),
      repos.languages[0] && fact("Lenguaje", repos.languages[0].name),
      fact("Repos activos", format(repos.activeCount)),
      pullRequests !== null && fact("Pull requests", format(pullRequests)),
      fact("Estrellas en total", format(repos.stars)),
    ].filter(Boolean);
    return slide("lime",
      h("div", { class: "who" },
        h("img", { class: "avatar small", src: user.avatar, alt: "", width: "64", height: "64" }),
        h("div", {}, h("h2", {}, `@${user.login}`), h("p", {}, `${p.name}, ${year}`))),
      h("dl", { class: "facts" }, ...facts));
  }

  function buildSlides(data) {
    const { contributions: c, repos, pullRequests, issues } = data;
    const hasActivity = c && c.total > 0;
    return [
      intro(data),
      c && total(data),
      hasActivity && streak(data),
      hasActivity && rhythm(data),
      repos.languages.length > 0 && languages(data),
      repos.top && topRepo(data),
      (pullRequests || issues) && teamwork(data),
      persona(data),
      summary(data),
    ].filter(Boolean);
  }

  root.Slides = { buildSlides, format };
})(globalThis);
