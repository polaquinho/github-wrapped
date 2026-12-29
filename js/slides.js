// Convierte el resumen en tarjetas. Todo el texto externo entra como nodo de texto, nunca como HTML.
(function (root) {
  const { weekdayIndex } = root.Stats;
  const SVG = "http://www.w3.org/2000/svg";

  // Con menos días activos, hablar de "tu mes" o "tu día" no dice nada.
  const MIN_RHYTHM_DAYS = 7;

  let t = root.TEXTS.en;

  const format = (n) => n.toLocaleString(t.locale, { useGrouping: "always" });
  const plural = (n, [one, many]) => (n === 1 ? one : many);
  const count = (n, forms) => `${format(n)} ${plural(n, forms)}`;
  const contributions = (n) => count(n, t.contribution);
  const longDate = (date) => t.date(Number(date.slice(8)), t.months[Number(date.slice(5, 7)) - 1]);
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
    svg.setAttribute("aria-label", t.heatmap);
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
        h("span", { class: "row-value" }, count(item.count, t.repo)),
        h("div", { class: "row-bar", style: { "--size": item.count / max, "--delay": `${i * 80}ms` } }))));
  }

  const intro = ({ user, year }) => slide("green",
    h("img", { class: "avatar", src: user.avatar, alt: "", width: "120", height: "120" }),
    h("h2", {}, t.intro(user.name, year)),
    h("p", {}, t.introText));

  const total = ({ contributions: c }) => slide("lime",
    h("p", {}, t.totalBefore),
    h("p", { class: "huge", "data-count": c.total }, format(c.total)),
    h("h2", {}, plural(c.total, t.contribution)),
    heatmap(c.days),
    h("p", {}, t.activeDays(format(c.activeDays), count(c.elapsedDays, t.day))));

  const streak = ({ contributions: c }) => slide("orange",
    h("p", {}, t.streakBefore),
    h("p", { class: "huge" }, format(c.streak.length)),
    h("h2", {}, plural(c.streak.length, t.streakUnit)),
    h("p", {}, c.streak.length === 1 ? t.streakOn(longDate(c.streak.from)) : t.streakRange(longDate(c.streak.from), longDate(c.streak.to))),
    h("p", { class: "aside" }, t.bestDay(longDate(c.bestDay.date), contributions(c.bestDay.count))));

  const rhythm = ({ contributions: c }) => slide("lilac",
    h("h2", {}, t.topMonth(capitalize(t.months[c.topMonth]))),
    columns(t.months, c.byMonth, c.topMonth, 3),
    h("h2", { class: "second" }, t.topWeekday(t.weekdays[c.topWeekday])),
    columns(t.weekdays, c.byWeekday, c.topWeekday, 3));

  const languages = ({ repos }) => slide("blue",
    h("h2", {}, (repos.languages.length === 1 ? t.onlyLanguage : t.topLanguage)(repos.languages[0].name)),
    rows(repos.languages.slice(0, 5)),
    h("p", { class: "aside" }, t.languageNote));

  const topRepo = ({ repos }) => slide("pink",
    h("p", {}, repos.activeCount === 1 ? t.onlyRepo : t.topRepo),
    h("h2", { class: "repo-name" }, repos.top.name),
    repos.top.description ? h("blockquote", { class: "quote" }, t.quote(repos.top.description)) : null,
    h("dl", { class: "facts" },
      repos.top.language ? fact(t.facts.language, repos.top.language) : null,
      repos.top.stargazers_count > 0 ? fact(t.repoStars, format(repos.top.stargazers_count)) : null,
      repos.activeCount > 1 ? fact(t.activeRepos, format(repos.activeCount)) : null,
      repos.createdCount > 0 ? fact(t.newRepos, format(repos.createdCount)) : null));

  const teamwork = ({ pullRequests, issues }) => slide("green",
    h("h2", {}, t.teamwork),
    h("dl", { class: "facts big" },
      !pullRequests ? null : fact(plural(pullRequests, t.pullRequests), format(pullRequests)),
      !issues ? null : fact(plural(issues, t.issues), format(issues))));

  function personaSlide({ persona: { id, value } }) {
    const [name, why] = t.personas[id];
    return slide("orange",
      h("p", {}, t.personaBefore),
      h("h2", { class: "persona" }, name),
      h("p", {}, why(value === undefined ? "" : format(value))));
  }

  function fact(label, value) {
    return h("div", {}, h("dt", {}, label), h("dd", {}, value));
  }

  // Pares [etiqueta, valor] que comparten la tarjeta final y la imagen descargable.
  function summaryFacts({ contributions: c, repos, pullRequests, issues }, texts) {
    t = texts;
    return [
      c && [t.facts.contributions, format(c.total)],
      c && [t.facts.streak, count(c.streak.length, t.day)],
      c && c.total > 0 && [t.facts.month, capitalize(t.months[c.topMonth])],
      repos.languages[0] && [t.facts.language, repos.languages[0].name],
      [t.activeRepos, format(repos.activeCount)],
      [t.newRepos, format(repos.createdCount)],
      pullRequests !== null && [t.facts.pullRequests, format(pullRequests)],
      issues !== null && [t.facts.issues, format(issues)],
      [t.facts.stars, format(repos.stars)],
    ].filter(Boolean);
  }

  function summary(data) {
    const { user, year, persona } = data;
    return slide("lime",
      h("div", { class: "who" },
        h("img", { class: "avatar small", src: user.avatar, alt: "", width: "64", height: "64" }),
        h("div", {}, h("h2", {}, `@${user.login}`), h("p", {}, `${t.personas[persona.id][0]}, ${year}`))),
      h("dl", { class: "facts" }, ...summaryFacts(data, t).map(([label, value]) => fact(label, value))));
  }

  function buildSlides(data, texts) {
    t = texts;
    const { contributions: c, repos, pullRequests, issues, persona } = data;
    const quiet = persona.id === "stealth";
    return [
      intro(data),
      c && (c.total > 0 || quiet) && total(data),
      c && c.streak.length > 1 && streak(data),
      c && c.activeDays >= MIN_RHYTHM_DAYS && rhythm(data),
      repos.activeCount > 1 && repos.languages.length > 0 && languages(data),
      repos.top && topRepo(data),
      (pullRequests || issues) && teamwork(data),
      personaSlide(data),
      summary(data),
    ].filter(Boolean);
  }

  root.Slides = { buildSlides, summaryFacts, format };
})(globalThis);
