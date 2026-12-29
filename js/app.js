// Une todo: formulario, navegación entre tarjetas y etiquetas flotantes.
(function () {
  const $ = (id) => document.getElementById(id);
  const VALID_USERNAME = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const year = Stats.wrappedYear();

  let slides = [];
  let current = 0;
  let busy = false;

  $("home-year").textContent = year;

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

  function show(index) {
    current = Math.max(0, Math.min(slides.length - 1, index));
    hideTooltip();
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
    [...$("progress").children].forEach((bar, i) => bar.classList.toggle("done", i <= current));
    const slide = slides[current];
    $("story").dataset.theme = slide.classList[1];
    $("position").textContent = `${current + 1} de ${slides.length}`;
    $("prev").disabled = current === 0;
    $("next").textContent = current === slides.length - 1 ? "Otro usuario" : "Siguiente";
    slide.scrollTop = 0;
    slide.focus({ preventScroll: true });
    slide.querySelectorAll("[data-count]").forEach(countUp);
  }

  function next() {
    if (current === slides.length - 1) exit();
    else show(current + 1);
  }

  function exit() {
    $("story").hidden = true;
    $("home").hidden = false;
    hideTooltip();
    history.replaceState(null, "", location.pathname + location.search);
    $("username").select();
  }

  async function load(username) {
    if (busy) return;
    $("message").textContent = "";
    if (!VALID_USERNAME.test(username)) {
      $("message").textContent = username ? "Un usuario de GitHub solo lleva letras, números y guiones." : "Escribe un usuario de GitHub.";
      $("username").focus();
      return;
    }
    busy = true;
    $("submit").disabled = true;
    $("message").textContent = `Buscando el año de ${username}…`;
    try {
      const raw = await Api.fetchUserYear(username, year);
      slides = Slides.buildSlides(Stats.buildSummary(raw, year, localToday()));
      $("slides").replaceChildren(...slides);
      $("progress").replaceChildren(...slides.map(() => document.createElement("span")));
      $("message").textContent = "";
      $("home").hidden = true;
      $("story").hidden = false;
      history.replaceState(null, "", `#${raw.user.login}`);
      show(0);
    } catch (error) {
      if (!(error instanceof Api.WrappedError)) console.error(error);
      $("message").textContent = error instanceof Api.WrappedError ? error.message : "Algo ha fallado al preparar el resumen. Prueba otra vez.";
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
  $("next").addEventListener("click", next);
  $("prev").addEventListener("click", () => show(current - 1));
  $("exit").addEventListener("click", exit);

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
  loadFromHash();
})();
