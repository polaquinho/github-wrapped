// Cálculos puros: reciben datos y devuelven datos. No tocan la red ni la página.
(function (root) {
  const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const WEEKDAYS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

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

  // Se devuelve el primer perfil que encaja, así que el orden importa.
  function pickPersona({ contributions: c, repos, pullRequests }) {
    if (c && c.total === 0) {
      return { name: "Modo sigiloso", why: "Ni una contribución pública este año. O descansas, o lo guardas en privado." };
    }
    if (c && c.streak.length >= 30) {
      return { name: "Racha imparable", why: `Encadenaste ${c.streak.length} días seguidos contribuyendo.` };
    }
    if (pullRequests >= 50) {
      return { name: "Alma colaborativa", why: `Abriste ${pullRequests} pull requests públicas.` };
    }
    if (c && c.total >= 20 && c.weekendShare >= 0.35) {
      return { name: "Código de finde", why: `El ${Math.round(c.weekendShare * 100)} % de tus contribuciones cayó en sábado o domingo.` };
    }
    if (repos.languages.length >= 5) {
      return { name: "Políglota", why: `Tus repos activos usan ${repos.languages.length} lenguajes principales distintos.` };
    }
    if (c && c.total >= 20 && c.bestDay.count / c.total >= 0.15) {
      return { name: "A golpe de sprint", why: `En un solo día hiciste el ${Math.round((c.bestDay.count / c.total) * 100)} % de tu año.` };
    }
    if (repos.createdCount >= 5) {
      return { name: "Mente inquieta", why: `Estrenaste ${repos.createdCount} repos en un año.` };
    }
    return { name: "Paso firme", why: "Sin extremos ni prisas: vas sumando a tu ritmo." };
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

  const api = { MONTHS, WEEKDAYS, wrappedYear, weekdayIndex, longestStreak, contributionStats, repoStats, pickPersona, buildSummary };
  if (typeof module !== "undefined") module.exports = api;
  else root.Stats = api;
})(globalThis);
