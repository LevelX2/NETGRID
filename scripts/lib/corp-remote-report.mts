import type { CorpDecisionExplanation as Window } from "../../packages/ai/src/simulation";

type Label = (text: string) => string;

const reason: Record<string, string> = {
  retained: "Bisherige Bindung bleibt bestehen",
  lease: "Platz für ein Wertungsprojekt",
  reuse: "Vorhandenes Fort weiterverwenden",
  new: "Neues Fort vorsehen",
  existing_site_binding: "Ort bereits gebunden",
  lease_consumer_selection: "Anderes Projekt am selben Ort bevorzugt",
  lease_server_order: "Reihenfolge der gebundenen Orte",
  leased_site_first: "Gebundener Ort bevorzugt",
  reusable_site_first: "Wiederverwendbarer Ort bevorzugt",
  occupied: "Platz belegt",
  uncertified: "Einbaumöglichkeit ungeklärt",
};

const state: Record<string, string> = {
  lease: "Für Wertung vorgesehen",
  assess: "Beurteilung offen",
  ready: "Schutzziel finanziert",
  fund_rez: "Rez finanzieren",
  protect: "Schutz ausbauen",
};

type RemoteRoute = NonNullable<Window["defense"]>["routes"][number];

function remoteOrderParent(w: Window, proposal: number) {
  const s = w.defense?.sites;
  if (s?.gate !== "open" || !s.need) return;
  const b = w.proposals[proposal]!.binding;
  const parent = w.observation.admission?.plans.find(
    (p) =>
      p.module === "corp.establish_scoring_remote" &&
      p.key === "strategic-score-remote",
  );
  if (
    parent &&
    b.parent?.module === parent.module &&
    b.parent.plan === parent.plan &&
    b.parent.need === s.need &&
    b.need === s.need &&
    b.project === parent.key &&
    b.fort === s.target
  )
    return parent;
}

export function scoreBeforeRemote(
  w: Window,
  route: RemoteRoute,
  order: RemoteRoute["orders"][number],
) {
  const decision = w.defense?.band.decision;
  const action = w.proposals[order.proposal]!.binding.actionId;
  if (
    !order.eligible &&
    route.orders.length === 1 &&
    remoteOrderParent(w, order.proposal) &&
    decision?.kind === "score" &&
    decision.reason === "ordinary_reference" &&
    action !== null &&
    decision.actions.includes(action) &&
    decision.scoreAction !== action
  )
    return decision;
}

export function showRemote(
  w: Window,
  lines: string[],
  label: Label,
  cell: Label,
  action: Label,
) {
  const d = w.defense;
  if (!d) return;
  const s = d.sites;
  if (s.gate !== "open") {
    const stop = {
      opening: "Eröffnung",
      no_doctrine: "Keine Vorgabe für den Fortausbau",
      no_demand: "Kein Bedarf",
    };
    lines.push("", "**Wertungsfort** · Keine Ortswahl · " + stop[s.gate]);
    return;
  }
  lines.push(
    "",
    "**Wertungsfort** · " +
      cell(label(s.target)) +
      " · " +
      (!s.cadenceOpen
        ? "Ausbaubudget des Zuges ausgeschöpft"
        : !s.need
          ? "Kein weiterer Auftrag aus der Fortwahl"
          : "Unterstützung angefordert"),
    "",
    "| Ort | Wertungsprojekt | Stand | Auswahl |",
    "| --- | --- | --- | --- |",
  );
  for (const p of w.proposals) {
    if (p.stage !== "remote_site") continue;
    const b = p.binding;
    const status = p.purpose.milestone;
    lines.push(
      "| " +
        [
          label(b.fort!),
          b.leaseProject ?? "–",
          (state[status] ?? label(status)) +
            (p.budget.creditGap === null
              ? ""
              : " · Rez-Lücke " + p.budget.creditGap),
          (p.outcome === "retained" ? "Gewählt" : "Zurückgestellt") +
            " · " +
            (reason[p.reason] ?? label(p.reason)),
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
  lines.push("");
  if (!s.need) return;

  let found = false;
  for (const [i, p] of w.proposals.entries()) {
    const b = p.binding;
    const parent = remoteOrderParent(w, i);
    if (!parent) continue;
    found = true;
    const steps = [
      "Fortauftrag " + i,
      label(p.purpose.module),
      b.actionId && action(b.actionId),
    ];
    for (const route of d.routes)
      for (const order of route.orders) {
        if (order.proposal !== i) continue;
        if (!order.eligible) {
          steps.push("nicht in der engeren Wahl");
          const decision = scoreBeforeRemote(w, route, order);
          if (decision)
            steps.push(
              "Vorauswahl für Wertung " +
                decision.score +
                " vor Verteidigung " +
                decision.defense,
            );
        }
        for (const h of order.heads) {
          const c = w.candidates.find(
            (c) =>
              c.stage === "submitted" &&
              c.candidate === h.candidate &&
              c.root === parent.plan &&
              c.need === s.need &&
              c.action === b.actionId,
          );
          if (c) steps.push(c.priority + " · " + label(c.outcome));
        }
      }
    lines.push(cell(steps.filter(Boolean).join(" · ")), "");
  }
  if (found) return;
  const target = d.routes.filter((r) => r.command.site === s.target);
  const rows = target.flatMap((r) =>
    r.orders.flatMap((o) =>
      w.proposals[o.proposal]?.binding.parent?.module === "corp.score_agenda"
        ? [o.proposal]
        : [],
    ),
  );
  lines.push("Kein Angebot mit passender Bindung an Fort und Auftrag belegt.");
  if (s.capability === "improve_remote_protection_path") {
    if (!target.length) {
      lines.push(
        d.routes.length
          ? "Legale ICE-Einbauten nur an anderen Orten."
          : "Kein legaler ICE-Einbau in dieser Entscheidung.",
      );
    } else {
      if (rows.length)
        lines.push(
          "Schutz am selben Ort für die Wertung · Vorschläge " +
            rows.join(", "),
        );
      if (
        d.excluded.some((x) => x.reason === "no_install_projection" && x.remote)
      )
        lines.push(
          "Die Tabelle zum ICE-Schutz zeigt die Bindung und den Ausgang der Vorbereitung am gewählten Ort.",
        );
    }
  } else if (s.capability === "credits") {
    lines.push("Das Fort benötigt Credits für den Rez.");
  }
  lines.push("");
}
