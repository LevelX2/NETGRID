import { join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

const esc = (v) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
// A failed export can leave some of the files in place. Only reuse exact
// matches when retrying, preserving modified or unrelated reports.
const save = (file, s) => {
  try {
    writeFileSync(file, s, { flag: "wx" });
  } catch (e) {
    if (e.code !== "EEXIST" || readFileSync(file, "utf8") !== s) throw e;
  }
};
const title = (
  name,
) => `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(name)}</title>
<style>body{font:16px/1.5 system-ui;color:#162f42;margin:3vw auto;padding:0 2vw;max-width:1180px}h1,h2{line-height:1.2}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:.45em;border-bottom:1px solid #dfe6ea;vertical-align:top}th{background:#e8f4f4}summary,a{color:#006e69;font-weight:600}summary{cursor:pointer}details{margin:1em 0}div{overflow:auto}code{overflow-wrap:anywhere}</style><h1>${esc(name)}</h1>`;
const table = (head, rows) =>
  "<div><table><thead><tr>" +
  head.map((v) => "<th>" + esc(v) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (r) =>
        "<tr>" + r.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const describe = (v) =>
  `${v.side} · Zug ${v.from}–${v.to} (${v.length}) · ${v.clicks} Wirtschaftsklicks · ${v.net} Netto-Credits${v.overlap ? " · beidseitig" : ""}`;
const labels = {
  verified: "Analyse offen",
  reviewed: "Geprüft",
  open: "Rückfrage",
  cleaned: "Rohdaten entfernt",
  failed: "Diagnosefehler",
  cleaning: "Bereinigung prüfen",
};
export function overview(dir, j, scan, rows) {
  const base = join(dir, "stand-" + randomUUID().slice(0, 12));
  const all = [...scan.candidates, ...scan.observations];
  const json = base + ".json",
    html = base + ".html";
  const records = rows.map((r) => ({
    ...r,
    finding: r.finding ? JSON.parse(r.finding) : null,
  }));
  save(
    json,
    JSON.stringify(
      { job: j.id, revision: j.p.cfg.revision, ...scan, records },
      null,
      2,
    ),
  );
  const render = (a) => {
    const row = records.find((r) => r.name === a.case);
    return [
      a.case,
      a.decks.join(" / "),
      a.pauses.map(describe).join(" · ") || "–",
      a.pauses[0]?.repeated ?? "–",
      a.noStart.join(", ") || "–",
      a.alternateEnd ?? "–",
      row
        ? [labels[row.state], row.error, row.finding?.code, row.finding?.note]
            .filter(Boolean)
            .join(" · ")
        : a.pauses[0]?.length >= scan.thresholds.debug
          ? "Priorisiert"
          : a.pauses[0]?.length >= scan.thresholds.review
            ? "Prüfkandidat"
            : "Beobachtung",
    ];
  };
  save(
    html,
    title("Stillstände · " + j.id) +
      `<p>${scan.games} geprüfte Partien einschließlich Teilblöcken · ${scan.candidates.length} Kandidaten · ${scan.counts.debug} priorisiert. Eine Pause ist ein Prüfhinweis. Sie belegt keinen KI-Fehler.</p>
 <p>Schwellen in vollständigen eigenen Zügen: ${Object.values(scan.thresholds).join(" / ")}. Wiederholungen zählen Partien je Paarung und Seite ab der zweiten Schwelle einschließlich des aktuellen Falls.</p>` +
      records
        .filter((r) => r.hash)
        .map((r) => `<a href="${r.name}.html">${r.name}</a>`)
        .join(" · ") +
      table(
        [
          "Fall",
          "Runner / Korp",
          "Pausen",
          "Wiederholungen",
          "Ohne Start",
          "Sonderende",
          "Stand",
        ],
        all.map(render),
      ) +
      "</html>",
  );
  return {
    json,
    html,
    records: records.map((r) => ({
      case: r.name,
      state: r.state,
      error: r.error,
    })),
  };
}

export function evidenceRows(a, pause) {
  const own = a.index.filter(
    (v) =>
      v.turn >= pause.first && v.turn <= pause.last && v.side === pause.side,
  );
  const main = own.filter((v) => v.timing === pause.side + "_action.main");
  const gain = main.filter((v) => v.action === "gain_credit");
  return {
    ...pause,
    decisions: own.length,
    oneLegalAction: own.filter((v) => v.choices === 1).length,
    gain: gain.length,
    withRun: gain.filter((v) => v.offered.includes("start_run")).length,
    withInstall: gain.filter((v) => v.offered.includes("install_card")).length,
    creditsAtFirstDecision: own[0]?.creditsBefore,
    creditsAfterLastDecision: own.at(-1)?.creditsAfter,
    actionIndices: own.map((v) => v.actionIndex),
    repeatedActions: Object.entries(Object.groupBy(main, (v) => v.action))
      .map(([action, list]) => ({ action, count: list.length }))
      .sort((a, b) => b.count - a.count),
  };
}
export function caseFiles(dir, a, files) {
  const base = join(dir, a.case),
    html = base + ".html",
    dot = base + "-Dot.md",
    json = base + ".json";
  const pauses = a.pauses.map((v) => evidenceRows(a, v));
  save(json, JSON.stringify({ ...a, pauses }, null, 2));
  const body = pauses
    .map((p) => {
      const rows = a.index.filter(
        (v) => v.turn >= p.first - 2 && v.turn <= p.last,
      );
      return (
        "<h2>" +
        esc(describe(p)) +
        "</h2><p>" +
        esc(
          `${p.decisions} Entscheidungen dieser Seite, davon ${p.oneLegalAction} mit nur einer legalen Aktion. Im Hauptfenster ${p.gain} × Credit genommen, davon ${p.withRun} × mit legalem Run und ${p.withInstall} × mit legaler Installation. Guthaben bei erster und nach letzter eigener Entscheidung: ${p.creditsAtFirstDecision ?? "–"} → ${p.creditsAfterLastDecision ?? "–"}.`,
        ) +
        "</p><details><summary>Aktionen beider Seiten ab dem vorherigen eigenen Zug</summary>" +
        table(
          [
            "Index",
            "Zugserie",
            "Seite",
            "Aktion",
            "Plan",
            "Legale Aktionen",
            "Alternativen im Debug",
            "Credits",
          ],
          rows.map((v) => [
            v.actionIndex,
            v.turn,
            v.side,
            v.action,
            v.plan ?? "–",
            v.choices,
            v.alternatives ?? "–",
            v.creditsBefore + " → " + v.creditsAfter,
          ]),
        ) +
        "</details>"
      );
    })
    .join("");
  save(
    html,
    title(a.case + " · " + a.decks.join(" / ")) +
      `<p>Sieger: ${esc(a.winner)} · ${esc(a.alternateEnd ?? "agenda_points")} · ${a.actions} Aktionen · ${a.debugged} mit Entscheidungsdiagnose. Replay, Endhash und Zugmessungen bestätigt.</p><p>Eine legale Aktion kann mehrere Zielvarianten haben. Eine angebotene Alternative belegt weder ihre Qualität noch ihre Berücksichtigung durch die KI.</p>` +
      body +
      `<p><a href="${a.case}.json">Aktionsindex</a> · <a href="${a.case}-Dot.md">Prüfauftrag</a></p></html>`,
  );
  save(
    dot,
    `# NETGRID · Stillstand untersuchen · ${a.job} / ${a.case}

Untersuche ${a.decks.join(" gegen ")} auf dem Stand \`${a.revision}\`. Das geprüfte Nachspiel endete mit ${a.finalHash}. Die vollständigen Zustände beider Seiten dienen der technischen Analyse. Beurteile jede Entscheidung nur anhand der damals verfügbaren Informationen.

${pauses.map(describe).join("\n\n")}

Lies den beigefügten Aktionsindex ${a.case}.json und das vollständige Protokoll trace.jsonl.gz (SHA-256 ${a.sha256}). Gzip vollständig mit allen Teilströmen entpacken. Die erste JSON-Zeile enthält die Startkonfiguration. Danach folgt je Aktion eine Zeile mit Enginezuständen davor und danach, Eingabe, Entscheidung samt erfasster Planung, legaler Aktion und Ausführung. Prüfe die Zahl von ${a.actions} Aktionen. Fehlende Daten benennen.

Untersuche den Beginn, den vorangehenden Plan und die Ursache der Pause. Prüfe Karten, Geld, Gegner, Zahlungsbedingungen, mögliche Zugfolgen sowie bewertete und verworfene Alternativen. Trenne technische Fehler, Planung, Bewertung, Kartenverständnis, Deckschwäche, Gegenspiel, sinnvolles Warten, Messlücke und ungeklärte Fälle. Eine legale Alternative allein belegt keinen Fehler.

Liefere je Befund Seite, Aktionsindex, Zustandsversion, Beleg, Gegenbeispiel, zuständigen Codepfad und einen gezielten Regressionsvorschlag. Kennzeichne Unsicherheiten und nicht ausgeführte Prüfungen. Keine Änderung, Veröffentlichung oder neue Serie. Rückgabe auf der Auftragsseite im Netgrid-Space.
`,
  );
  return { json, html, dot, trace: files.trace };
}
