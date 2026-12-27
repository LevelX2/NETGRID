import type { CorpDecisionExplanation } from "../../packages/ai/src/simulation";

type Window = CorpDecisionExplanation;
type Defense = NonNullable<Window["defense"]>;
type Route = Defense["routes"][number];
type Label = (key: string) => string;

const preparation = {
  after_draw: "nach dem Ziehen zurückgestellt",
  same_site_alternative: "anderer Schutzweg am selben Ort",
  other_site_alternative: "anderer Schutzweg an einem weiteren Ort",
  score_plan: "Wertungsplan hat Vorrang",
  bound_protection: "gebundener Schutz hat Vorrang",
  secured_project: "Wertungsprojekt bereits geschützt",
  no_site_objective: "kein passender Schutzauftrag",
  missing_site: "Fort fehlt",
  existing_layer: "bereits eine Schicht vorhanden",
  central_precedence: "andere Zentrale hat Vorrang",
  no_remote_pressure: "kein Druck auf das Fort",
  unknown_quote: "Kosten oder Wirkung nicht belegt",
  future_only: "Wirkung erst bei späterer Begegnung",
  pending_choice: "Auswahl offen",
  no_current_effect: "keine aktuelle Abwehrwirkung",
  ineligible_cost: "kein passendes Kostenprofil",
  install_unfunded: "Einbau nicht finanzierbar",
  unknown_remote_path: "Angriffsweg am Fort ungeklärt",
  no_path_improvement: "Angriffsweg nicht erschwert",
  terminal_rez_gap: "Rez vor dem drohenden Sieg nicht gedeckt",
  funding_horizon: "Finanzierung dauert zu lange",
  central_reserve: "Rez-Reserve einer Zentrale nötig",
  limited_layer_value: "zu wenig Nutzen durch weitere Schicht",
};

const progress = {
  engine_certified_access: "Zugriff geprüft",
  funded_structured_central_defense: "finanzierter Zentralenschutz",
  scoreline_central_tax_allocation: "Zugriff auf Zentrale verteuern",
  staged_central_defense: "Zentrale vorbereiten",
  score_material_capacity_release: "Platz für Wertung schaffen",
  agenda_capacity_defense_conversion: "Handplatz durch ICE-Einbau",
  funding_required: "nur Finanzierung",
};
const effect = {
  satisfied: "Schutzziel erfüllt",
  progress: "Schutz verbessert",
  no_progress: "keine belegte Schutzverbesserung",
};

export function iceQuoteReason(
  failure: NonNullable<Window["proposals"][number]["quoteFailure"]>,
  label: Label,
) {
  return (
    (failure.source === "engine" ? "Engine" : "Reserve") +
    " · " +
    label(failure.reason)
  );
}

function assessment(a: Route["assessment"], label: Label) {
  if (!a) return "keine allgemeine Prüfung erfasst";
  if (a.progress === undefined)
    return [
      a.status === "unknown" ? "Offen" : "Allgemeiner Schutzweg entfällt",
      label(a.reason),
      a.quoteFailure && iceQuoteReason(a.quoteFailure, label),
    ]
      .filter(Boolean)
      .join(" · ");
  const b = a.budget;
  return [
    progress[a.progress],
    b.knowledge === "known" ? effect[b.effect] : label(b.reason),
    a.rezGap > 0 && "Rez-Lücke " + a.rezGap,
  ]
    .filter(Boolean)
    .join(" · ");
}

function followUp(x: Defense["excluded"][number] | undefined, label: Label) {
  if (!x) return "–";
  if (x.reason !== "no_install_projection") return label(x.reason);
  const v = x.staging;
  const assignment = x.remote
    ? {
        liquidity: "Fortvorbereitung ohne Bindung wegen sofortiger Einnahme",
        executable_score:
          "Fortvorbereitung ohne Bindung wegen eines ausführbaren Schritts im Wertungsprojekt",
        score: "Vorbereitung für die Wertung",
        remote: "Vorbereitung für das Wertungsfort",
        none: "Keine Bindung für die Fortvorbereitung",
      }[x.remote.parent] + " · "
    : "";
  if (v.status === "skipped")
    return assignment + "Nicht geprüft · " + preparation[v.reason];
  const b = v.budget;
  return (
    assignment +
    [
      v.status === "offered"
        ? "Angeboten"
        : "Abgelehnt · " + preparation[v.reason],
      v.status === "declined" &&
        v.reason === "unknown_remote_path" &&
        label(v.pathReason),
      v.status === "offered" &&
        v.pressure === "terminal" &&
        "Druck durch möglichen Runner-Sieg",
      b &&
        "Einbau " +
          b.install +
          (b.install === 1 ? " Credit" : " Credits") +
          ", danach " +
          b.remaining +
          (b.remaining === 1 ? " Credit und " : " Credits und ") +
          b.clicksLeft +
          (b.clicksLeft === 1 ? " Klick" : " Klicks"),
      b && "Rez " + b.rez + ", Lücke " + b.gap,
    ]
      .filter(Boolean)
      .join(" · ")
  );
}

function service(
  w: Window,
  route: Route,
  order: Route["orders"][number],
  label: Label,
) {
  const p = w.proposals[order.proposal]!;
  const name =
    p.reason === "score_protection_staging_install"
      ? "Wertung vorbereiten"
      : p.reason === "score_protection_install"
        ? "Wertung schützen"
        : p.reason === "score_protection_terminal_install"
          ? "Abschluss schützen"
          : p.purpose.milestone === "install_defense_support"
            ? "Vorbereitung"
            : "Verteidigung";
  const status = order.heads.length
    ? order.heads
        .map((h) =>
          [
            h.priority,
            h.recommended
              ? "Vorauswahl"
              : h.searched
                ? "in einer Suchfolge"
                : h.rejected.length
                  ? h.rejected.map((x) => label(x.reason)).join(", ")
                  : "keine verbliebene Suchfolge",
            "(" + h.candidate + ")",
          ].join(" "),
        )
        .join(" / ")
    : !order.eligible
      ? "nicht in der engeren Wahl"
      : !order.retained
        ? "bei der Auswahl unterlegen"
        : order.materialized
          ? "bereitgestellt, kein Suchkandidat"
          : route.assessment?.status === "funding_only"
            ? "Finanzierungsauftrag ohne Einbau"
            : "kein Einbaubefehl bereitgestellt";
  return [
    name + " (Vorschlag " + order.proposal + ")",
    p.binding.agenda && "Agenda #" + p.binding.agenda,
    p.binding.parent && label(p.binding.parent.module),
    order.specialized && "Zusätzlicher Schutzweg desselben Plans",
    status,
  ]
    .filter(Boolean)
    .join(" · ");
}

function ranking(
  d: Defense,
  lines: string[],
  label: Label,
  cell: Label,
  actionName: Label,
) {
  const p = d.band.placement;
  if (
    !p ||
    !p.ranked.some((r) => d.routes.some((x) => x.command.action === r.action))
  )
    return;
  const name = (id: string) => {
    const c = d.routes.find((x) => x.command.action === id)?.command;
    return c
      ? (c.card ?? "ICE") + " #" + c.source + " " + label(c.site)
      : actionName(id);
  };
  const chosen = p.selected.map(name).join(" und ");
  if (p.basis === "support") {
    const [first, second] = p.ranked;
    const why = !second
      ? "Einziges Angebot in diesem Vergleich"
      : first!.value === second.value
        ? "Bei gleichem Wert entscheidet die Reihenfolge der Aktionskennungen"
        : "Höherer Schrittwert";
    lines.push(
      "",
      "**Vergleich der Vorbereitungen** · " +
        cell(p.ranked.map((r) => name(r.action) + " " + r.value).join(", ")) +
        ". Vorauswahl " +
        cell(chosen) +
        ". " +
        why +
        ".",
    );
    return;
  }
  if (p.basis === "central_pair")
    lines.push(
      "",
      "Beide Zentralen bleiben im Vergleich · " + cell(chosen) + ".",
    );
  if (p.basis === "maintenance")
    lines.push("", "Die Reparatur hat Vorrang · " + cell(chosen) + ".");
  if (p.basis === "stronger_entry")
    lines.push(
      "",
      "Der stärkere Schutz an einem anderen Eingang hat Vorrang · " +
        cell(chosen) +
        ".",
    );
  if (p.ranked.length < 2) return;
  lines.push(
    "",
    "**Reihenfolge der Verteidigung vor der Zugplanung**",
    "",
    "Die Kriterien stehen in der Reihenfolge ihrer Prüfung. Ein höherer Dringlichkeitswert geht vor. „Finanziert“ setzt voraus, dass der Schutz sein Ziel erreicht und die Reserven gewahrt bleiben. Ein „nein“ kann auch bei genügend Credits stehen. Bei gleicher Wirkung sind weniger Zugriff, weniger verbleibende Runner-Credits und ein niedrigerer Preis günstiger. Der Preis umfasst den Einbau und nur die in der Prognose gewählten Rez. Bei gleichem Preis haben Zentralen vor Außenforts Vorrang. Die Aktionskennung ordnet sonst gleichwertige Wege.",
    "",
    "| Rang | ICE und Ort | Dringlichkeit | Verwendung | Finanziert | Wirkung | Zugriff danach | Runner-Credits übrig | Preis |",
    "| ---: | --- | ---: | --- | --- | --- | ---: | ---: | ---: |",
  );
  for (const [k, r] of p.ranked.entries()) {
    const x = d.routes.find((a) => a.command.action === r.action);
    const a = x?.assessment;
    const b = a?.budget;
    if (!r.exact || !a || b?.knowledge !== "known")
      throw Error("corp_report:ice_rank");
    const q = b.accessAfter;
    lines.push(
      "| " +
        [
          k + 1,
          cell(name(r.action)),
          r.exact.urgency,
          a.status === "funding_only" ? "Finanzierung" : "Einbau",
          b.funded ? "ja" : "nein",
          effect[b.effect],
          q.numerator + "/" + q.denominator,
          r.exact.runnerCredits,
          b.installCredits + b.rezCredits,
        ].join(" | ") +
        " |",
    );
  }
}

export function showIceRoutes(
  w: Window,
  lines: string[],
  label: Label,
  cell: Label,
  actionName: Label,
) {
  const d = w.defense;
  if (!d?.routes.length) return;
  lines.push(
    "",
    "**Schutz durch ICE**",
    "",
    "| Karte und Ziel | Schutzprüfung | Vorbereitung oder Ausschluss | Auftrag und weiterer Verlauf |",
    "| --- | --- | --- | --- |",
  );
  for (const x of d.routes) {
    const c = x.command;
    const early = x.initial && assessment(x.initial, label);
    const current = assessment(x.assessment, label);
    const checks = early
      ? early === current
        ? "Zentrale und Einbau · " + current
        : "Zentrale · " + early + ". Einbau · " + current
      : current;
    const orders = x.orders.map((o) => service(w, x, o, label));
    lines.push(
      "| " +
        [
          (c.card ?? "ICE") + " #" + c.source + " · " + label(c.site),
          checks,
          followUp(
            d.excluded.find((e) => e.actionId === c.action),
            label,
          ),
          orders.length ? orders.join(" / ") : "kein Auftrag",
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
  ranking(d, lines, label, cell, actionName);
  const a = d.installation;
  if (a) {
    lines.push(
      "",
      "**Einbaubeleg** · " +
        cell(
          [
            (a.command.card ?? "ICE") + " #" + a.command.source,
            a.recommendation && "Plan " + label(a.recommendation.site),
            a.draw && "Engine-Los " + label(a.draw.target),
            a.installed
              ? "eingebaut vor " + label(a.installed)
              : "Ort nach Anwendung nicht bestätigt",
          ]
            .filter(Boolean)
            .join(" · "),
        ) +
        ". Ein späterer Rez und ein erfolgreicher Stopp sind damit nicht belegt.",
    );
  }
  lines.push("");
}
