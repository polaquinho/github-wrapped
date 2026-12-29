// Descarga de datos públicos. Sin token, GitHub permite 60 peticiones por hora e IP,
// por eso cada resultado se guarda diez minutos.
(function (root) {
  const GITHUB = "https://api.github.com";
  const CONTRIBUTIONS = "https://github-contributions-api.jogruber.de/v4";
  const MAX_REPO_PAGES = 5;
  const CACHE_MS = 10 * 60 * 1000;

  // Lleva un código de error; el texto se elige en i18n.js según el idioma.
  class WrappedError extends Error {
    constructor(code, value) {
      super(code);
      this.code = code;
      this.value = value;
    }
  }

  async function getJson(url, options) {
    let response;
    try {
      response = await fetch(url, options);
    } catch {
      throw new WrappedError("network");
    }
    if (response.status === 404) throw new WrappedError("notFound");
    if (response.status === 403 || response.status === 429) {
      const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
      const minutes = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60000)) : 60;
      throw new WrappedError("rateLimit", minutes);
    }
    if (!response.ok) throw new WrappedError("server", response.status);
    return response.json();
  }

  // Para datos secundarios: si fallan, se omite su tarjeta en vez de romper el resumen.
  const optional = (promise) => promise.catch(() => null);

  async function getRepos(username, publicRepos) {
    const pages = Math.min(MAX_REPO_PAGES, Math.ceil(publicRepos / 100));
    const results = await Promise.all(Array.from({ length: pages }, (_, i) =>
      getJson(`${GITHUB}/users/${username}/repos?per_page=100&sort=pushed&page=${i + 1}`)));
    return results.flat();
  }

  async function countIssues(username, type, year) {
    const query = `author:${username} type:${type} created:${year}-01-01..${year}-12-31`;
    const result = await getJson(`${GITHUB}/search/issues?per_page=1&q=${encodeURIComponent(query)}`);
    return result.total_count;
  }

  // El servicio guarda copias de hasta una hora. Solo se le pide una nueva si la que da no cuadra con los repos.
  async function getDays(username, year, reposPromise) {
    const url = `${CONTRIBUTIONS}/${username}?y=${year}`;
    const [first, repos] = await Promise.all([getJson(url), reposPromise]);
    if (!root.Stats.looksOutdated(first.contributions, repos, year)) return first.contributions;
    const fresh = await optional(getJson(url, { headers: { "Cache-Control": "no-cache" } }));
    return (fresh || first).contributions;
  }

  function readCache(key) {
    try {
      const { savedAt, value } = JSON.parse(sessionStorage.getItem(key));
      return Date.now() - savedAt < CACHE_MS ? value : null;
    } catch {
      return null;
    }
  }

  function writeCache(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), value })); } catch { /* sin espacio o bloqueado: seguimos sin caché */ }
  }

  async function fetchUserYear(username, year) {
    const key = `wrapped:${year}:${username.toLowerCase()}`;
    const cached = readCache(key);
    if (cached) return cached;

    const profile = await getJson(`${GITHUB}/users/${username}`);
    if (profile.type !== "User") throw new WrappedError("organization");

    const reposPromise = getRepos(username, profile.public_repos);
    const [repos, days, pullRequests, issues] = await Promise.all([
      reposPromise,
      optional(getDays(username, year, reposPromise)),
      optional(countIssues(username, "pr", year)),
      optional(countIssues(username, "issue", year)),
    ]);

    const data = {
      user: { login: profile.login, name: profile.name || profile.login, avatar: profile.avatar_url },
      repos: repos.map(({ name, description, language, fork, stargazers_count, created_at, pushed_at }) =>
        ({ name, description, language, fork, stargazers_count, created_at, pushed_at })),
      days,
      pullRequests,
      issues,
    };
    // Un resultado incompleto no se guarda, para poder reintentarlo.
    if (data.days && pullRequests !== null && issues !== null) writeCache(key, data);
    return data;
  }

  root.Api = { fetchUserYear, WrappedError };
})(globalThis);
