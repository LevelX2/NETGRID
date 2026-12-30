import assert from "node:assert/strict";
import type { CorpDecisionExplanation as Window } from "../../packages/ai/src/simulation";

type Investment = Window["investments"][number];
type Check = Investment["check"];
type Label = (text: string) => string;

export const campaignReason: Record<Check["result"], string> = {
  campaign_wait_for_paid_runner_window:
    "Rez bis zu einem späteren Fenster für bezahlte Fähigkeiten im Runner-Zug aufschieben",
  campaign_price_unavailable: "Aufbau nicht bestätigt",
  campaign_consumes_rez_reserve: "Rez-Reserve unterschritten",
  campaign_loses_central_protection: "Schutz der Zentrale gefährdet",
  campaign_horizon_unknown: "Ertrag im betrachteten Zeitraum ungeklärt",
  campaign_net_loss: "Erwarteter Verlust",
  campaign_break_even: "Kein Überschuss",
  campaign_reserved_site: "Fort für Wertung gebunden",
  campaign_site_funding_unproven: "Finanzierung am Standort nicht belegt",
  campaign_replacement_horizon_unknown: "Ertrag vor Ersatz ungeklärt",
  campaign_replacement_no_profit: "Kein Überschuss vor Ersatz",
  campaign_score_wait_unproven: "Aufschub der Wertung nicht belegt",
  campaign_grouped: "Bei der Bündelung nicht einzeln weitergeprüft",
  campaign_score_reserve: "Reserve für Wertung unterschritten",
  campaign_admitted: "Wirtschaftlich zugelassen",
};

function investmentCost({ check: c, cost }: Investment) {
  const p = c.installation;
  const price = !p
    ? null
    : "rezCredits" in p
      ? "Rez " + p.rezCredits
      : p.status === "missing"
        ? "Preisangabe fehlt"
        : "Preisangabe unvollständig";
  const gap =
    p?.status === "unpayable" ? c.actionCost + p.rezCredits - c.credits : null;
  const reserve = c.setup;
  return [
    (c.phase === "install" ? "Einbau " : "Rez ") + c.actionCost,
    cost.clicks + (cost.clicks === 1 ? " Klick" : " Klicks"),
    price,
    gap !== null && (gap > 0 ? "Fehlbetrag " + gap : "nicht bezahlbar"),
    reserve &&
      "danach frei " +
        reserve.remainingGeneral +
        ", zentrale Reserve " +
        reserve.centralReserve,
  ]
    .filter(Boolean)
    .join(" · ");
}

function investmentIncome(c: Check) {
  const terms = c.income,
    q = c.payback;
  const cadence = {
    finite_pool:
      "je Entnahme nach Aktivierung, frühestens mit der ersten Auszahlungsaktion",
    automatic_start_of_turn:
      "zu Zugbeginn, frühestens beim nächsten eigenen Zugbeginn mit aktiver Quelle",
    repeatable_action_income:
      "je Nutzung, frühestens mit der nächsten Aktion der aktiven Quelle",
    unsuccessful_run:
      "frühestens beim ersten erfolglosen Run auf dieses Fort mit aktiver Quelle (Prognose höchstens einmal je Zug)",
  };
  const payment = [
    terms.payoutCreditsPerExecution + " " + cadence[terms.cadence],
    terms.finitePoolCredits > 0 && "Vorrat " + terms.finitePoolCredits,
    terms.cadence === "automatic_start_of_turn" &&
      terms.startCondition === "bank_cleared_on_success" &&
      "Guthaben entsteht zu Beginn des Runner-Zugs und verfällt bei einem erfolgreichen Run auf dieses Fort",
    terms.cadence === "automatic_start_of_turn" &&
      terms.startCondition === "no_success_last_runner_turn" &&
      "Davon " +
        terms.conditionalCredits +
        " nur ohne erfolgreichen Run auf dieses Fort im vorigen Runner-Zug",
    terms.payoutActionCost > 0 &&
      "Klicks je Auszahlung " + terms.payoutActionCost,
  ]
    .filter(Boolean)
    .join(" · ");
  if (!q) return payment + " · keine Ertragsprognose belegt";
  const protection = {
    unprotected: "ungeschützt",
    protected_contestable: "geschützt und angreifbar",
    protected_not_contestable: "laut Prüfung nicht angreifbar",
    protection_unknown: "Schutz ungeklärt",
  };
  return [
    payment,
    protection[q.protectionState],
    "Zeitraum in Zügen " +
      q.baselineHorizonTurns +
      " → " +
      q.riskAdjustedHorizonTurns,
    "prognostizierter Ertrag " +
      q.unadjustedProjectedCredits +
      " → " +
      q.projectedCredits,
    "Klickwert " + q.projectedOpportunityCostCredits,
    "netto " + q.projectedNetCredits,
    c.beforeReplacement &&
      "vor Ersatz netto " + c.beforeReplacement.projectedNetCredits,
  ]
    .filter(Boolean)
    .join(" · ");
}

export function reserveGap(
  c: Pick<Check, "result" | "credits" | "setup" | "shortfall" | "score">,
) {
  if (c.result === "campaign_score_reserve") {
    assert(
      c.score && !c.score.preservesMilestone,
      "series:missing_score_reserve",
    );
    return Math.max(0, c.score.protectedCredits - (c.credits - c.score.spend));
  }
  if (c.result === "campaign_loses_central_protection") {
    assert(c.shortfall, "series:missing_central_shortfall");
    return c.shortfall.gap;
  }
  return c.setup
    ? Math.max(0, c.setup.centralReserve - c.setup.remainingGeneral)
    : null;
}

function investmentResult(c: Check, label: Label) {
  const gap = reserveGap(c);
  const s = c.shortfall,
    b = c.setup,
    v = c.score;
  const reserved = c.result === "campaign_consumes_rez_reserve" && b;
  return [
    campaignReason[c.result],
    reserved && "Lücke " + gap,
    s &&
      label(s.server) +
        (s.window === "current" ? " jetzt" : " nach Geldaktionen") +
        " benötigt " +
        s.claimCredits +
        ", Lücke " +
        gap,
    ...(c.siteGaps ?? []).map(
      (g) =>
        g.project +
        " · verfügbar " +
        g.available +
        ", Bedarf " +
        (g.required === null ? "offen" : g.required),
    ),
    v && v.protectedCredits > 0 && "Wertungsreserve " + v.protectedCredits,
    v && !v.preservesMilestone && "Lücke " + gap,
  ]
    .filter(Boolean)
    .join(" · ");
}

function orderStatus(
  w: Window,
  order: NonNullable<Investment["order"]>,
  label: Label,
) {
  const p = w.proposals[order.proposal]!;
  const at = "Vorschlag " + order.proposal;
  if (!order.heads.length)
    return (
      at +
      " · " +
      (p.outcome === "retained"
        ? "kein eingereichter Kandidat"
        : label(p.reason))
    );
  return (
    at +
    " · " +
    order.heads
      .map((h) => {
        const ref = w.candidates.find(
          (o) => o.candidate === h.candidate && o.stage === "submitted",
        )!;
        return [
          ref.priority,
          h.executed
            ? "ausgeführt"
            : ref.outcome === "presented"
              ? ref.option === w.decision?.selected
                ? "Vorauswahl der Suche"
                : "im Vergleich unterlegen"
              : ref.outcome !== "not_observed"
                ? label(ref.outcome)
                : h.searched
                  ? "in einer Suchfolge"
                  : "keine verbliebene Suchfolge",
          "(" + h.candidate + ")",
        ].join(" ");
      })
      .join(" / ")
  );
}

export function showInvestments(
  w: Window,
  lines: string[],
  label: Label,
  cell: Label,
) {
  if (!w.investments.length) return;
  lines.push(
    "",
    "**Investitionen in Geldquellen**",
    "",
    "Beträge in Credits. Die genannten Auszahlungen setzen die jeweiligen Kartenbedingungen voraus. Die Pfeile zeigen, wie der Schutz am Standort den betrachteten Zeitraum und den erwarteten Ertrag verändert. Spätere Auszahlungen können den Aufbau nicht finanzieren.",
    "",
    "| Karte und Ziel | Aufwand | Auszahlung und Prognose | Prüfung und weiterer Verlauf |",
    "| --- | --- | --- | --- |",
  );
  for (const x of w.investments) {
    const c = x.check;
    lines.push(
      "| " +
        [
          (x.card ?? "Karte") + " #" + c.source + " · " + label(c.site),
          investmentCost(x),
          investmentIncome(c),
          [
            investmentResult(c, label),
            x.order
              ? orderStatus(w, x.order, label)
              : c.result === "campaign_admitted" &&
                "kein nachfolgender Vorschlag belegt",
          ]
            .filter(Boolean)
            .join(" · "),
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
}

export function showIncome(
  w: Window,
  lines: string[],
  label: Label,
  cell: Label,
  actionName: Label,
) {
  const { payment, refusals, conditional } = w.incomeChecks;
  if (payment) {
    lines.push(
      "",
      "**Pflichtzahlung am Zugende** · Fällig " +
        payment.due +
        " · frei " +
        payment.free +
        " · nur für Einbau oder Rez " +
        payment.restricted +
        " · Fehlbetrag " +
        payment.gap +
        " · Bei Nichtzahlung verliert die Corporation.",
    );
  }
  if (conditional.length) {
    const trigger = {
      finite_pool: "erste Entnahme aus dem aktiven Vorrat",
      automatic_start_of_turn: "nächster eigener Zugbeginn mit aktiver Quelle",
      repeatable_action_income: "erste Nutzung der aktiven Quelle",
      unsuccessful_run:
        "erster erfolgloser Run auf das geschützte Fort bei aktiver Quelle",
      credit_diversion_investment:
        "erst zu Beginn eines eigenen Zugs nach der Einzahlung umgeleiteter Credits",
      immediate_on_rez: "sofort beim Rez",
      renewable_counter_on_rez: "erst beim Abruf der Marke nach Rez",
      hosted_start_reserve:
        "nächster zulässiger Abruf der gespeicherten Reserve",
      hosted_credit_bank_cycle: "erst bei der Entnahme nach dem Aufladen",
      hosted_credit_bank_investment: "erst bei der Entnahme nach dem Aufladen",
      counter_cashout_development:
        "erst beim Einlösen der Marken an der aktiven Quelle",
      fixed_source_cashout:
        "erst bei der Aktion zum Verkauf der aktiven Quelle",
      ice_sale_preparation: "erst bei einem zulässigen ICE-Verkauf",
    } satisfies Record<(typeof conditional)[number]["cadence"], string>;
    lines.push("", "**Ertrag weiterer Geldquellen**", "");
    for (const x of conditional)
      lines.push(
        "- " +
          actionName(x.action) +
          " · Frühester Eingang · " +
          trigger[x.cadence] +
          " · Prognose für " +
          x.horizonTurns +
          " Folgezüge " +
          x.projectedCredits +
          " · Aufbau " +
          x.setupCreditCost +
          (x.projectedOpportunityCostCredits === undefined
            ? ""
            : " · Klickwert " + x.projectedOpportunityCostCredits) +
          (x.cadence === "hosted_credit_bank_investment"
            ? " · Mehrertrag gegenüber der Alternative "
            : " · netto ") +
          x.projectedNetCredits +
          (x.sale
            ? " · Möglicher Verkaufserlös " +
              x.sale.credits +
              " für " +
              x.sale.clicks +
              " Klicks bei " +
              x.sale.available +
              " zulässigen ICE-Schichten"
            : ""),
      );
  }
  if (refusals.length) {
    const why = {
      source: "Quelle oder Auszahlungsart für diesen Weg nicht bestätigt",
      action: "Aktion oder Preis nicht vollständig gebunden",
      payout: "keine garantierte freie Sofortzahlung belegt",
      draw_horizon: "verbleibende Pflichtzüge gefährdet",
      terms: "Kosten, Auszahlung oder Kartenverbrauch nicht schlüssig",
      low_yield: "Ertrag unter der Schwelle für eine eigenständige Einnahme",
      capacity: "Geld oder Klicks für die Ausführung fehlen",
      demand_met: "sichtbarer Geldbedarf bereits gedeckt",
      grouped: "mit einer anderen Variante derselben Quelle gebündelt",
      bank_retained: "Guthaben für die weitere Anlage belassen",
    };
    lines.push("", "**Vor dem eigenständigen Geldangebot ausgeschieden**", "");
    for (const x of refusals)
      lines.push(
        "- " +
          actionName(x.action) +
          " · " +
          why[x.reason] +
          (x.cost
            ? " · Kosten " + x.cost.credits + ", Klicks " + x.cost.clicks
            : " · Kosten offen") +
          (x.quote.net === null
            ? " · Ertrag offen"
            : " · ausgewiesener Nettoertrag " + x.quote.net) +
          (x.executedElsewhere ? " · für anderen Auftrag ausgeführt" : ""),
      );
  }
  if (!w.income.length) return;
  lines.push(
    "",
    "**Sofortige Einnahmen**",
    "",
    "Eine Pfändung kann den angebotenen Ertrag mindern. Die Prognose zeigt den gebundenen Geldeingang. Die tatsächliche Kasse steht im Journal.",
    "",
    "| Eigenständige Geldquelle | Einsatz | Netto laut Angebot | Bestätigte Prognose | Weiterer Verlauf |",
    "| --- | --- | --- | --- | --- |",
  );
  for (const r of w.income) {
    const forecasts = r.order.heads.flatMap((h) => {
      const f = h.funding;
      if (!f) return [];
      return [
        "Kasse " +
          w.credits +
          " → " +
          f.balance +
          " (+" +
          f.gain +
          ")" +
          (f.kind === "liquidity"
            ? " · Ziel " + f.target + ", Lücke danach " + f.remaining
            : ""),
      ];
    });
    lines.push(
      "| " +
        [
          actionName(r.action) + (r.residual ? " · Restkapazität" : ""),
          r.cost
            ? r.cost.credits +
              " Credits · " +
              r.cost.clicks +
              (r.cost.clicks === 1 ? " Klick" : " Klicks")
            : "Kosten offen",
          String(r.gain),
          forecasts.length ? forecasts.join(" / ") : "keine gebundene Prognose",
          orderStatus(w, r.order, label) +
            (r.otherOrder
              ? " · gleicher Befehl für anderen Auftrag ausgeführt"
              : ""),
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
}
