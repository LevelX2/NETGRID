import { label } from "./corp-decision-markdown.mts";
import { campaignReason } from "./corp-economy-report.mts";
import type { Diagnosis } from "./corp-decision-questions.mts";
import type { Question, series } from "./corp-decision-series.mts";

const labels: Record<Question, string> = {
  score: "1 · Einwand bei geklärter Einbaufolge",
  priority: "2 · P3 ohne Frist und ausführbarer Einbau",
  income: "3 · Positiver Nettoertrag bei Wegfall des Einwands",
  exposure: "4 · Erreichbare Agendapunkte",
  search: "5 · HQ-Sperre bei zu langer Wertung",
  fort: "6 · Finanzierter Ausbau unterlegen, Schutz später nötig",
};
type Situation = Diagnosis["exposure"]["comparisons"][number]["wait"];
function situation(x: Situation) {
  if (!x) return "vor Vergleich abgebrochen";
  if (x.knowledge === "unknown") return "offen · " + label(x.reason);
  return (
    "max. " +
    x.maximum +
    " · Erwartung " +
    x.exposure.toLocaleString("de-DE", { maximumFractionDigits: 3 }) +
    " · Sieg " +
    (x.terminal ? "möglich" : "nicht belegt") +
    " · " +
    (x.access?.agendas
      .map((a) => a.title + " #" + a.source + " (" + (a.points ?? "?") + ")")
      .join(", ") || "keine identifizierte Agenda") +
    (x.access?.rd ? " · F&E" : "")
  );
}

function details(r: Diagnosis) {
  const lines = [
    "",
    "### Aktion " + r.index + " · Corp-Zug " + r.turn,
    "",
    "Ausgeführt · `" + r.execution.command + " " + r.execution.action + "`.",
  ];
  const s = r.score,
    q = r.priority,
    h = r.search;
  if (s.opportunity)
    lines.push(
      "",
      "**Legale Einbauoptionen** · " +
        r.installs.length +
        ". " +
        (s.objection
          ? "Erste Einwände · " + s.reasons.map(label).join(", ") + ". "
          : "") +
        (s.reentered ? "Erneut zugelassen. " : "") +
        (s.executedAfterObjection ? "Trotz Einwand ausgeführt. " : "") +
        (s.fundingGap ? "Finanzierungslücke belegt. " : "") +
        (s.open ? "Mindestens eine Folge offen." : ""),
    );
  for (const a of r.installs.filter(
    (a) => a.reentered || a.paths.some((p) => p.first !== null && p.complete),
  )) {
    const path = a.paths
      .map(
        (p) =>
          "Vorschlag " +
          p.origin +
          " · " +
          (p.first ? label(p.first) : "ohne Einwand") +
          (p.gap !== null && p.gap > 0 ? " · Lücke " + p.gap : "") +
          (p.first !== null && !p.complete ? " · Folge offen" : "") +
          (p.via.length ? " · weiter über " + p.via.join(", ") : ""),
      )
      .join(" / ");
    const status: Record<string, string> = {
      executed: "ausgeführt",
      not_selected: "nicht gewählt",
      excluded: "ausgeschieden",
      open: "Verbleib offen",
    };
    const end = status[a.final];
    lines.push(
      "",
      "- " +
        (a.card ?? "Agenda") +
        " #" +
        a.source +
        " · " +
        (a.site ? label(a.site) : "Ort offen") +
        " · " +
        path +
        " · " +
        end +
        (a.selectedBy.length
          ? " mit Vorschlag " + a.selectedBy.join(", ")
          : "") +
        ".",
    );
  }
  if (q.priority)
    lines.push(
      "",
      "**P3** · " +
        (q.priority.beneficiary === q.priority.executor
          ? ""
          : (q.priority.beneficiary
              ? label(q.priority.beneficiary)
              : "Begünstigter offen") + " über ") +
        label(q.priority.executor) +
        " · " +
        q.priority.cause.reason +
        " · " +
        {
          outside: "kein konkurrierender Einbau",
          already_excluded: "Einbau schon vorher ausgeschlossen",
          unknown: "Zulassung offen",
          requires_pre_admission_trial: "Gegenprobe vor Zulassung erforderlich",
        }[q.finding] +
        ".",
    );
  const use = r.income.creditUse;
  if (use)
    lines.push(
      "",
      "**Geldklick** · " +
        (use.purpose ? label(use.purpose) : "Zweck offen") +
        " · " +
        (use.goal
          ? [
              label(use.goal.kind),
              use.goal.card,
              use.goal.site && label(use.goal.site),
            ]
              .filter(Boolean)
              .join(" · ")
          : "ohne Kartenziel") +
        " · " +
        label(use.followUp) +
        " · " +
        (use.next
          ? "Aktion " + use.next.index + " · " + use.next.command
          : "kein Folgeschritt") +
        ".",
    );
  for (const a of r.income.available) {
    const target = a.order.heads.flatMap((h) =>
      h.funding?.kind === "liquidity"
        ? [
            "Ziel " +
              h.funding.target +
              " · Lücke danach " +
              h.funding.remaining,
          ]
        : [],
    );
    lines.push(
      "",
      "**Soforteinnahme** · " +
        a.action +
        " · netto laut Angebot " +
        a.gain +
        (target.length ? " · " + target.join(", ") : "") +
        (a.order.heads.some((h) => h.executed)
          ? " · ausgeführt"
          : a.otherOrder
            ? " · für anderen Auftrag ausgeführt"
            : r.execution.action === a.action
              ? " · Auftrag offen"
              : " · nicht ausgeführt") +
        ".",
    );
  }
  if (r.income.payment)
    lines.push(
      "",
      "**Fällig** · " +
        r.income.payment.due +
        " Credits · Lücke " +
        r.income.payment.gap +
        ".",
    );
  for (const c of r.income.campaigns.filter(
    (a) => a.risk || a.reserve || a.pending,
  )) {
    lines.push(
      "",
      "**Geldquelle** · " +
        c.check.action +
        " · " +
        campaignReason[c.check.result] +
        (c.check.result === "campaign_score_reserve"
          ? " · Lücke zur Wertungsreserve "
          : " · Lücke zum Schutz der Zentralen ") +
        (c.gap ?? "offen") +
        " · netto vor und nach Risiko " +
        (c.netBeforeRisk ?? "offen") +
        " / " +
        (c.net ?? "offen") +
        ".",
    );
  }
  if (h.opportunity)
    lines.push(
      "",
      "**Agenda suchen** · " +
        h.actual.map((x) => label(x.reason)).join(", ") +
        " · ohne HQ-Sperre " +
        h.trial.map((x) => label(x.reason)).join(", ") +
        " · " +
        (h.slow
          ? "Zeit bis zur regulären Wertung fehlt für alle Agenden"
          : "Zeitmangel nicht für alle Agenden belegt") +
        ".",
    );
  for (const x of r.fort.routes.filter(
    (x) => x.lost || x.executed || x.orders.length,
  )) {
    lines.push(
      "",
      "**Fort** · " +
        x.command.action +
        " · " +
        (x.assessment?.status ?? "offen") +
        " · " +
        (x.executed
          ? "ausgeführt vor " +
            (r.fort.installation?.installed ?? "offenem Standort")
          : x.lost
            ? "anderer Auftrag gewählt"
            : "kein Vollzug") +
        (x.subsequent != null
          ? " · erneuter Schutzbedarf bei " + x.subsequent
          : "") +
        ".",
    );
  }
  const pairs = r.exposure.comparisons.filter((x) => x.wait);
  if (pairs.length) {
    lines.push("", "| Weg | Warten | Einbauen |", "| --- | --- | --- |");
    for (const p of pairs)
      lines.push(
        "| " +
          p.check.action +
          " · " +
          p.check.purpose +
          " | " +
          situation(p.wait) +
          " | " +
          situation(p.install) +
          " |",
      );
  }
  return lines;
}
export function renderSeries(report: ReturnType<typeof series>) {
  const lines = [
    "# Meister B1 · Entscheidungsbericht der Corporation",
    "",
    "Privater Entwicklungsbericht zu " +
      report.pairs +
      " gepaarten Starts auf `" +
      report.version +
      "`. Beide Verfahren spielen frei. Jeder Verlauf wurde ohne und mit Aufzeichnung sowie per Replay bestätigt.",
    "",
    "Jede Entscheidung zählt je Frage einmal. Ein belegter Teil und ein ungeklärter anderer Weg können nebeneinander stehen. Ein Einwand ist noch kein verpasster Einbau. Offen bedeutet, dass mindestens ein maßgeblicher Beleg fehlt.",
    "",
    "Die Punktespalten zählen je Entscheidung jedes gefährdete Kartenexemplar einmal. Dieselbe Agenda kann in späteren Entscheidungen wieder gefährdet sein. Die Punktzahlen beschreiben die jeweilige Stellung. F&E kann ohne bekannte Identität erreichbar sein.",
    "",
    "Die Spalte „Sieg möglich“ zählt Gelegenheiten mit mindestens einer bekannten Lage, in der der Runner gewinnen könnte. Für abgebrochene Wege fehlen möglicherweise weitere Angaben.",
    "",
    "Die Fragen 2, 3 und 6 zeigen, wo eine Ursache in Betracht kommt. Jeder Treffer bleibt bis zur isolierten Gegenprobe offen. Bereits vorher abgelehnte Einbauten fallen unter Frage 1. Für Frage 5 wurde die HQ-Sperre separat aufgehoben.",
  ];
  for (const v of report.variants) {
    lines.push(
      "",
      "## " + v.variant,
      "",
      v.decisions +
        " Corp-Entscheidungen in " +
        v.actions +
        " Befehlen beider Seiten.",
      "",
      "| Frage | Gelegenheiten | Treffer | Offen | Punkte in Gelegenheiten | Davon bei Treffern | Ohne Punktzahl | Sieg möglich |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const q of v.questions) {
      const show = (a: typeof q.atRisk, n: number) =>
        n && n === a.missing ? "offen" : a.points;
      lines.push(
        "| " +
          [
            labels[q.key],
            q.opportunities,
            q.affected,
            q.open,
            show(q.atRisk, q.opportunities),
            show(q.affectedRisk, q.affected),
            q.atRisk.missing,
            q.atRisk.terminal,
          ].join(" | ") +
          " |",
      );
    }
    lines.push(
      "",
      "- Entscheidungen mit erstem Einwand · " +
        v.objections +
        ". Davon mit vollständigem Risiko- und Zeitvergleich ohne ausgewiesene Lücke · " +
        v.bounded +
        ". Mit Finanzierungslücke · " +
        v.funding +
        ". Erneut zugelassen in " +
        v.reentered +
        ", danach ausgeführt in " +
        v.executed +
        ". Mindestens ein endgültig ausgeschlossener Einbau in " +
        v.excluded +
        ".",
      "- " +
        v.p3 +
        " ausgeführte P3. In " +
        v.prior +
        " Fällen entfielen alle Einbauten vor der Wahl. In " +
        v.duel +
        " Fällen blieben beide Wege ausführbar.",
      "- Entscheidungen mit einem Einwand wegen Reserve oder Ertragsrisiko · Reserve " +
        v.reserves +
        ", Ertragsrisiko " +
        v.risk +
        ". Entscheidungen mit fälliger Pflichtzahlung · " +
        v.payments +
        ".",
      "- Bei " +
        v.slow +
        " HQ-Sperren reichte die Zeit für keine reguläre Wertung. Entscheidungen mit Suchangebot nach Aufheben der Sperre · " +
        v.offered +
        ". Davon mit Ziehzulassung · " +
        v.search +
        ". Zeile 5 zählt das gemeinsame Auftreten von Zeitmangel und Zulassung.",
      "- Fortausbau ausgeführt in " +
        v.execution +
        " Entscheidungen. Bei der Auswahl unterlegene Ausbauschritte · " +
        v.preempted +
        ". Davon mit finanziertem Schutz · " +
        v.funded +
        ".",
    );
  }
  lines.push(
    "",
    "## Leseschlüssel",
    "",
    "1. Ausgangspunkt sind legale Einbauten mit einer Agenda aus HQ. Einwände werden pro Weg vor der späteren Auswahl gezählt. Finanzierung und unklare Fortsetzung bleiben eigene Merkmale.",
    "2. Ein P3 ohne Frist muss bei legaler Agenda etwas anderes ausführen. Für einen Ursachenbeleg müsste ein Eingriff vor der ersten betroffenen Zulassung die Wahl zur Agenda drehen. Gemeinsame Geldklicks bleiben an ihren Auftrag gebunden.",
    "3. Berücksichtigt werden Soforterträge, geprüfte Umwandlungen und bezahlbare Anlagen. Bei möglichem Überschuss müssen alle anderen Ausschlussgründe vor einer Zuschreibung entfallen.",
    "4. Maximum, bedingte Punkterwartung und möglicher Runner-Sieg gelten pro Situation. Die Pfade für Maximum und Erwartung können verschieden sein. Unterbliebene Vergleiche bleiben offen.",
    "5. Die Gegenprobe entfernt nur das HQ-Veto. Sie prüft die Zulassung, einschließlich Historie, Kosten und Reserven. Sie sagt weder eine Ziehwahl noch einen Treffer voraus. Der Zeithorizont reicht bis zum Ende des nächsten Corp-Zugs.",
    "6. Grundlage sind legale ICE-Einbauten vor einem Fort. Erst ein nachweislich verdrängter, finanzierbarer Schutz und ein dadurch später fehlender Ort belegen die Ursache.",
    "",
    "Die [Einzelbelege](Serie.json) enthalten alle Wege mit Erstprüfung, späterer Zulassung, Ausführung, Finanzierungsdaten und offenen Vergleichen.",
  );
  for (const g of report.games) {
    lines.push(
      "",
      "## " + g.start + " · " + g.variant,
      "",
      "Sieger · " +
        label(g.result!.winner!) +
        " · " +
        g.actions +
        " Befehle · " +
        g.rows.length +
        " Entscheidungen.",
    );
    for (const r of g.rows) lines.push(...details(r));
  }
  return lines.join("\n") + "\n";
}
