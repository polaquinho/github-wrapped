// Descarga de datos públicos. Sin token, GitHub permite 60 peticiones por hora e IP,
// por eso cada resultado se guarda durante la sesión.
(function (root) {
  const GITHUB = "https://api.github.com";
  const CONTRIBUTIONS = "https://github-contributions-api.jogruber.de/v4";
  const MAX_REPO_PAGES = 5;

  class WrappedError extends Error {}

  async function getJson(url) {
    let response;
    try {
      response = await fetch(url);
    } catch {
      throw new WrappedError("No se ha podido conectar. Revisa tu conexión y prueba otra vez.");
    }
    if (response.status === 404) throw new WrappedError("Ese usuario no existe en GitHub. Revisa cómo está escrito.");
    if (response.status === 403 || response.status === 429) {
      const reset = Number(response.headers.get("x-ratelimit-reset")) * 1000;
      const minutes = reset ? Math.max(1, Math.ceil((reset - Date.now()) / 60000)) : 60;
      throw new WrappedError(`GitHub ha llegado a su límite de consultas. Vuelve a probar en ${minutes} min.`);
    }
    if (!response.ok) throw new WrappedError(`El servicio ha respondido con un error (${response.status}). Prueba en un rato.`);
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

  function readCache(key) {
    try { return JSON.parse(sessionStorage.getItem(key)); } catch { return null; }
  }

  function writeCache(key, value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* sin espacio o bloqueado: seguimos sin caché */ }
  }

  async function fetchUserYear(username, year) {
    const key = `wrapped:${year}:${username.toLowerCase()}`;
    const cached = readCache(key);
    if (cached) return cached;

    const profile = await getJson(`${GITHUB}/users/${username}`);
    if (profile.type !== "User") throw new WrappedError("Eso es una organización. Prueba con el usuario de una persona.");

    const [repos, contributions, pullRequests, issues] = await Promise.all([
      getRepos(username, profile.public_repos),
      optional(getJson(`${CONTRIBUTIONS}/${username}?y=${year}`)),
      optional(countIssues(username, "pr", year)),
      optional(countIssues(username, "issue", year)),
    ]);

    const data = {
      user: { login: profile.login, name: profile.name || profile.login, avatar: profile.avatar_url },
      repos: repos.map(({ name, description, language, fork, stargazers_count, created_at, pushed_at }) =>
        ({ name, description, language, fork, stargazers_count, created_at, pushed_at })),
      days: contributions ? contributions.contributions : null,
      pullRequests,
      issues,
    };
    // Un resultado incompleto no se guarda, para poder reintentarlo.
    if (data.days && pullRequests !== null && issues !== null) writeCache(key, data);
    return data;
  }

  root.Api = { fetchUserYear, WrappedError };
})(globalThis);
