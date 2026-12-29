// Cálculos puros: reciben datos y devuelven datos. No tocan la red ni la página.
(function (root) {
  // En noviembre y diciembre se resume el año en curso; el resto del año, el anterior.
  function wrappedYear(now = new Date()) {
    return now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1;
  }

  // 0 = lunes ... 6 = domingo
  function weekdayIndex(date) {
    return (new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7;
  }

  function indexOfMax(values) {
    return values.indexOf(Math.max(...values));
  }

  function longestStreak(days) {
    let best = { length: 0, from: null, to: null };
    let start = null;
    let length = 0;
    for (const day of days) {
      if (day.count === 0) {
        length = 0;
        continue;
      }
      if (length === 0) start = day.date;
      length += 1;
      if (length > best.length) best = { length, from: start, to: day.date };
    }
    return best;
  }

  function contributionStats(allDays, today) {
    const days = allDays.filter((day) => day.date <= today);
    const byMonth = Array(12).fill(0);
    const byWeekday = Array(7).fill(0);
    let total = 0;
    let activeDays = 0;
    let bestDay = null;
    for (const day of days) {
      total += day.count;
      if (day.count > 0) activeDays += 1;
      byMonth[Number(day.date.slice(5, 7)) - 1] += day.count;
      byWeekday[weekdayIndex(day.date)] += day.count;
      if (day.count > 0 && (!bestDay || day.count > bestDay.count)) bestDay = day;
    }
    return {
      days: allDays,
      total,
      activeDays,
      elapsedDays: days.length,
      bestDay,
      byMonth,
      byWeekday,
      topMonth: total ? indexOfMax(byMonth) : null,
      topWeekday: total ? indexOfMax(byWeekday) : null,
      weekendShare: total ? (byWeekday[5] + byWeekday[6]) / total : 0,
      streak: longestStreak(days),
    };
  }

  function repoStats(repos, year) {
    const own = repos.filter((repo) => !repo.fork);
    const active = own.filter((repo) =>
      Number(repo.created_at.slice(0, 4)) <= year && Number((repo.pushed_at || repo.created_at).slice(0, 4)) >= year);
    const created = own.filter((repo) => Number(repo.created_at.slice(0, 4)) === year);

    const counts = new Map();
    for (const repo of active) {
      if (repo.language) counts.set(repo.language, (counts.get(repo.language) || 0) + 1);
    }
    const languages = [...counts]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const top = [...active].sort((a, b) =>
      b.stargazers_count - a.stargazers_count || (b.pushed_at || "").localeCompare(a.pushed_at || ""))[0] || null;

    return {
      activeCount: active.length,
      createdCount: created.length,
      stars: own.reduce((sum, repo) => sum + repo.stargazers_count, 0),
      languages,
      top,
    };
  }

  // El calendario puede llegar con retraso: si hay un repo con cambios posteriores
  // al último día con contribuciones, conviene pedirlo de nuevo.
  function looksOutdated(days, repos, year) {
    const lastActive = days.reduce((last, day) => (day.count > 0 && day.date > last ? day.date : last), "");
    return repos.some((repo) => {
      const pushed = (repo.pushed_at || "").slice(0, 10);
      return !repo.fork && pushed.startsWith(String(year)) && pushed > lastActive;
    });
  }

  // Devuelve qué perfil encaja y la cifra que lo explica; los textos están en i18n.js.
  // Gana el primero que se cumple, así que el orden importa.
  function pickPersona({ contributions: c, repos, pullRequests, issues }) {
    const percent = (share) => Math.round(share * 100);
    const nothing = !(c && c.total) && !repos.activeCount && !pullRequests && !issues;
    if (nothing) return { id: "stealth" };
    if (c && c.streak.length >= 30) return { id: "streak", value: c.streak.length };
    if (pullRequests >= 50) return { id: "collaborator", value: pullRequests };
    if (c && c.total >= 20 && c.weekendShare >= 0.35) return { id: "weekend", value: percent(c.weekendShare) };
    if (repos.languages.length >= 5) return { id: "polyglot", value: repos.languages.length };
    if (c && c.total >= 20 && c.bestDay.count / c.total >= 0.15) return { id: "sprinter", value: percent(c.bestDay.count / c.total) };
    if (repos.createdCount >= 5) return { id: "explorer", value: repos.createdCount };
    if (repos.createdCount > 0 && !(c && c.total >= 50)) return { id: "fresh", value: repos.createdCount };
    return { id: "steady" };
  }

  function buildSummary(raw, year, today) {
    const summary = {
      year,
      user: raw.user,
      contributions: raw.days ? contributionStats(raw.days, today) : null,
      repos: repoStats(raw.repos, year),
      pullRequests: raw.pullRequests,
      issues: raw.issues,
    };
    summary.persona = pickPersona(summary);
    return summary;
  }

  const api = { wrappedYear, weekdayIndex, longestStreak, contributionStats, repoStats, looksOutdated, pickPersona, buildSummary };
  if (typeof module !== "undefined") module.exports = api;
  else root.Stats = api;
})(globalThis);
