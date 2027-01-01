import { triage } from "./stalls.mjs";
import { join } from "node:path";
import {
  mkdirSync,
  writeFileSync,
  renameSync,
  lstatSync,
  realpathSync,
} from "node:fs";
import { randomUUID } from "node:crypto";
import { summarize } from "../../packages/ai/src/deck-performance-profiles.ts";
import { sides } from "../../packages/ai/src/deck-performance.ts";
import { slot, check } from "./plan.mjs";
import {
  status,
  run,
  now,
  reports,
  audit,
  tx,
  attemptBuilds,
} from "./store.mjs";

const label = (p, x) => [
  p.decks.runner[x.r].snapshot.name,
  p.decks.corp[x.c].snapshot.name,
];
function failures(j) {
  const builds = attemptBuilds(j);
  return j.db
    .prepare(
      `select a.id,a.n,c.name,c.state,a.error,a.details,a.started,a.ended,a.checked from attempts a join cases c using(n) where a.error is not null order by a.id`,
    )
    .all()
    .map((row) => {
      const x = slot(j.p, row.n);
      check(x.key === row.name && row.ended, "lab_failure_binding");
      const details = row.details ? JSON.parse(row.details) : {};
      const build = builds.get(row.id);
      return {
        ...row,
        revision: build ? build.revision : j.p.cfg.revision,
        buildNumber: build ? build.buildNumber : j.p.buildNumber,
        simulator: build ? build.simulator : j.package,
        details,
        block: x.b,
        decks: label(j.p, x),
        resolved: row.state === "verified",
        action:
          row.state === "verified"
            ? "Erfolgreich nachgeholt"
            : row.error === "action_limit"
              ? "Aktionsgrenze und Spielfortschritt prüfen"
              : row.error === "interrupted"
                ? "Wiederanlauf prüfen"
                : details.owner
                  ? "KI-Entscheidung prüfen"
                  : "Technische Ursache prüfen",
      };
    });
}
function longestPause(g, s) {
  if (g.pauses)
    return Math.max(
      0,
      ...g.pauses.filter((a) => a.side === s).map((a) => a.length),
    );
  let best = 0,
    n = 0;
  for (const t of g.turns)
    if (t.complete && t.side === s) {
      n = t.progress ? 0 : n + 1;
      best = Math.max(n, best);
    }
  return best;
}
function spread(a) {
  if (a.length < 2) return null;
  const avg = a.reduce((s, n) => s + n, 0) / a.length;
  return Math.sqrt(a.reduce((s, n) => s + (n - avg) ** 2, 0) / (a.length - 1));
}
const keys = ["economy", "throughput", "tempo", "flow", "effectiveness"];
export function profiles(games) {
  const groups = new Map();
  for (const { g, metrics } of games)
    for (const side of sides) {
      const deck = g.players[side],
        other = g.players[side === "corp" ? "runner" : "corp"];
      for (const opponent of [null, other]) {
        const k = JSON.stringify([side, deck.listHash, opponent?.listHash]);
        if (!groups.has(k))
          groups.set(k, {
            side,
            deck: deck.name,
            version: deck.deckVersion,
            opponent: opponent?.name ?? null,
            rows: [],
          });
        groups.get(k).rows.push({
          ...metrics[side],
          opponent_list_hash: other.listHash,
          won: g.winner === side,
          reason: g.reason,
          pause: longestPause(g, side),
        });
      }
    }
  return [...groups.values()].map(({ rows, ...group }) => {
    const results = summarize(rows);
    return {
      ...group,
      ...results,
      wins: rows.filter((r) => r.won).length,
      ends: Object.fromEntries(
        [...new Set(rows.map((r) => r.reason))].map((k) => [
          k,
          rows.filter((r) => r.reason === k).length,
        ]),
      ),
      longestPause: Math.max(...rows.map((r) => r.pause)),
      sd: Object.fromEntries(
        keys.map((k) => [
          k,
          spread(rows.map((r) => r[k]).filter(Number.isFinite)),
        ]),
      ),
    };
  });
}
function balanced(j, games) {
  const blocks = new Map();
  for (const g of games) blocks.set(g.x.b, (blocks.get(g.x.b) ?? 0) + 1);
  return games.filter((g) => blocks.get(g.x.b) === j.p.size);
}
export function compare(a, b) {
  check(
    a.p.cfg.seedSet === b.p.cfg.seedSet &&
      a.p.size === b.p.size &&
      a.p.decks.runner.length === b.p.decks.runner.length,
    "lab_incompatible_plan",
  );
  const base = audit(a),
    other = audit(b);
  const valid = new Map(other.map((r) => [r.x.key, r]));
  const pairs = base.filter((r) => valid.has(r.x.key));
  const matched = pairs.map((r) => valid.get(r.x.key));
  return {
    left: status(a),
    right: status(b),
    common: pairs.length,
    onlyLeft: base.length - pairs.length,
    onlyRight: other.length - pairs.length,
    settings: [a, b].map((j) => ({
      config: j.p.cfg,
      decks: sides.map((s) =>
        j.p.decks[s].map((d) => ({
          name: d.snapshot.name,
          hash: d.listHash,
          version: d.snapshot.deckVersion,
        })),
      ),
    })),
    before: profiles(pairs),
    after: profiles(matched),
  };
}
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const num = (n) =>
  n == null ? "–" : n.toLocaleString("de-DE", { maximumFractionDigits: 2 });
function html(d) {
  const { id, verified, stageTarget, failed, balancedGames, state } = d.status;
  const table = (head, rows) =>
    "<table><thead><tr>" +
    head.map((c) => "<th>" + escape(c) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (row) =>
          "<tr>" +
          row.map((c) => "<td>" + escape(c) + "</td>").join("") +
          "</tr>",
      )
      .join("") +
    "</tbody></table>";
  const profilesTable = (data) =>
    table(
      [
        "Seite",
        "Deck",
        "Gegner",
        "Spiele",
        "Siege",
        "Wirtschaft",
        "Durchsatz",
        "Tempo",
        "Spielfluss %",
        "Wirksamkeit",
        "Ohne Start",
        "Ohne Wirtschaft",
        "Ohne Fluss",
        "Längste Pause",
      ],
      data.map((r) => [
        r.side,
        r.deck,
        r.opponent ?? "Alle",
        r.games,
        r.wins,
        ...keys.map((k) => num(r[k])),
        r.neverStarted,
        r.missingEconomy,
        r.missingFlow,
        r.longestPause,
      ]),
    );
  return (
    '<!doctype html><html lang="de"><meta charset="utf-8"><title>NETGRID · ' +
    escape(id) +
    "</title><style>body{font:16px/1.5 system-ui;color:#12333c;margin:3%}table{border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}th,td{padding:7px;border-bottom:1px solid #c7d7de;text-align:right}td:nth-child(-n+3){text-align:left}th{background:#113744;color:white}tr:nth-child(even){background:#edf6f6}h2{color:#006958}</style><h1>NETGRID · " +
    escape(id) +
    "</h1><p>" +
    escape(state) +
    " · " +
    verified +
    " von " +
    stageTarget +
    " geprüft · " +
    failed +
    " offene Fehlfälle · " +
    balancedGames +
    " Spiele in vollständigen Blöcken</p><p>Letzte Revision " +
    escape(d.status.revision) +
    " · " +
    escape(d.at) +
    "</p><h2>Fehlerversuche</h2>" +
    table(
      [
        "Fall",
        "Paarung",
        "Fehler",
        "Zuständigkeit",
        "Gegenprobe",
        "Prüfhinweis",
      ],
      d.failures.map((f) => [
        f.name,
        f.decks.join(" / "),
        f.error,
        f.details.owner ?? "–",
        {
          reproduced: "Bestätigt",
          not_reproduced: "Nicht reproduziert",
          different_error: "Abweichender Fehler",
        }[f.details.diagnosis?.outcome] ?? "–",
        f.action,
      ]),
    ) +
    "<h2>Stillstände</h2><p>Vollständige eigene Züge in Folge ohne erfassten Fortschritt. Die Häufigkeit allein belegt keinen KI-Fehler. Ab 5 Zügen folgt die Fallliste. Ab 8 Zügen priorisiert das Labor die Diagnose.</p>" +
    table(
      [
        "Fall",
        "Seite",
        "Züge",
        "Wirtschaftsklicks",
        "Netto-Credits",
        "Beidseitig",
      ],
      d.stalls.candidates.flatMap((a) =>
        a.pauses
          .filter((v) => v.length >= d.stalls.thresholds.review)
          .map((v) => [
            a.case,
            v.side,
            v.from + "–" + v.to,
            v.clicks,
            v.net,
            v.overlap ? "Ja" : "Nein",
          ]),
      ),
    ) +
    "<h2>Ausgewogener Vergleich</h2>" +
    profilesTable(d.balanced) +
    "<h2>Alle geprüften Partien einschließlich Teilblöcken</h2>" +
    profilesTable(d.all) +
    "<p>Tempo in eigenen Zügen. Wirksamkeit in gewerteten Punkten je zehn eigene Züge. Fehlende Werte erscheinen als Strich. JSON enthält zusätzlich Streuung der bestimmbaren Einzelwerte, Sieggründe und Fallnummern.</p></html>"
  );
}
export function report(j, state) {
  const games = audit(j),
    s = status(j);
  const at = now(),
    dir = join(reports, j.id);
  mkdirSync(dir, { recursive: true });
  const data = {
    at,
    status: { ...s, report: null, state: state ?? s.state },
    conditions: j.p.cfg,
    failures: failures(j).map((f) =>
      s.storage === "session"
        ? { ...f, details: { owner: f.details.owner } }
        : f,
    ),
    stalls: triage(games),
    all: profiles(games),
    balanced: profiles(balanced(j, games)),
    cases: games.map(({ x, g, metrics, revision, buildNumber }) => ({
      case: x.key,
      revision,
      buildNumber,
      seed: x.seed,
      simulationRngSeed: x.simulationRngSeed,
      matchId: x.matchId,
      points: g.points,
      decks: label(j.p, x),
      winner: g.winner,
      reason: g.reason,
      metrics,
      pauses: sides.map((s) => longestPause(g, s)),
    })),
  };
  check(realpathSync(dir) === dir, "lab_report_directory");
  const stem = join(dir, "stand-aktuell");
  for (const suffix of [".json", ".html"]) {
    const old = lstatSync(stem + suffix, { throwIfNoEntry: false });
    check(
      !old || (s.report === stem + ".html" && old.isFile() && old.nlink === 1),
      "lab_report_conflict",
    );
  }
  data.status.report = stem + ".html";
  data.status.sequence = s.sequence + 1;
  for (const [suffix, body] of [
    [".json", JSON.stringify(data, null, 2)],
    [".html", html(data)],
  ]) {
    const temp = stem + "-" + randomUUID() + suffix + ".tmp";
    writeFileSync(temp, body, { flag: "wx" });
    renameSync(temp, stem + suffix);
  }
  j.db
    .prepare("update run set report=?,sequence=sequence+1")
    .run(stem + ".html");
  return { html: stem + ".html", json: stem + ".json" };
}
export function collect(j) {
  return tx(j.db, () => {
    check(
      !["running", "queued", "pausing", "stopping"].includes(run(j).state),
      "lab_still_active",
    );
    check(
      j.db.prepare("pragma quick_check").get().quick_check === "ok",
      "lab_sqlite_integrity",
    );
    const problems = failures(j);
    const games = audit(j);
    const failed = j.db
      .prepare("select name from cases where state='failed'")
      .all();
    check(
      failed.every((r) => problems.some((f) => f.name === r.name)),
      "lab_failure_evidence_missing",
    );
    const counts = Object.groupBy(
      problems.filter((r) => !r.resolved),
      (r) => r.error,
    );
    j.db
      .prepare(
        "update attempts set checked=? where error is not null and checked is null",
      )
      .run(now());
    const files = report(j);
    return {
      status: status(j),
      files,
      verifiedSides: games.length * 2,
      issues: failures(j),
      groups: Object.entries(counts).map(([error, a]) => ({
        error,
        cases: [...new Set(a.map((r) => r.name))],
      })),
    };
  });
}
