// Une todo: formulario, navegación entre tarjetas y etiquetas flotantes.
(function () {
  const $ = (id) => document.getElementById(id);
  const VALID_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const year = Stats.wrappedYear();

  let t = TEXTS.en;
  let summary = null;
  let message = null;
  let slides = [];
  let current = 0;
  let busy = false;

  function readLanguage() {
    try { return localStorage.getItem("wrapped:lang") === "es" ? "es" : "en"; } catch { return "en"; }
  }

  function setLanguage(lang) {
    t = TEXTS[lang];
    document.documentElement.lang = lang;
    document.querySelector('meta[name="description"]').content = t.description;
    document.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = t[node.dataset.i18n]; });
    $("home-title").textContent = t.homeTitle(year);
    $("controls").setAttribute("aria-label", t.cards);
    document.querySelectorAll(".lang").forEach((button) => {
      button.textContent = t.otherShort;
      button.lang = lang === "en" ? "es" : "en";
      button.setAttribute("aria-label", t.otherName);
      button.title = t.otherName;
    });
    renderMessage();
    if (summary) renderSlides();
  }

  function toggleLanguage(event) {
    const lang = t === TEXTS.en ? "es" : "en";
    try { localStorage.setItem("wrapped:lang", lang); } catch { /* bloqueado: el cambio dura hasta recargar */ }
    setLanguage(lang);
    event.currentTarget.focus();
  }

  // El mensaje se guarda como función para poder repintarlo al cambiar de idioma.
  function setMessage(getText) {
    message = getText;
    renderMessage();
  }

  function renderMessage() {
    $("message").textContent = message ? message() : "";
  }

  function errorText(code, value) {
    const text = t.errors[code];
    return typeof text === "function" ? text(value) : text;
  }

  function localToday() {
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
  }

  function countUp(node) {
    const target = Number(node.dataset.count);
    if (reducedMotion.matches || target < 10) return;
    const started = performance.now();
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, now - started) / 1100);
      node.textContent = Slides.format(Math.round(target * (1 - (1 - t) ** 4)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function renderSlides() {
    slides = Slides.buildSlides(summary, t);
    $("slides").replaceChildren(...slides);
    $("progress").replaceChildren(...slides.map(() => document.createElement("span")));
    show(current);
  }

  function show(index) {
    current = Math.max(0, Math.min(slides.length - 1, index));
    hideTooltip();
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
    [...$("progress").children].forEach((bar, i) => bar.classList.toggle("done", i <= current));
    const slide = slides[current];
    $("story").dataset.theme = slide.classList[1];
    $("position").textContent = t.position(current + 1, slides.length);
    $("prev").disabled = current === 0;
    const last = current === slides.length - 1;
    $("next").textContent = t.next;
    $("next").hidden = last;
    $("download").hidden = !last;
    $("download").textContent = t.download;
    $("controls").classList.toggle("last", last);
    slide.scrollTop = 0;
    slide.focus({ preventScroll: true });
    slide.querySelectorAll("[data-count]").forEach(countUp);
  }

  async function downloadImage() {
    const button = $("download");
    button.disabled = true;
    button.textContent = t.downloading;
    try {
      await SummaryImage.download(summary, t);
      button.textContent = t.download;
    } catch (error) {
      console.error(error);
      button.textContent = t.downloadError;
    } finally {
      button.disabled = false;
    }
  }

  function exit() {
    summary = null;
    $("story").hidden = true;
    $("home").hidden = false;
    hideTooltip();
    history.replaceState(null, "", location.pathname + location.search);
    $("username").select();
  }

  async function load(username) {
    if (busy) return;
    setMessage(null);
    if (!VALID_USERNAME.test(username)) {
      setMessage(() => errorText(username ? "invalid" : "empty"));
      $("username").focus();
      return;
    }
    busy = true;
    $("submit").disabled = true;
    setMessage(() => t.loading(username));
    try {
      const raw = await Api.fetchUserYear(username, year);
      summary = Stats.buildSummary(raw, year, localToday());
      current = 0;
      setMessage(null);
      $("home").hidden = true;
      $("story").hidden = false;
      history.replaceState(null, "", `#${raw.user.login}`);
      renderSlides();
    } catch (error) {
      if (!(error instanceof Api.WrappedError)) console.error(error);
      setMessage(() => errorText(error.code in t.errors ? error.code : "unknown", error.value));
    } finally {
      busy = false;
      $("submit").disabled = false;
    }
  }

  function showTooltip(target) {
    const tooltip = $("tooltip");
    tooltip.textContent = target.dataset.tip;
    tooltip.hidden = false;
    const box = target.getBoundingClientRect();
    const half = tooltip.offsetWidth / 2;
    const x = Math.max(half + 8, Math.min(innerWidth - half - 8, box.left + box.width / 2));
    tooltip.style.left = `${x}px`;
    tooltip.style.top = `${Math.max(tooltip.offsetHeight + 8, box.top - 6)}px`;
  }

  function hideTooltip() {
    $("tooltip").hidden = true;
  }

  function onTip(event) {
    const target = event.target.closest?.("[data-tip]");
    if (target) showTooltip(target);
    else hideTooltip();
  }

  function loadFromHash() {
    const username = location.hash.slice(1);
    if (!username) return;
    $("username").value = username;
    load(username);
  }

  $("form").addEventListener("submit", (event) => {
    event.preventDefault();
    load($("username").value.trim().replace(/^@/, ""));
  });
  $("next").addEventListener("click", () => show(current + 1));
  $("download").addEventListener("click", downloadImage);
  $("prev").addEventListener("click", () => show(current - 1));
  $("exit").addEventListener("click", exit);

  document.querySelectorAll(".lang").forEach((button) => button.addEventListener("click", toggleLanguage));

  document.addEventListener("keydown", (event) => {
    if ($("story").hidden) return;
    if (event.key === "ArrowRight" && current < slides.length - 1) show(current + 1);
    else if (event.key === "ArrowLeft") show(current - 1);
    else if (event.key === "Escape") exit();
  });

  let touchStart = null;
  $("slides").addEventListener("touchstart", (event) => { touchStart = event.touches[0]; }, { passive: true });
  $("slides").addEventListener("touchend", (event) => {
    const dx = event.changedTouches[0].clientX - touchStart.clientX;
    const dy = event.changedTouches[0].clientY - touchStart.clientY;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    if (dx > 0) show(current - 1);
    else if (current < slides.length - 1) show(current + 1);
  });

  document.addEventListener("pointerover", onTip);
  document.addEventListener("focusin", onTip);
  addEventListener("hashchange", loadFromHash);
  setLanguage(readLanguage());
  loadFromHash();
})();
