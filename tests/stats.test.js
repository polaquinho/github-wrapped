const test = require("node:test");
const assert = require("node:assert/strict");
const Stats = require("../js/stats.js");

const day = (date, count) => ({ date, count, level: count ? 1 : 0 });
const repo = (name, extra = {}) => ({
  name, fork: false, language: "Python", stargazers_count: 0,
  created_at: "2024-05-01T00:00:00Z", pushed_at: "2026-05-01T00:00:00Z", ...extra,
});

test("el año del resumen cambia en noviembre", () => {
  assert.equal(Stats.wrappedYear(new Date(2026, 11, 29)), 2026);
  assert.equal(Stats.wrappedYear(new Date(2027, 0, 5)), 2026);
  assert.equal(Stats.wrappedYear(new Date(2027, 9, 31)), 2026);
});

test("la racha más larga se corta en los días vacíos", () => {
  const days = [day("2026-01-01", 1), day("2026-01-02", 0), day("2026-01-03", 2), day("2026-01-04", 5), day("2026-01-05", 0)];
  assert.deepEqual(Stats.longestStreak(days), { length: 2, from: "2026-01-03", to: "2026-01-04" });
  assert.equal(Stats.longestStreak([]).length, 0);
});

test("las contribuciones se agrupan por mes y día de la semana, sin contar el futuro", () => {
  // El 5 de enero de 2026 fue lunes.
  const c = Stats.contributionStats([day("2026-01-05", 3), day("2026-01-10", 1), day("2026-02-01", 9)], "2026-01-31");
  assert.equal(c.total, 4);
  assert.equal(c.elapsedDays, 2);
  assert.equal(c.byMonth[0], 4);
  assert.equal(c.topWeekday, 0);
  assert.equal(c.weekendShare, 0.25);
  assert.equal(c.bestDay.date, "2026-01-05");
});

test("un año vacío no rompe nada", () => {
  const summary = Stats.buildSummary({ user: {}, repos: [], days: [day("2026-01-01", 0)], pullRequests: 0, issues: 0 }, 2026, "2026-12-29");
  assert.equal(summary.contributions.bestDay, null);
  assert.equal(summary.contributions.topMonth, null);
  assert.equal(summary.repos.top, null);
  assert.equal(summary.persona.id, "stealth");
});

test("sin datos de contribuciones también hay perfil", () => {
  const summary = Stats.buildSummary({ user: {}, repos: [repo("a")], days: null, pullRequests: null, issues: null }, 2026, "2026-12-29");
  assert.equal(summary.contributions, null);
  assert.equal(summary.persona.id, "steady");
});

test("los repos ignoran forks e inactivos", () => {
  const r = Stats.repoStats([
    repo("a", { stargazers_count: 2 }),
    repo("b", { stargazers_count: 7, language: "Go", created_at: "2026-02-01T00:00:00Z" }),
    repo("c", { language: "Go" }),
    repo("viejo", { stargazers_count: 100, pushed_at: "2025-01-01T00:00:00Z" }),
    repo("fork", { fork: true, stargazers_count: 999 }),
  ], 2026);
  assert.equal(r.activeCount, 3);
  assert.equal(r.createdCount, 1);
  assert.equal(r.stars, 109);
  assert.equal(r.top.name, "b");
  assert.deepEqual(r.languages, [{ name: "Go", count: 2 }, { name: "Python", count: 1 }]);
});

test("con un repo nuevo nunca sale el perfil de inactividad, aunque el calendario diga 0", () => {
  const nuevo = repo("nuevo", { created_at: "2026-12-29T00:00:00Z", pushed_at: "2026-12-29T00:00:00Z" });
  const summary = Stats.buildSummary({ user: {}, repos: [nuevo], days: [day("2026-12-29", 0)], pullRequests: 0, issues: 0 }, 2026, "2026-12-29");
  assert.deepEqual(summary.persona, { id: "fresh", value: 1 });
});

test("detecta un calendario atrasado respecto a los repos", () => {
  const nuevo = repo("nuevo", { pushed_at: "2026-12-29T10:00:00Z" });
  assert.equal(Stats.looksOutdated([day("2026-12-28", 4), day("2026-12-29", 0)], [nuevo], 2026), true);
  assert.equal(Stats.looksOutdated([day("2026-12-29", 3)], [nuevo], 2026), false);
  assert.equal(Stats.looksOutdated([], [repo("viejo", { pushed_at: "2025-03-01T00:00:00Z" })], 2026), false);
});
