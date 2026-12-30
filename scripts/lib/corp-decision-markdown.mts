import { isDeepStrictEqual } from "node:util";
import { iceQuoteReason, showIceRoutes } from "./corp-ice-report.mjs";
import { firstScoreReview } from "./corp-score-review.mts";
import { showRemote } from "./corp-remote-report.mjs";
import { showIncome, showInvestments } from "./corp-economy-report.mjs";
import type { CorpDecisionExplanation } from "../../packages/ai/src/simulation";
import type { HandReview } from "./corp-hand-review.mts";
import type { DevelopmentReview } from "./corp-development-review.mts";
type W = CorpDecisionExplanation;
type D = NonNullable<W["decision"]>;
const labels: Record<string, string> = {
  corp: "Corporation",
  runner: "Runner",
  no_follow_up_click: "Ein weiterer Klick fehlt",
  existing_overflow: "Hand bereits zu voll",
  missing_mandatory_draw: "Pflichtziehmenge unbekannt",
  no_funded_search_or_transfer: "Kein finanzierter Such- oder Übertragungsweg",
  missing_turn_start: "Zugbeginn fehlt im Verlauf",
  previous_draw_then_save: "Im Vorzug gezogen und danach gespart",
  optional_start_draw: "Freiwilliger Zug zu Beginn bereits genutzt",
  draw_already_attempted: "In diesem Zug bereits zusätzlich gezogen",
  no_credit_after_reserves: "Kein freier Credit nach Abzug der Reserven",
  unknown_draw_projection: "Ziehwirkung ungeklärt",
  single_draw_only: "Nur einfaches Ziehen empfohlen",
  unknown_draw_cost: "Ziehkosten unbekannt",
  draw_cost_exceeds_budget: "Ziehkosten über dem verfügbaren Budget",
  draw_click_budget: "Klickbudget für den Ziehweg reicht nicht",
  draw_changes_other_zones: "Ziehen verändert weitere Kartenbestände",
  draw_exceeds_capacity: "Ziehmenge übersteigt die Handgröße",
  draw_horizon: "Zu wenig Karten für zwei weitere Pflichtziehungen",
  unknown_draw_source: "Quelle der Ziehwirkung unbekannt",
  not_pure_draw: "Reine Ziehwirkung nicht belegt",
  no_draw_candidate: "Kein passender Ziehbefehl",
  funded_transfer: "Finanzierte Übertragung",
  prepared_transfer: "Vorbereitete Übertragung",
  hq_agenda: "Agenda bereits in HQ",
  remote_agenda: "Agenda bereits im Fort",
  hq_and_remote: "Agenden in HQ und im Fort",
  unknown_rd: "Verbleibende Punkte in F&E unbekannt",
  no_rd_points: "Keine verbleibenden Punkte in F&E",
  funded_fort: "Finanziertes Wertungsfort",
  opening: "Finanzierter Aufbau",
  staged: "Geplanter Ausbau",
  race: "Wettlauf zur Wertung",
  admitted: "Zugelassen",
  defer_for_capacity_release: "Zunächst Handplatz schaffen",
  defer_for_current_funding: "Zunächst Finanzierung sichern",
  blocked_attempt_budget: "Versuche aufgebraucht",
  blocked_unknown_projection: "Prognose ungeklärt",
  blocked_end_turn_overflow: "Überhang am Zugende",
  blocked_cleanup_exposure: "Risiko beim Abwurf",
  blocked_mandatory_draw_hand_capacity: "Platz für Pflichtziehung fehlt",
  blocked_competing_score_or_defense:
    "Konkurrierende Wertung oder Verteidigung",
  blocked_deckout_horizon: "Sicherheitsabstand zum leeren Deck unterschritten",
  change: "Wechsel",
  reference: "Vorauswahl bestätigt",
  tie: "Gleichstand",
  increased_risk: "Erhöhtes Risiko verhindert den Wechsel",
  hq_transfer_unproved: "Wechsel aus HQ nicht abgesichert",
  unconfirmed_hq_cover: "HQ-Vorteil bei geplantem Nachzug offen",
  unfunded: "Finanzierung nicht gesichert",
  limited: "Suchgrenze erreicht",
  single_known: "Weniger als zwei bewertbare Wege",
  restricted_credits: "Eingeschränkt verfügbare Credits",
  different_projects: "Unterschiedliche Wertungsprojekte",
  joint_rez_choice: "Gemeinsame Rez-Finanzierung offen",
  other_plan: "Ein anderer Plan kam zum Zug",
  abstained: "Keine Zielwahl",
  first_only: "Nur der erste Befehl liegt vor",
  confirmed: "Folge bestätigt",
  replanned: "Neu geplant",
  prefix: "Bisher nur ein Teil ausgeführt",
  potential: "Potenzial",
  clicks: "Klicks",
  liquidity: "Freie Mittel",
  scored: "Beitrag der Agendapunkte",
  no_two_click_fort: "Kein finanziertes Fort bei zwei Klicks",
  other_effect: "Weitere Wirkung außerhalb des Agendavergleichs",
  credits: "Credits",
  threat: "Bedrohung",
  reserve: "Reserve",
  fort: "Fort",
  score: "Wertung",
  remote: "Wertungsfort",
  defense: "Verteidigung",
  economy: "Wirtschaft",
  hand: "Hand",
  ambush: "Falle",
  completion: "Zugabschluss",
  execution: "Ausführung",
  punish: "Bestrafung",
  purge: "Virusantwort",
  gain_credit: "Grundgeld",
  end_turn: "Zugende",
  draw_card: "Ziehen",
  presented: "im Vergleich",
  "corp_action.main": "Corp-Aktion",
  "runner_action.main": "Runner-Aktion",
  "corp_discard.select_cards": "Abwurf wählen",
  install_card: "Einbau",
  play_operation: "Operation",
  score_agenda: "Agenda werten",
  advance_card: "Entwicklung",
  rez_card: "Rez",
  single_purpose: "Nur ein Angebot",
  priority: "Geschützter Vorrang",
  bound_score: "Gebundenes Wertungsfenster",
  retained: "Laufender Auftrag",
  outside_midgame: "Außerhalb der freien Auswahl",
  locked_sequence: "Gebundene Ausführung",
  obligations: "Abweichende Pflichten",
  other_priority: "Andere Priorität",
  equivalent_facts: "Gleiche Vergleichsmerkmale",
  same_reference_command: "Gleicher Befehl wie die Vorauswahl",
  same_command: "Gleicher Befehl",
  follow_up_only: "Nur als Folgeschritt",
  other_executor: "Anderer Ausführer",
  duplicate: "Doppelter Vorschlag",
  information_boundary: "Neue Information nötig",
  outside_forecast: "Wirkung außerhalb der Vorschau",
  pending_resolution: "Auflösung steht aus",
  unresolved_risk: "Zugriff ungeklärt",
  budget: "Suchbudget erschöpft",
  joint_defense_and_score_budget_unfunded:
    "Gemeinsame ICE-Auswahl und Reserve zu teuer",
  not_completable_next_corp_turn: "Zu viele Entwicklungen für den nächsten Zug",
  unproved_next_turn: "Nächste Wertung nicht belegt",
  no_native_end_turn: "Kein direkter Zugabschluss",
  corp_agenda_safekeeping_waits_for_funded_score:
    "Wartet auf eine finanzierte Wertung",
  not_mixed: "Keine gemischte Gruppe mit zwei vergleichbaren Enden",
  open_reference: "Der ursprünglich gewählte Weg ist offen",
  tied_best: "Mehrere Wege haben den besten Teilwert",
  reference_best: "Die Vorauswahl erreicht bereits den besten Teilwert",
  pending_order: "Ein älterer Folgeauftrag steht zur Prüfung",
  same_action: "Der erste Befehl ist identisch",
  changed: "Eindeutiger Vorsprung eines anderen Befehls",
  depth_limit: "Maximale Tiefe",
  no_successor: "Kein belegter Folgeschritt",
  turn_complete: "Zugende",
  expanded: "weiter untersucht",
  score_discovery: "Wertung",
  score_reconciliation: "Ortsabgleich",
  remote_site: "Fort",
  central_scan: "Zentralenschutz",
  protection_scan: "Wertungsschutz",
  defense_service: "Verteidigung",
  economy_demand: "Geldbedarf",
  economy_route: "Finanzierung",
  waiting: "Wartet",
  removed: "Entfällt",
  uncertified: "Unbestätigt",
  unresolved: "Offen",
  corp_score_protection_required: "Schutz erforderlich",
  corp_recently_compromised_score_remote_requires_reprotection:
    "Das kürzlich angegriffene Fort braucht erneut Schutz",
  already_ranked: "Bereits in der ursprünglichen Suche berücksichtigt",
  not_projected: "Keine passende Folgeaktion der Engine",
  corp_last_click_score_install_deferred:
    "Einbau am letzten Klick zurückgestellt",
  prepared_install: "Vorbereiteter Ort bevorzugt",
  corp_resident_score_parent_dominates_sibling_route:
    "Bestehender Schutzauftrag hat Vorrang",
  corp_comparable_contested_score_window: "Einbau trotz möglichem Zugriff",
  step_replaced: "Anderer Schritt im selben Projekt",
  corp_funded_protected_score_install: "Geschützter Einbau finanziert",
  same_project: "Mit gleichem Projekt zusammengeführt",
  corp_contested_install_trial: "Einbau zusätzlich zugelassen",
  corp_agenda_safekeeping: "Vorsorgliche Sicherung",
  corp_funded_protected_score_advance: "Entwicklung geschützt und finanziert",
  no_install_projection: "Einbaufolge ungeklärt",
  corp_score_horizon_unbounded: "Wertung nicht rechtzeitig belegt",
  corp_score_protection_funding_gap: "Schutz noch nicht finanziert",
  no_progress: "Kein belegter Fortschritt",
  existing_stop: "Stopp bereits vorhanden",
  other_remote_target: "Anderes Fort im Schutzauftrag",
  score_precedes_capacity: "Wertung vor zusätzlichem Handplatz",
  last_click_income: "Geld für die Wertung am letzten Klick",
  stalled_funding: "Ansparen kommt nicht voran",
  funded_search_first: "Finanzierte Suche hat Vorrang",
  protected_opening_first: "Geschützter Einbau hat Vorrang",
  corp_global_defense_cannot_invent_an_unbound_new_remote_objective:
    "kein eigenständiger Schutzauftrag für ein neues Fort",
  corp_archives_ice_install_has_no_visible_agenda_pressure:
    "kein sichtbarer Agendadruck im Archiv",
  corp_ice_install_cannot_reduce_engine_certified_zero_access_probability:
    "Zugriffschance laut Engine bereits null",
  corp_additional_ice_install_consumes_known_central_rez_reserve:
    "würde die Rez-Reserve verbrauchen",
  corp_global_defense_cannot_overlayer_an_unbound_empty_remote:
    "leeres Fort ohne Schutzauftrag",
  corp_ice_install_position_effect_quote_unknown:
    "Wirkung an dieser Position ungeklärt",
  corp_ice_install_future_effect_has_no_following_encounter:
    "keine weitere Begegnung für die Wirkung",
  corp_off_server_access_threat_current_facts_unknown:
    "Zugriff über anderen Eingang ungeklärt",
  corp_off_server_ice_install_consumes_central_rez_reserve:
    "würde die zentrale Rez-Reserve verbrauchen",
  install_cost_semantics_unknown: "Einbaukosten ungeklärt",
  action_or_server_binding_unknown: "Befehl oder Ziel ungeklärt",
  central_defense_allocation_unknown: "zu schützende Zentrale ungeklärt",
  post_install_rez_quote_missing_after_known_projection:
    "Rez-Preis nach Einbau offen",
  new_remote: "Neues Fort",
  existing_site_binding: "Ort bereits gebunden",
  after_assessment_unknown: "Schutz nach Einbau offen",
  post_install_fort_quote_incomplete:
    "Angaben zum Fort nach Einbau unvollständig",
  post_install_source_rez_branches_incomplete:
    "Rez-Varianten nach Einbau unvollständig",
  relative_ice_dependency: "abhängig von der Lage anderer ICE",
  modifier_dependency: "abhängig von weiteren Modifikatoren",
  rez_lifecycle_dependency: "abhängig vom Ablauf der Aktivierung",
  variable_rez_choice_required: "variable Rez-Kosten erfordern eine Wahl",
  mandatory_rez_cost_projection_required:
    "zusätzliche Pflichtkosten für Rez zu klären",
  non_fixed_run_facts: "Bedingungen des Runs noch offen",
  post_install_source_rez_reserve_frame_unavailable:
    "Reserve für Rez nach Einbau nicht belegt",
  unsafe_price_and_reserve: "Preis und Reserve nicht sicher kombinierbar",
  reserve_exceeds_certified_funding:
    "Reserve übersteigt die bestätigten Mittel",
  reserve_without_rez_branch: "keine passende Rez-Variante für die Reserve",
  post_install_rez_composition_not_certified: "Rez nach Einbau nicht belegt",
  path_assessment_unknown: "Vergleich der Angriffswege offen",
  incomplete_existing_path_quote: "Bestehende ICE-Folge unvollständig",
  unmodeled_card_mechanics: "Karteneffekt nicht abgebildet",
  corp_draw_has_no_exact_parent_need: "Kein konkreter Ziehauftrag",
  increases_access_exposure: "Höheres Zugriffsrisiko als beim Warten",
  comparable_contested_window: "Vergleichbares Zugriffsrisiko",
  improves_access_exposure: "Geringeres Zugriffsrisiko als beim Warten",
  corp_ice_install_has_no_executable_funded_or_project_bound_defense_route:
    "Kein finanzierter oder gebundener Schutzweg",
  intent_excludes_new_ambush: "Ausrichtung sieht keine neue Falle vor",
  campaign_route_rank: "Andere Kampagnenroute vorn",
  decoy_site_rank: "Anderer Ort für die Täuschung vorn",
  ambush_site_rank: "Anderer Fallenort vorn",
  same_rank: "Gleicher Suchrang",
  branch_limit: "Verzweigung begrenzt",
  second_new_remote: "Zweites neues Fort",
  no_continuation_rank: "Kein zugelassener Anschluss",
  sale_branch_replaced: "Platz für die Alternative ohne Verkauf",
  activation_not_offered: "Aktivierung nicht angeboten",
  no_counters: "Keine Virusmarker",
  no_purge_benefit: "Keine belegte Wirkung der Bereinigung",
  native_score_continuation_not_bounded:
    "Fortsetzung bis zur Wertung ungeklärt",
  hq_wait: "Risiko beim Warten in HQ ungeklärt",
  agenda_install: "Zugriffsrisiko nach Einbau ungeklärt",
  unknown_protection: "Schutz unbekannt",
  subset_assessment_unknown: "Teilprüfung offen",
  wait_window: "Zugende beim Warten",
  random_strength_or_derez_auto_pass:
    "Zufällige Stärke oder Deaktivierung mit automatischem Passieren",
  rd: "F&E",
  hq: "HQ",
  archives: "Archiv",
  corp_additional_central_ice_deferred_without_exact_route:
    "Kein konkreter Auftrag für zusätzliches Zentral-ICE",
  corp_additional_remote_ice_deferred_without_exact_route:
    "Kein konkreter Auftrag für zusätzliches Fort-ICE",
  corp_exact_draw_projection_exceeds_hand_capacity:
    "Ziehen überschreitet das Handlimit",
  corp_card_action_has_no_exact_parent_need:
    "Kein Auftrag für diese Kartenaktion",
  corp_agenda_install_has_no_admitted_score_parent:
    "Kein zugelassenes Wertungsprojekt",
  corp_hq_overflow_install_rejected_reserved_score_server:
    "Fort für Wertung reserviert",
  corp_score_protection_assessment_unknown: "Wertungsschutz ungeklärt",
  corp_ice_install_assessment_unknown: "Einbauwirkung ungeklärt",
  corp_virus_purge_has_no_visible_strategic_pressure:
    "Kein sichtbarer Virusdruck",
  corp_prepared_score_parent_dominates_sibling_route:
    "Vorbereitete Wertung bevorzugt",
  corp_conditional_punish_setup_has_no_feasible_campaign:
    "Keine ausführbare Bestrafung",
  corp_score_acceleration_support_has_no_bound_score_project:
    "Keine Wertung für eine Beschleunigung gebunden",
  lease_consumer_selection: "Anderer Auftrag erhält den Platz",
  earlier_protection_request: "Früherer Schutzauftrag",
  score_precedes_layer: "Wertung vor weiterem ICE",
  funding_route_selection: "Anderer Finanzierungsweg",
  demand_not_carried: "Bedarf nicht übernommen",
  leased_site_first: "Gebundener Ort bevorzugt",
  point_margin: "Punktedifferenz",
  terminal_risk: "Unmittelbare Niederlage",
  maximum_risk: "Höchstes Zugriffsrisiko",
  next_turn: "Wertung im nächsten Zug",
  reserve_gap: "Fehlende Reserve",
  overload: "Überzählige Handkarten",
  central_access: "Zugriff auf dieselbe Zentrale",
  cover_cost: "Schutzkosten derselben Zentrale",
  equal: "Kein Unterschied bei den geprüften Merkmalen",
  score_recipient_changed: "Wechsel des Wertungsprojekts",
  terminal_in_subset: "Spielende und reguläres Zugende getrennt prüfen",
  defense_recipient_changed: "Anderes ICE oder anderes Schutzziel",
  no_card_target: "kein bestimmter Kartenempfänger",
  owner_signal_without_current_route:
    "Bedarf gemeldet, aktuell keine ausführbare Route",
  current_binding: "Aktueller Auftrag im Angebot",
  funding_only: "Finanzierung offen",
  productive: "Produktiver Einbau",
  prepare_operation: "Operation vorbereiten",
  unconfirmed_step: "nächster Auftrag nicht eindeutig belegt",
  further_income: "weiterer Geldklick",
  different_step: "andere Handlung",
  different_card: "andere Kartenkopie",
  different_site: "gleiche Karte an anderem Ort",
  unconfirmed_site: "Ort nicht eindeutig belegt",
  target_action: "gebundene Zielaktion ausgeführt",
  unknown_payment: "Zahlungswirkung nicht isolierbar",
  no_payment: "keine Grundkosten in Credits",
  covered_before: "Grundkosten bereits vorher gedeckt",
  crossed_cost: "Geldklick deckte die zuvor fehlenden Grundkosten",
  continued: "Auftrag beibehalten",
  better_line: "Besserer Weg",
  safer_tie: "Sicherere Folge bei Gleichstand",
  not_offered: "Folgeschritt fehlt",
  incomplete: "Offene Folge",
  not_legal: "Folgeschritt nicht legal",
  new_turn: "Neuer Zug",
  progress: "Punkte und Entwicklung",
  timing: "Wertungsfenster",
  exposure: "Zugriffsrisiko",
  funding: "Finanzierung",
  resources: "Klicks und freie Mittel",
  deck: "Deck und Werkzeuge",
  opportunity: "Zeit und Sieggefahr",
  abilities: "Fähigkeiten",
};
const owners: Record<string, string> = {
  score_agenda: "Wertung",
  establish_scoring_remote: "Wertungsfort",
  defend_servers: "Verteidigung",
  economy: "Wirtschaft",
  respond_to_virus_pressure: "Virusantwort",
  punish_campaign: "Bestrafung",
  execute_punish_sequence: "Ausführung",
  ambush_and_bluff: "Falle",
  hand_and_agenda_management: "Hand",
  complete_turn: "Zugabschluss",
};
export const label = (s: string) =>
  s.startsWith("corp.")
    ? (owners[s.slice(5)] ?? s)
    : s
        .split(":")
        .map((k) => labels[k] ?? k)
        .join(" · ");
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const linearNumber = (n: number) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: 4 });
const cell = (s: string) => s.replaceAll("|", "∣").replace(/[\r\n]/g, " ");
function action(w: W, id: string | null) {
  const a = w.observation.legal.find((a) => a.action === id);
  return a
    ? [label(a.type), a.card, a.site && label(a.site), "(" + a.action + ")"]
        .filter(Boolean)
        .join(" ")
    : (id ?? "–");
}
function maestroVerdict(c: NonNullable<D["competition"]>) {
  return (
    (c.scope === "open"
      ? "Offener Vergleich"
      : c.scope === "partial"
        ? "Teilbewertung"
        : "Vollständige Bewertung") +
    " · " +
    label(c.reason)
  );
}

function showCompetition(d: D, lines: string[]) {
  const c = d.competition!;
  const slots = (ids: number[]) => ids.map((i) => "#" + i).join(", ");
  const hidden = "hidden" in c ? c.hidden : [];
  lines.push(
    "",
    "**Maestro H** · " +
      maestroVerdict(c) +
      ". Vorauswahl #" +
      d.reference +
      " → Auswahl **#" +
      d.selected +
      "**.",
  );
  if (hidden.length)
    lines.push("Ohne Wert wegen unbekannter Ziehung · " + slots(hidden) + ".");
  if (c.rows) {
    const tie = "tieBreak" in c ? c.tieBreak : undefined;
    const reserve = "reserve" in c ? c.reserve : undefined;
    if (
      c.basis === "agenda" &&
      (typeof reserve !== "number" ||
        !Number.isSafeInteger(reserve) ||
        reserve < 0)
    )
      throw Error("corp_report:agenda_reserve");
    lines.push(
      "Wertbasis · " +
        (c.basis === "delta"
          ? "Änderung gegenüber der Ausgangslage"
          : c.basis === "agenda"
            ? "gemeinsame Agendareserve von " +
              reserve +
              (reserve === 1 ? " Credit" : " Credits")
            : "Zugende") +
        ". Höchstwert bei " +
        slots(tie?.linearLeaders ?? c.leaders) +
        (tie
          ? ". Vergleich des Zugendes für " +
            label(tie.target) +
            " ergibt #" +
            tie.selected
          : "") +
        ".",
    );
    for (const row of c.rows) {
      const parts = Object.entries(row.components)
        .filter(([, n]) => n !== 0)
        .map(([k, n]) => label(k) + " " + linearNumber(n));
      if (parts.length)
        lines.push("", "- #" + row.index + " · " + parts.join(" · "));
    }
  }
  const done = c.execution;
  if (done)
    lines.push(
      "",
      "Vorschau #" +
        done.preview +
        " · " +
        done.confirmedSteps +
        " von " +
        done.expectedSteps +
        (done.expectedSteps === 1
          ? " Schritt bestätigt"
          : " Schritten bestätigt") +
        (done.status === "confirmed" ? "" : " · " + label(done.status)) +
        ".",
    );
}
function verdict(w: W) {
  const d = w.decision;
  if (w.observation.procedure === "ice_priority")
    return "ICE-Zielwahl vorbereitet · kein Zielvergleich · Vorrang bleibt bestehen";
  if (w.iceDestination)
    return "ICE-Zielwahl · " + label(w.iceDestination.execution);
  if (d?.competition) return maestroVerdict(d.competition);
  if (!d) return "Engine-Fenster";
  if (d.block) return w.kind === "turn_end" ? "Zugabschluss" : label(d.block);
  if (!d.evaluated) return "Kein Bewertungsaufruf";
  if (d.measuredTrial)
    return d.measuredTrial.reason === "changed"
      ? "Teilwahl mit Wechsel"
      : "Teilwahl ohne Wechsel";
  if (d.continuation === "continued" && d.selected !== d.afterTie)
    return "Fortsetzung vor Neuwahl";
  if (d.open.length) return "Offene Vorschau";
  if (d.selected !== d.byValue) return "Entscheidung bei Gleichstand";
  if (d.leaders.length > 1)
    return d.reference === d.selected
      ? "Gleichstand mit Vorauswahl"
      : "Geteilte Spitze";
  return "Höchster Punktwert";
}
function funding(o: D["options"][number]) {
  const f = o.funding;
  if (!f || o.command !== "gain_credit") return "";
  const card = o.binding.fundedCard;
  return (
    " · " +
    cell(
      [
        card && [card.title, "(" + card.copy + ")"].filter(Boolean).join(" "),
        o.binding.site && label(o.binding.site),
        "+" + f.gain + " auf " + f.balance,
        f.target !== null && "Ziel " + f.target,
        f.remaining !== null && "fehlend " + f.remaining,
      ]
        .filter(Boolean)
        .join(" · "),
    )
  );
}
function explainChoice(w: W, d: D, lines: string[], linear: boolean) {
  const chosen = d.options[d.selected]!;
  const active = d.origins.filter(
    (o) => o.instances || o.routes || o.submitted || o.beneficiary,
  );
  if (active.length)
    lines.push(
      "| Modul | Pläne | Bereit | Wege | Erste Schritte | Nach Bündelung | Als Ausführer | Als Ziel |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
      ...active.map(
        (o) =>
          "| " +
          [
            label(o.role),
            o.instances,
            o.ready,
            o.routes,
            o.materialized,
            o.distinct,
            o.submitted,
            o.beneficiary,
          ].join(" | ") +
          " |",
      ),
      "",
    );
  const search = d.coverage;
  if (search) {
    lines.push(
      "**Suchbudget** · " +
        search.visits +
        " von " +
        search.limit +
        " Projektionen. Verteilung auf den ersten, zweiten und weitere Schritte " +
        search.byDepth.join(" / ") +
        ". Bei " +
        search.covered +
        " von " +
        search.byOption.length +
        " Einstiegen ist mindestens ein messbares Zugende oder das Partieende belegt.",
      "",
    );
    if (search.byOption.some((r) => r.pending || r.unknown))
      lines.push(
        "| Weg | Geprüft | Davon unbekannt | Messbare Enden | Vorher verworfen | Am Limit übrig |",
        "| --- | ---: | ---: | ---: | ---: | ---: |",
        ...search.byOption.map(
          (r) =>
            "| #" +
            [
              r.option,
              r.visits,
              r.unknown,
              r.endings,
              r.excluded,
              r.pending,
            ].join(" | ") +
            " |",
        ),
        "",
        "Auch ein unbekannter Ausgang kostet einen Prüfschritt. Verworfene und noch wartende Fortsetzungen verbrauchen keinen. Die Zahlen beziehen sich auf die Schritte im Suchbaum.",
        "",
      );
  }
  if (!d.competition && (d.block || !d.evaluated))
    lines.push(
      "Der Bewerter wurde nicht aufgerufen. Die Spalte Wert bleibt leer.",
    );
  if (chosen.binding.action !== w.execution.action)
    lines.push(
      w.defense?.installation?.draw
        ? "Die markierte Vorauswahl beschreibt die Suche. Die Engine hat das tatsächliche Ziel ausgelost."
        : "Der bereits gebundene Befehl wird ausgeführt. Die markierte Vorauswahl beschreibt die erneute Suche.",
    );
  if (!d.competition && d.evaluated && d.open.length)
    lines.push(
      "Der Vergleich des gesamten Felds enthält sich. Die gespeicherten Gleichwerte sind keine Nutzenschätzung. Offene Wege sind " +
        d.open
          .map((a) => "#" + a.option + " (" + label(a.reason) + ")")
          .join(", ") +
        ".",
    );
  lines.push(
    "",
    "| Weg | Ziel · Ausführer | Erster Befehl | Vorschau | Wert | Rückstand |",
    "| --- | --- | --- | --- | ---: | ---: |",
  );
  for (const o of d.options) {
    const path = o.projected?.map((s) => label(s.type)).join(" → ");
    lines.push(
      "| " +
        (o.selected ? "**#" + o.index + "**" : "#" + o.index) +
        " | " +
        label(o.goal) +
        (o.category === "not_chosen" ? " (nicht gewählt)" : "") +
        " · " +
        label(o.provider) +
        funding(o) +
        (o.goal === "score" &&
        (o.provider === "hand" || o.provider === "economy") &&
        o.command === "install_card" &&
        o.binding.site
          ? " · Wertungsziel " + label(o.binding.site)
          : "") +
        " | " +
        cell(action(w, o.binding.action)) +
        " | " +
        (path || "–") +
        (o.stop && o.stop !== "turn_complete"
          ? " (" + label(o.stop) + ")"
          : "") +
        (o.limited ? " · Suche begrenzt" : "") +
        " | " +
        (!d.competition && d.open.length && d.evaluated
          ? "Enthaltung"
          : (linear || d.competition) && o.value !== null
            ? linearNumber(o.value)
            : (o.value ?? "–")) +
        " | " +
        (!d.competition && d.open.length
          ? "–"
          : (linear || d.competition) && o.behind !== null
            ? linearNumber(o.behind)
            : (o.behind ?? "–")) +
        " |",
    );
  }
  if (d.competition) return showCompetition(d, lines);
  if (!d.evaluated) return;
  lines.push(
    "",
    "Vorauswahl #" +
      d.reference +
      (d.open.length ? " → nach Enthaltung #" : " → nach Punkten #") +
      d.byValue +
      " → nach Gleichstandsprüfung #" +
      d.afterTie +
      " → nach Planprüfung **#" +
      (d.measuredTrial?.from ?? d.selected) +
      "**" +
      (d.measuredTrial ? " → nach Teilwahl **#" + d.selected + "**" : "") +
      ".",
  );
  if (d.measuredTrial) lines.push("", label(d.measuredTrial.reason) + ".");
  for (const t of d.ties)
    lines.push(
      "",
      "Gleichstand zwischen #" +
        t.incumbent +
        " und #" +
        t.challenger +
        " · " +
        label(t.criterion) +
        " · danach liegt #" +
        (t.delta > 0 ? t.challenger : t.incumbent) +
        " vorn.",
    );
  if (d.continuation === "continued" && d.selected !== d.afterTie)
    lines.push(
      "Der bestätigte Folgeauftrag bleibt bei " +
        (linear && chosen.behind !== null
          ? linearNumber(chosen.behind)
          : chosen.behind) +
        " Punkten Rückstand innerhalb der Toleranz von drei Punkten.",
    );
  if (d.immediate)
    lines.push(
      "",
      "**Kosten der ersten Handlung**",
      "",
      "Die drei Kostenspalten gelten für den jeweiligen Befehl. Die letzten beiden Spalten stammen aus der ersten vollständigen Projektion. Ein offener Folgestand erhält keinen Schätzwert. Insbesondere bleibt die nächste Karte beim Ziehen unbekannt.",
      "",
      "| Angebot | Handlung | Klickpreis | Creditpreis | Punktkosten | Klicks danach | Kasse danach |",
      "| --- | --- | ---: | ---: | ---: | ---: | ---: |",
      ...d.immediate.map(
        ({ option, command, quote, after }) =>
          "| " +
          [
            "#" + option,
            label(command),
            quote.clicks,
            quote.credits,
            quote.agendaPoints,
            after?.clicks ?? "offen",
            after?.credits ?? "offen",
          ].join(" | ") +
          " |",
      ),
    );
  const subset = d.measuredComparison;
  if (subset && !subset.scores) {
    lines.push("", "Keine Teilwertung · " + label(subset.reason) + ".");
    return;
  }
  if (subset?.scores)
    lines.push(
      "",
      d.measuredTrial
        ? "**Teilwahl im Simulator**"
        : "**Nachrechnung der vollständigen Zugenden**",
      "",
      d.measuredTrial
        ? "Der Simulator hat nur die vollständigen Zugenden dieser Gruppe verglichen. Die offenen Wege bleiben unbewertet. Die Teilwahl bindet keine Folgeaktion."
        : "Die folgenden Werte wurden nach der Partie aus den vorhandenen Vorschauen berechnet. Die offenen Wege bleiben unbewertet. Diese Tabelle hatte keinen Einfluss auf die Auswahl.",
      "",
      (subset.referenceGap === null
        ? "Die Vorauswahl ist offen und kann nicht verglichen werden."
        : "Rückstand der Vorauswahl innerhalb der Teilmenge · " +
          subset.referenceGap +
          " Punkte.") +
        " Spannweite · " +
        subset.spread +
        " Punkte.",
    );
  if (linear) return;
  const rows = subset?.scores
    ? subset.scores.map((s) => ({
        index: s.option,
        contributions: s.components,
        value: s.value,
        adjustment: null,
      }))
    : d.open.length
      ? []
      : d.options;
  if (rows.length) {
    lines.push(
      "",
      "| Wertbeitrag | " + rows.map((o) => "#" + o.index).join(" | ") + " |",
      "| --- |" + rows.map(() => " ---: |").join(""),
    );
    for (const k of Object.keys(rows[0]!.contributions!)) {
      const amounts = rows.map(
        (o) =>
          Object.entries(o.contributions!).find(([name]) => name === k)![1],
      );
      if (amounts.some((n) => n !== 0))
        lines.push(
          "| " + label(k) + " | " + amounts.map(signed).join(" | ") + " |",
        );
    }
    if (rows.some((o) => o.adjustment))
      lines.push(
        "| Zusatz des Bewerters | " +
          rows.map((o) => signed(o.adjustment!)).join(" | ") +
          " |",
      );
    lines.push(
      "| **Summe** | " + rows.map((o) => signed(o.value!)).join(" | ") + " |",
    );
  }
}
function explainInstallations(w: W, d: D, lines: string[]) {
  const rows: string[] = [];
  const route = (path: string[]) => path.map(label).join(" → ");
  if (d.paths) {
    lines.push(
      "",
      "**Gemeinsam bewertete Fortsetzungen**",
      "",
      (d.linear
        ? "Die Endauswahl erhielt alle besuchten, messbaren Zugenden."
        : "Die Endauswahl erhielt auch die zusätzlichen Einbaufolgen.") +
        " Bei Gleichstand innerhalb eines Auftrags bleibt die ursprüngliche Vorschau vorn.",
      "",
      "| Auftrag | Herkunft | Folge | Punkte | Auswahl |",
      "| --- | --- | --- | ---: | --- |",
      ...d.paths.map(
        (p) =>
          "| " +
          [
            "#" + p.option,
            (p.additional ? "zusätzlich " : "Vorschau ") + p.preview,
            cell(route(p.path)),
            d.linear ? linearNumber(p.value) : signed(p.value),
            p.selected ? "gewählt" : p.retained ? "für Auftrag" : "–",
          ].join(" | ") +
          " |",
      ),
    );
  }
  for (const o of d.options) {
    const r = o.installation;
    if (!r) continue;
    const card = o.binding.fundedCard!;
    const description =
      "#" +
      o.index +
      " · " +
      (card.title ?? card.copy) +
      " · " +
      label(o.binding.site!);
    if (!r.attempts.length) {
      rows.push(
        "- " +
          cell(
            description +
              " · " +
              (r.limited
                ? label("budget")
                : o.projected?.[0]?.clicksAfter === 0
                  ? "nach der Einnahme kein Klick übrig"
                  : "kein Einbau dieser Karte an diesem Ort in der Vorschau"),
          ),
      );
      continue;
    }
    rows.push(
      "- " +
        cell(
          description +
            (r.retained ? " · beste Vorschau " + route(r.retained) : "") +
            (r.limited ? " · " + label("budget") : ""),
        ),
    );
    for (const a of r.attempts) {
      const gap =
        a.gap === null
          ? null
          : a.retained
            ? "beste Vorschau"
            : a.gap === 0
              ? "punktgleich"
              : "Rückstand " + a.gap;
      rows.push(
        "  - " +
          cell(
            [
              route(a.path),
              label(a.stop),
              a.gap !== null && signed(a.value!) + " Punkte",
              gap,
              ...(a.changes?.map(
                (x) => label(x.name) + " " + signed(x.difference),
              ) ?? []),
            ]
              .filter(Boolean)
              .join(" · "),
          ),
      );
    }
  }
  if (rows.length)
    lines.push(
      "",
      "**Einbau nach einem Geldklick**",
      "",
      "Die Beiträge erklären den Vorsprung der besten Vorschau innerhalb des jeweiligen Geldauftrags. Die gemeinsame Bewertung folgt erst danach.",
      "",
      ...rows,
    );
}
function iceReview(quote: NonNullable<W["observation"]["requestedIce"]>) {
  const prices = (
    entries: { source: string; credits: number; agendaPoints: number }[],
  ) =>
    entries.length
      ? entries
          .map(
            (s) =>
              s.source +
              " " +
              s.credits +
              (s.agendaPoints
                ? " und " + s.agendaPoints + " Agendapunkte"
                : ""),
          )
          .join(", ")
      : "keine";
  const routes = quote.routes.map((r) =>
    [
      label(r.disposition),
      "Einbau " + r.install,
      "gewählte Rez-Kosten " + prices(r.selected),
      r.minimum && "mögliche Rez-Kosten " + prices(r.minimum),
      r.gap !== null && "fehlend " + r.gap,
      r.centralGap !== null && "Lücke beider Zentralen " + r.centralGap,
      !r.complete && "Rez-Suche unvollständig",
      r.current
        ? "Kostenprüfung bestanden"
        : "Kosten oder Bindung nicht bestätigt",
      r.funded ? "finanziert" : "nicht finanziert",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  return [
    quote.source,
    label(quote.site),
    quote.credits + " Credits",
    quote.clicks === 1 ? "1 Klick" : quote.clicks + " Klicks",
    ...(routes.length
      ? routes
      : ["kein allgemeiner Einbauweg für diese Karte"]),
  ].join(" · ");
}

type Access = NonNullable<
  Extract<
    W["observation"]["windowPairs"][number]["wait"],
    { knowledge: "known" }
  >["access"]
>;

export function describeAgendaAccess(access: Access | null) {
  if (!access) return "Weg nicht aufgezeichnet";
  const path = (line: Access["maximum"]) => {
    if (!line) return null;
    const steps = line.steps.map(
      ({ entry, target, depth }) =>
        (entry === target
          ? label(target)
          : label(entry) + " → " + label(target)) +
        (depth === null ? "" : " (Tiefe " + depth + ")"),
    );
    if (line.preparationClicks)
      steps.unshift(
        line.preparationClicks +
          (line.preparationClicks === 1
            ? " Vorbereitungsklick"
            : " Vorbereitungsklicks"),
      );
    return steps.join(", dann ");
  };
  const max = path(access.maximum),
    exposure = path(access.exposure);
  return [
    ...access.agendas.map((a) => label(a.site) + " #" + a.source),
    ...(access.rd ? ["F&E ohne Kartenidentität"] : []),
    ...(max && isDeepStrictEqual(access.maximum, access.exposure)
      ? ["Weg " + max]
      : [
          ...(max ? ["Weg zum Maximum " + max] : []),
          ...(exposure ? ["Weg zur Exposition " + exposure] : []),
        ]),
  ].join(" · ");
}

const windowPurpose = {
  score: "Wertung",
  funded_development: "Finanzierte Entwicklung",
  safekeeping: "Vorsorgliche Sicherung",
  second_turn_install: "Einbau für eine Wertung im zweiten Folgezug",
} satisfies Record<WindowCheck["purpose"], string>;

type WindowCheck = W["observation"]["windowChecks"][number];

function stoppedWindow(check: Extract<WindowCheck, { pair: null }>) {
  return [
    check.projectedSite &&
      check.site !== check.projectedSite &&
      "Ziel in der Vorschau " + check.projectedSite,
    {
      installation: "Abbruch bei der Einbauprojektion",
      runner_window: "Abbruch beim Übergang zum Runner",
      score: "Abbruch bei der Wertungsfortsetzung",
      funded_development: "Abbruch bei der Finanzierung der Entwicklung",
    }[check.stoppedAt],
    "Noch kein Risikovergleich",
  ]
    .filter(Boolean)
    .join(" · ");
}

function showSafekeeping(w: W, lines: string[]) {
  const { safekeeping, windowChecks } = w.observation;
  if (!safekeeping.length) return;
  const checks = windowChecks.filter((c) => c.purpose === "safekeeping");
  const stages = checks.map((c) => {
    if (c.pair === null) return "stopped";
    const pair = w.observation.windowPairs[c.pair]!;
    return pair.wait.knowledge === "known" && pair.install.knowledge === "known"
      ? "complete"
      : "open";
  });
  lines.push(
    "",
    "**Vorsorgliche Sicherung** · Wege " +
      checks.length +
      " · Vor dem Vergleich abgebrochen " +
      stages.filter((s) => s === "stopped").length +
      " · Vergleich offen " +
      stages.filter((s) => s === "open").length +
      " · Vergleich vollständig " +
      stages.filter((s) => s === "complete").length +
      " · Zugelassen " +
      safekeeping.filter((s) => s.outcome === "offered").length,
    "",
    "| Vorschlag und Einbau | Risikourteil | Schutz am Ziel in Credits | Ergebnis |",
    "| --- | --- | --- | --- |",
  );
  for (const [i, row] of safekeeping.entries()) {
    const check = checks[i]!;
    const p = row.protection;
    const protection = p
      ? [
          "Rez " + p.rez,
          "Nach Rez " + p.remaining,
          "Reserve für Zentralen " + p.reserve,
          !p.preservesCredits && "Geldreserve unterschritten",
          !p.preservesClicks && "Klickreserve unterschritten",
          p.pointsAfterDefense < 0 && "Agendapunkte fehlen",
        ]
          .filter(Boolean)
          .join(" · ")
      : row.outcome === "risk"
        ? "Schutzprüfung nicht begonnen"
        : "Schutz offen" +
          (row.protectionUnknown ? " · " + label(row.protectionUnknown) : "");
    const verdict = {
      offered: "Als Sicherung zugelassen",
      risk: {
        stopped: "Vor dem Risikovergleich zurückgestellt",
        open: "Bei offenem Risikovergleich zurückgestellt",
        complete: "Nach Risikoprüfung zurückgestellt",
      }[stages[i]!],
      protection: "Nach Schutzprüfung zurückgestellt",
    }[row.outcome];
    lines.push(
      "| " +
        [
          proposalNames(check.origins) + " · " + action(w, row.action),
          [check.pair === null && stoppedWindow(check), label(row.reason)]
            .filter(Boolean)
            .join(" · "),
          protection,
          verdict,
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
}

function showAgendaWindows(w: W, lines: string[]) {
  const pairs = w.observation.windowPairs;
  const summary = w.agendaExposure;
  if (!summary) return;
  const reasons = new Map<string, number>();
  const describe = (r: (typeof pairs)[number]["wait"]) => {
    if (r.knowledge === "known")
      return [
        "Max. " + r.maximum,
        "Exposition " + Number(r.exposure.toFixed(3)).toLocaleString("de-DE"),
        "Rez " + r.rez,
        r.terminal ? "Runner-Sieg möglich" : "unter Siegschwelle",
        cell(describeAgendaAccess(r.access)),
      ]
        .filter(Boolean)
        .join(" · ");
    const note = r.obstacle?.kind === "protection" ? r.obstacle : null;
    const detail = [
      label(r.reason),
      ...(r.reason === "wait_window:pending_resolution" &&
      w.observation.hand?.requiredDiscards &&
      w.observation.legal.some((a) => a.type === "end_turn")
        ? [
            "Bei sofortigem Zugende muss die Corp " +
              w.observation.hand.requiredDiscards +
              (w.observation.hand.requiredDiscards === 1
                ? " Karte abwerfen. Die Wahl ist offen."
                : " Karten abwerfen. Die Wahl ist offen."),
          ]
        : []),
      ...(r.obstacle?.kind === "joint_budget"
        ? [explainBudget(r.obstacle)]
        : []),
      ...(note?.evidence.includes(
        "protectionUnknownReason:unsupported_access_relevant_ice_effect",
      )
        ? ["Die Schutzprüfung kann einen ICE-Effekt nicht berechnen."]
        : []),
      ...(note?.inRunInstallers.map((card) =>
        [
          card.title,
          card.source,
          "Der Runner kann im Run ein Programm aus dem Stapel installieren. Die Wirkung auf den Zugriff ist offen.",
        ]
          .filter(Boolean)
          .join(" · "),
      ) ?? []),
      ...(note?.effects.map((e) =>
        [e.active ? "Aktiv" : "Inaktiv", e.title, e.source, label(e.kind)]
          .filter(Boolean)
          .join(" · "),
      ) ?? []),
    ].join(" · ");
    if (!reasons.has(detail)) reasons.set(detail, reasons.size + 1);
    return "Offen (" + reasons.get(detail) + ")";
  };
  lines.push(
    "",
    "**Agenda in HQ lassen oder einbauen**",
    "",
    [
      "Geprüfte Einbaubefehle " + summary.actions,
      "Identifizierte Punkte " + (summary.identifiedPoints ?? "offen"),
      ...summary.agendas.map((a) =>
        cell(
          (a.title ?? "Agenda") +
            " #" +
            a.source +
            " (" +
            (a.points ?? "offen") +
            ")",
        ),
      ),
      ...(summary.rd ? ["F&E separat"] : []),
      ...(summary.open ? ["Angaben unvollständig"] : []),
    ].join(" · "),
    "",
    "| Vorschlag und legaler Einbau | Wertungsreserve | Warten | Nach Einbau |",
    "| --- | ---: | --- | --- |",
    ...w.observation.windowChecks.flatMap((check) => {
      if (check.pair === null) return [];
      const p = pairs[check.pair]!;
      const command = [
        proposalNames(check.origins),
        windowPurpose[check.purpose],
        action(w, p.action),
        check.site !== check.projectedSite &&
          "Ziel in der Vorschau " + check.projectedSite,
      ]
        .filter(Boolean)
        .join(" · ");
      return [
        "| " +
          [
            cell(command),
            p.reserve,
            describe(p.wait),
            describe(p.install),
          ].join(" | ") +
          " |",
      ];
    }),
  );
  if (reasons.size) {
    lines.push(
      "",
      ...[...reasons].map(([reason, i]) => i + ". " + cell(reason)),
    );
  }
}

function explainBudget(
  b: Extract<
    import("../../packages/ai/src/corp/defense/corp-agenda-window-risk").AgendaRiskObstacle,
    { kind: "joint_budget" }
  >,
) {
  const items = b.items.map(
    (x) => label(x.server) + " " + x.source + " (" + x.credits + ")",
  );
  return (
    "Rez " +
    b.rez +
    " für " +
    items.join(", ") +
    " und Reserve " +
    b.reserve +
    " bei " +
    b.available +
    (b.available === 1 ? " Credit. " : " Credits. ") +
    (b.shortfall === 1
      ? "Es fehlt 1 Credit"
      : "Es fehlen " + b.shortfall + " Credits") +
    " für diese Auswahl"
  );
}

function showSearchEndings(d: D, lines: string[]) {
  const rows: string[] = [];
  for (const o of d.options) {
    const group = o.continuations;
    if (!group) continue;
    for (const [i, row] of group.rows.entries()) {
      const path = row.path.map((type, step) => {
        const target = row.followUps[step - 1];
        if (!target || target.source === "basic_action") return label(type);
        return [
          label(type),
          target.source,
          target.server && label(target.server),
        ]
          .filter(Boolean)
          .join(" ");
      });
      rows.push(
        "| " +
          [
            "#" + o.index + " · " + i,
            cell(path.join(" → ")),
            row.rez,
            row.free,
            ...group.trials.map((t) => {
              const value = signed(t.values[i]!);
              return t.leaders[0] === i ? "**" + value + "**" : value;
            }),
          ].join(" | ") +
          " |",
      );
    }
  }
  if (!rows.length) return;
  lines.push(
    "",
    "**Welche Folge die Suche vor dem Vergleich vorzieht**",
    "",
    "Die Nummer mit # bezeichnet das erste Angebot. Die Suche vergleicht seine gemessenen Zugenden in der gezeigten Reihenfolge. Fett steht der jeweils erste Höchstwert innerhalb dieses Angebots. Die erste Wertspalte gilt heute. Die übrigen variieren den Abzug für fehlende Credits.",
    "",
    "| Angebot · Folge | Zugweg | Rez | Frei | Abzug 3 | Abzug 2 | Abzug 1 | Abzug 0 |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...rows,
    "",
    "Diese Positionswerte gelten vor dem zentralen Beitrag für Fähigkeiten. Ein anderes Angebot kann noch offen sein. Ob eine Folgehandlung tatsächlich verfügbar bleibt, prüft die Corp beim nächsten Schritt.",
  );
}

function showLinear(d: D, lines: string[], active: boolean) {
  if (!d.linear) return;
  const { known, separate } = d.linear;
  const basic = known ?? d.linear.basic;
  if (!basic.rows) {
    const reasons = {
      single: "Kein zweiter Weg",
      outside_scope: "Mindestens ein Weg benötigt andere Merkmale",
      missing_outlook: "Keine vollständige Stellungsrechnung",
      limited: "Suchbudget erreicht",
      terminal: "Partieende gesondert beurteilen",
      incomplete: "Mindestens ein Ende ist offen",
      missing_horizon: "Zeitfenster oder Pflichtzug fehlt",
      unknown_protection: "Schutz der erreichbaren Agenda ist ungeklärt",
    };
    lines.push(
      "",
      "Linearer Entwurf bleibt offen · " + reasons[basic.reason] + ".",
    );
    return;
  }
  const format = linearNumber;
  const group = (ids: number[]) => ids.map((i) => "#" + i).join(", ");
  const timing = {
    win_next: "Sieg im nächsten Zug möglich",
    win_second: "Sieg im übernächsten Zug möglich",
    next: "Nächster Zug",
    second: "Übernächster Zug",
    none: "Kein Fenster",
  };
  lines.push(
    "",
    known
      ? "**Linearer Entwurf · nur die messbaren Zugenden**"
      : d.paths
        ? "**Linearer Entwurf · je Einstieg beste gemessene Folge**"
        : "**Linearer Entwurf · feste Zugenden**",
    "",
    (basic.origin
      ? "Die Beiträge sind Veränderungen gegenüber der gemeinsamen Ausgangslage."
      : "Die Ausgangslage ist unvollständig. Die Spalten zeigen nur die Werte am Zugende.") +
      " Die erste Rechnung berücksichtigt den gemeinsamen Rez-Preis ohne weiteres Sparziel." +
      (active && d.paths
        ? " Dieselbe Rechnung bestimmt hier die Fortsetzung jedes Einstiegs und die Werte für den zentralen Vergleich."
        : active
          ? " In dieser Entscheidung liefert sie die Werte für den zentralen Vergleich. Die Suche hat ihre Fortsetzungen zuvor wie in B gewählt."
          : " Die Nachrechnung ändert die ausgeführte Folge nicht."),
    "",
    "| Weg | Früheste Wertung oder Siegfenster | Gewertet | Zeit | Mögliche Punkte | Exposition | Siegzugriff | Geld | Klicks | Überhang | Summe |",
    "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ...basic.rows.map(
      ({ index, kind, components: c, total }) =>
        "| #" +
        index +
        " | " +
        timing[kind] +
        " | " +
        [
          c.scored,
          c.timing,
          c.potential,
          c.exposure,
          c.threat,
          c.liquidity,
          c.clicks,
          c.overload,
          total,
        ]
          .map(format)
          .join(" | ") +
        " |",
    ),
    "",
    (known ? "Vorn unter den messbaren Wegen · " : "Vorn im Entwurf · ") +
      group(basic.leaders) +
      ". Ausgeführt wurde #" +
      d.selected +
      (known
        ? ". Die offenen Wege bleiben ohne Preis und Rang. Der gesamte Vergleich bleibt offen."
        : "."),
  );
  if (separate?.rows)
    lines.push(
      "",
      "Falls das strategische Ziel von " +
        separate.extra +
        (separate.extra === 1 ? " Credit" : " Credits") +
        " vollständig zusätzlich zum Rez-Preis gilt, ändert sich nur der Geldbeitrag. Gesamtergebnisse · " +
        separate.rows
          .map((r) => "#" + r.index + " mit " + format(r.total))
          .join(", ") +
        ". Vorn · " +
        group(separate.leaders) +
        ".",
    );
}

function showLinearSearch(w: W, d: D, lines: string[]) {
  const search = d.linear?.search;
  if (
    !search ||
    !search.groups.some((g) => g.entries.length > 1 || g.open.length)
  )
    return;
  const path = (index: number) => {
    const p = w.observation.previews[index]!;
    return p.path
      .map((cmd, i) => {
        const t = p.followUps[i - 1];
        return [
          label(cmd),
          t && t.source !== "basic_action" && t.source,
          t?.server && label(t.server),
        ]
          .filter(Boolean)
          .join(" ");
      })
      .join(" → ");
  };
  lines.push(
    "",
    d.paths
      ? "**Vergleich der besuchten Zugenden**"
      : "**Wenn auch die Suche die lineare Rechnung verwendet**",
    "",
    "Diese Nachrechnung vergleicht nur bereits besuchte, messbare Zugenden ohne zusätzliches Sparziel. Die Nummer der Vorschau verweist auf den Eintrag im selben Fenster. Offene Enden erhalten keinen Wert. Bei Gleichstand steht die zuerst besuchte Folge in der rechten Spalte.",
    "",
    "| Weg | Messbar | Offen | B behält | Linear vorn | Mehrwert | Erste führende Folge |",
    "| --- | ---: | ---: | ---: | --- | ---: | --- |",
    ...search.groups.map(
      (g) =>
        "| #" +
        g.option +
        " | " +
        g.entries.length +
        " | " +
        g.open.length +
        " | " +
        g.retained +
        " | " +
        g.leaders.join(", ") +
        " | " +
        linearNumber(g.gain) +
        " | " +
        cell(path(g.first)) +
        " |",
    ),
    "",
    "Spitze bei Neubewertung beider Stufen · " +
      search.leaders.map((i) => "#" + i).join(", ") +
      (d.paths
        ? ". Die tatsächliche Fortsetzung wird beim nächsten Klick geprüft."
        : ". Die Nachrechnung bindet keine Folgeaktion."),
  );
}

function showReserve(d: D, lines: string[]) {
  const r = d.reserve;
  if (!r || new Set(r.rows.map((o) => o.gap)).size === 1) return;
  const column = (values: number[]) => values.map(signed).join(" | ");
  const options = r.rows.map((_, i) => {
    const p = d.paths?.[i];
    return p ? "#" + p.option + " Weg " + i : "#" + i;
  });
  lines.push(
    "",
    "**Einfluss der strategischen Reserve**",
    "",
    "Ziel " +
      r.required +
      " Credits für `" +
      r.strategy +
      "`. Zuvor waren " +
      r.before +
      " frei. Zum Ziel fehlten " +
      r.gapBefore +
      " Credits. Die Rez-Kosten sind in den freien Mitteln bereits berücksichtigt.",
    "",
    "| Beitrag | " + options.join(" | ") + " |",
    "| --- |" + options.map(() => " ---: |").join(""),
    "| Gemeinsame Rez-Kosten | " + r.rows.map((x) => x.rez).join(" | ") + " |",
    "| Frei am Zugende | " + r.rows.map((x) => x.free).join(" | ") + " |",
    "| Lücke am Zugende | " + r.rows.map((x) => x.gap).join(" | ") + " |",
    "| Veränderung des Lückenabzugs | " +
      column(r.rows.map((x) => x.penalty)) +
      " |",
    "| Sonstige Finanzierung | " +
      column(r.rows.map((x) => x.otherFunding)) +
      " |",
    ...r.trials.map(
      (t) => "| Gesamt bei Abzug " + t.rate + " | " + column(t.values) + " |",
    ),
    "",
    "Nachrechnung des linearen Werts bei unveränderten Folgen. Nur der Abzug je fehlendem Credit variiert. Der erste Gesamtwert gilt mit dem bisherigen Faktor. Weder die Vorschau noch der gespielte Zug wird neu gewählt.",
  );
}

function showHand(w: W, hand: HandReview, lines: string[]) {
  const excess = Math.max(0, hand.size - hand.limit);
  const reduced = hand.rows.filter((r) => r.effect && r.effect.delta < 0);
  const relieved = hand.rows.filter(
    (r) => r.effect && r.effect.overflow < excess,
  );
  const sources = new Set(reduced.flatMap((r) => (r.source ? [r.source] : [])));
  lines.push(
    "",
    "**Welche Handkarte könnte die Corp jetzt verwenden?**",
    "",
    "HQ vor der Aktion " +
      hand.size +
      "/" +
      hand.limit +
      ". " +
      reduced.length +
      " Befehle verkleinern die Hand. Sie verwenden " +
      sources.size +
      " verschiedene Handkarten. " +
      (excess
        ? relieved.length + " Befehle verringern den Überhang."
        : "Das Handlimit ist vor der Wahl eingehalten."),
    "",
    "Der Handbestand meldet vor der Wahl " +
      hand.releases +
      " Befehle mit sicherer Abnahme der Kartenzahl. Diese Zahl umfasst nur die dort erfassten Handänderungen. Ein Strich steht für einen fehlenden Wert.",
    "",
    "Jede Zeile beginnt im selben Zustand. Die Engine prüft nachträglich einen Schritt. An einer Auswahl endet die Prüfung. Gezogene Karten und die weitere Partie bleiben außerhalb der Bewertung.",
    "",
    "| Befehl | Änderung HQ laut Handbestand | Änderung HQ laut Engine | Überhang danach | Änderung Credits | Nächstes Fenster | Weg bis zum Vergleich |",
    "| --- | ---: | ---: | ---: | ---: | --- | --- |",
  );
  for (const row of hand.rows) {
    const e = row.effect;
    const reasons = [
      ...row.excluded.map((r) => label(r.owner) + " · " + label(r.reason)),
      ...row.heads.map((r) => label(r.module) + " · " + label(r.result)),
      ...row.options.map((i) => "#" + i),
    ];
    lines.push(
      "| " +
        [
          (row.actual ? "Gewählt · " : "") + action(w, row.action),
          row.projectedDelta === null ? "–" : signed(row.projectedDelta),
          e ? signed(e.delta) : "–",
          e ? String(e.overflow) : "–",
          e ? signed(e.credits) : "–",
          e ? label(e.timing) : "Auswahl erforderlich",
          [...new Set(reasons)].join(" / ") || "Kein belegter Einstieg",
        ]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
}

type AgendaScope = NonNullable<W["observation"]["waitWindow"]>;
function agendaSite(a: AgendaScope["sites"][number]) {
  const timing = a.timing;
  const face =
    a.publicFace === null
      ? "Sicht offen"
      : a.publicFace
        ? "offen sichtbar"
        : "verdeckt";
  const origin = !a.prior
    ? "Einbau"
    : a.prior.server !== a.server
      ? a.prior.server
      : String(a.prior.markers);
  return [
    (a.title ?? a.source) + " in " + a.server,
    face,
    origin + " → " + a.markers + (a.firstMarker ? " (erster Marker)" : ""),
    typeof timing === "string"
      ? label(timing)
      : (a.prior && typeof a.prior.timing === "string"
          ? "Frist neu erreichbar"
          : "nächster Zug zeitlich möglich") +
        ", noch " +
        timing.remaining +
        " Marker, mindestens " +
        timing.minimum +
        (timing.minimum === 1 ? " Credit" : " Credits") +
        (timing.terminal ? ", Wertung gewinnt" : ""),
    a.access
      ? "Zugriff " + a.access.numerator + "/" + a.access.denominator
      : "Zugriff ungeklärt",
  ].join(" · ");
}

function showAgendaSites(w: W, lines: string[]) {
  const entries: string[] = [];
  function add(name: string, scope?: AgendaScope) {
    if (!scope) return;
    for (const a of scope.sites)
      entries.push(
        "- " +
          cell(
            name +
              " · " +
              agendaSite(a) +
              (scope.unresolved ? " · " + label(scope.unresolved) : ""),
          ),
      );
  }
  add("Sofort beenden", w.observation.waitWindow);
  for (const [i, p] of w.observation.previews.entries()) {
    if (!p.position?.agendaWindow?.sites.length) continue;
    add(
      "#" +
        p.option +
        ", Vorschau #" +
        i +
        " · " +
        p.path.map(label).join(" → ") +
        " · " +
        label(p.stop),
      p.position.agendaWindow,
    );
  }
  if (entries.length)
    lines.push(
      "",
      "**Agenden beim Übergang zum Runner**",
      "",
      "Jeder Zweig wird an dieser Stelle beendet. Marker beziehen sich auf die Ausgangslage des Vergleichs. Der Zugriff gilt für das jeweilige Fort unter den sichtbaren Annahmen der Vorschau ohne zusätzliche Wertungsreserve. Er sagt weder das Angriffsziel noch einen Diebstahl voraus.",
      "",
      ...entries,
    );
}

function showDevelopment(w: W, review: DevelopmentReview, lines: string[]) {
  type Exit = DevelopmentReview["wait"];
  function subsets(e: Exit) {
    const audit = e.risk && e.alternatives;
    if (!audit) return "";
    if (audit.kind === "limit")
      return (
        " · " +
        audit.sources.length +
        " inaktive ICE, Grenze " +
        audit.sourceLimit +
        ". Keine Teilmengen geprüft"
      );
    const parts = [
      audit.quoted + "/" + audit.rows.length + " Teilmengen bezahlbar",
      audit.unfunded + " zu teuer",
      audit.open + " ungeklärt",
    ];
    if (audit.minimumAccessMask !== null) {
      const local = audit.rows[audit.minimumAccessMask];
      if (local?.kind !== "quoted")
        throw Error("corp_report:missing_local_minimum");
      parts.push(
        "kleinster Zugriff auf " +
          label(audit.target) +
          " " +
          local.access.numerator +
          "/" +
          local.access.denominator +
          " bei Rez " +
          local.rez,
        "Zugriff dort ausgeschlossen bei " + audit.blocksTarget,
        "Runner-Sieg über Zugriff ausgeschlossen bei " + audit.blocksTerminal,
        "beides bei " + audit.blocksBoth,
      );
    }
    return " · " + parts.join(" · ");
  }
  function risk(e: Exit) {
    if (!e.risk) return label(e.reason);
    const { risk: r, note } = e.withReserve ?? e.risk;
    if (r.knowledge === "unknown")
      return note?.kind === "joint_budget"
        ? explainBudget(note) + subsets(e)
        : label(r.reason);
    return (
      "Max. " +
      r.maximumAccessiblePoints +
      " · Exposition " +
      Number(r.conditionalPointExposure.toFixed(3)).toLocaleString("de-DE") +
      " · Rez " +
      r.jointRezCredits +
      (r.terminalAccessPossible ? " · Sieg möglich" : "")
    );
  }
  lines.push(
    "",
    "**Entwicklung bis zum nächsten Runner-Zug**",
    "",
    "Sofort beenden · " + risk(review.wait) + ".",
    ...(review.wait.risk?.agendaWindow.sites.map(
      (a) => "- " + cell(agendaSite(a)),
    ) ?? []),
    "",
    "Jede Zeile prüft, was ein sofortiger Zugabschluss nach diesem Schritt bedeuten würde. Rest zählt die nötigen Entwicklungen im nächsten Corp-Zug. Die Reserve ist das dafür berechnete Mindestguthaben. Fehlt der Zeitnachweis, enthält die Zugriffsrechnung keine Wertungsreserve. Zusätzliche Kosten nach einer Wertung sind hier ausgeklammert. Die Prüfung nach der Partie ändert keine Auswahl.",
  );
  if (!review.rows.length) {
    lines.push("", "Keine Entwicklungsfolge in dieser Stellung.");
    return;
  }
  if (
    review.rows.some((row) =>
      row.steps.some(({ exit }) => exit.risk && exit.alternatives),
    )
  )
    lines.push(
      "",
      "Bei einer zu teuren gemeinsamen Verteidigung prüft der Bericht bis zu sieben inaktive ICE in allen Teilmengen. Jede Menge erlaubt neue Aktivierungen. Welche davon in die Rechnung eingehen, entscheidet die Verteidigungsprüfung je Fort neu. Verschiedene Mengen können dasselbe Ergebnis liefern. Alle Aussagen zum Zugriff gelten für die betrachteten Angriffe und sichtbaren Mittel. Ein offener Ausgang der ursprünglichen Rechnung bleibt offen.",
    );
  for (const row of review.rows) {
    const q = row.quote;
    const reasons = [
      ...new Set([
        ...row.excluded,
        ...row.disposition.flatMap((p) => (p.reason ? [p.reason] : [])),
      ]),
    ];
    lines.push(
      "",
      "**" +
        cell(action(w, row.action)) +
        "**" +
        (row.actual ? " · ausgeführt" : "") +
        (row.offered.length
          ? " · Weg " + row.offered.map((i) => "#" + i).join(", ")
          : " · kein eigener Weg im Vergleich") +
        (reasons.length ? " · " + cell(reasons.map(label).join(" / ")) : ""),
    );
    if (!q.complete) {
      lines.push("", "Keine bestätigte Folge · " + label(q.reason) + ".");
      continue;
    }
    const outcome = q.outcome;
    lines.push(
      "",
      outcome.kind === "scored"
        ? "Wertung noch vor dem Runner-Zug."
        : outcome.kind === "conditional_next_corp_turn"
          ? "Nach der gesamten Folge wäre die Wertung im nächsten Corp-Zug zeitlich möglich. Nötig wären noch " +
            outcome.advancementRemaining +
            (outcome.advancementRemaining === 1
              ? " Entwicklung und "
              : " Entwicklungen und ") +
            outcome.creditClicks +
            (outcome.creditClicks === 1
              ? " Geldklick bei "
              : " Geldklicks bei ") +
            outcome.flexibleClicks +
            (outcome.flexibleClicks === 1
              ? " verfügbarem Klick."
              : " verfügbaren Klicks.")
          : "Erneut prüfen · " + label(outcome.reason) + ".",
      "",
      "| Schritt | Marker | Klicks übrig | Credits | Rest | Reserve | Zugriff nach Zugende | Im eigenen Fort |",
      "| --- | ---: | ---: | ---: | ---: | ---: | --- | --- |",
    );
    for (const [i, s] of row.steps.entries()) {
      const e = s.exit,
        c = e.risk ? e.continuation : null;
      const site =
        e.risk &&
        (e.withReserve ?? e.risk).agendaWindow.sites.find(
          (a) => a.source === row.source,
        );
      lines.push(
        "| " +
          [
            String(i + 1) + ". " + label(s.type),
            s.markers ?? "–",
            s.clicks,
            s.credits,
            c?.complete
              ? c.remainingAdvancementCounters
              : c
                ? label(c.reason)
                : "–",
            e.risk ? (e.reserve ?? "–") : "–",
            risk(e),
            site ? agendaSite(site) : "–",
          ]
            .map((x) => cell(String(x)))
            .join(" | ") +
          " |",
      );
    }
  }
}

function scoreCost(q: W["score"][number]) {
  const same = q.sameTurn;
  const cost = same
    ? "Abschlussweg mit " +
      same.clicks +
      (same.clicks === 1 ? " Klick" : " Klicks") +
      " und " +
      same.credits +
      (same.credits === 1 ? " Credit" : " Credits")
    : q.advanceClicks !== null && q.scoreCredits !== null
      ? (q.closeout ? "Abschluss im laufenden Zug · " : "") +
        q.advanceClicks +
        (q.advanceClicks === 1 ? " Entwicklungsklick" : " Entwicklungsklicks") +
        " und " +
        q.scoreCredits +
        (q.scoreCredits === 1 ? " Credit" : " Credits") +
        " verbleibend"
      : q.closeout
        ? "Abschluss im laufenden Zug"
        : "Einbau";
  return [
    cost,
    q.fundingGap !== null &&
      q.fundingGap > 0 &&
      "Finanzierungslücke " +
        q.fundingGap +
        (q.fundingGap === 1 ? " Credit" : " Credits"),
  ]
    .filter(Boolean)
    .join(" · ");
}

function proposalNames(origins: readonly number[]) {
  return origins.map((i) => "Vorschlag " + i).join(" + ");
}

function installOrigin(w: W, origin: number | undefined) {
  return origin !== undefined && w.score[origin]!.phase === "install_agenda";
}

function showScoreRoutes(w: W, lines: string[]) {
  if (w.agendaGaps.length) {
    lines.push("", "**Agenden ohne direkten Wertungsvorschlag**", "");
    for (const gap of w.agendaGaps) {
      const offer = gap.action
        ? action(w, gap.action)
        : (gap.card ?? "Agenda") + " #" + gap.source;
      const reason =
        gap.reason === "no_click"
          ? "Gewöhnlicher Einbau jetzt unmöglich. Kein Klick übrig und kein legaler Einbaubefehl für diese Karte."
          : gap.reason === "no_offer"
            ? "Kein Einbaubefehl angeboten. Ursache offen."
            : "Legal. Kein direkter Vorschlag der Wertungsplanung erfasst.";
      lines.push("- " + cell(offer) + " · " + reason);
    }
  }
  const installs = w.proposals.filter((p) => installOrigin(w, p.scoreOrigin));
  if (!installs.length) return;
  lines.push(
    "",
    "**Wege zur Wertung**",
    "",
    "| Vorschlag und Einbau | Erste Prüfung | Weiterer Verlauf |",
    "| --- | --- | --- |",
  );
  for (const p of installs) {
    const i = p.scoreOrigin!;
    const q = w.score[i]!;
    const { via, cut, reconciled } = q.selection;
    const { heads, prior, first, check } = firstScoreReview(w, p);
    const initial = [
      scoreCost(q),
      first.feasible ? "zunächst machbar" : "zunächst nicht zugelassen",
      first.disposition && label(first.disposition),
      !check
        ? "Kein direkter Risikovergleich begonnen"
        : check.pair === null
          ? windowPurpose[check.purpose] + " · " + stoppedWindow(check)
          : null,
      ...w.observation.ownerDecisions
        .filter(
          (e) =>
            e.scoreOrigin === i &&
            e.action === p.binding.actionId &&
            e.reason !== first.disposition,
        )
        .map((e) => label(e.reason)),
    ];
    const next: string[] = [];
    if (reconciled === null)
      next.push(
        cut === "same_project"
          ? "Anderer Ort oder andere Agenda im selben Projekt"
          : label(p.reason),
      );
    else if (!via.includes(i))
      next.push("Projekt weiter über " + proposalNames(via));
    else {
      const current = w.scoreRoutes[reconciled]!;
      if (via.length > 1)
        next.push("Gemeinsam mit " + proposalNames(via.filter((v) => v !== i)));
      if (current.disposition && first.disposition !== current.disposition)
        next.push(label(current.disposition));
      if (p.outcome !== "retained")
        next.push(
          p.reason === "step_replaced" ? label(p.reason) : label(p.outcome),
        );
      for (const h of heads) {
        if (h.option === null) continue;
        const kind = h.score!.additional
          ? "Zusatzangebot"
          : h.score!.support
            ? "Vorbereitung durch " + label(h.executor)
            : "Einbau";
        next.push(
          kind +
            " als Weg #" +
            h.option +
            (h.score!.additional && !w.decision?.evaluated
              ? " ohne abschließende Bewertung"
              : ""),
        );
      }
      if (!next.length)
        next.push(current.feasible ? "Nach Abgleich machbar" : "Offen");
    }
    const command = "Vorschlag " + i + " · " + action(w, p.binding.actionId);
    lines.push(
      "| " +
        [command, initial.filter(Boolean).join(" · "), next.join(" · ")]
          .map(cell)
          .join(" | ") +
        " |",
    );
  }
}

function scoreReceipt(w: W) {
  const head = w.candidates.find((h) => h.score?.executed);
  if (!head?.score) return "";
  const { origins, support, additional } = head.score;
  const purpose = support
    ? "Vorbereitung durch " + label(head.executor)
    : additional
      ? "Zusatzangebot"
      : "Wertungsweg";
  const route =
    head.score.route === null ? null : w.scoreRoutes[head.score.route]!;
  const target = [
    route?.agenda && "Agenda #" + route.agenda,
    route?.fort && "Ziel " + label(route.fort),
    "Plan `" + head.root + "`",
  ].filter(Boolean);
  return (
    " · " +
    purpose +
    (origins.length
      ? " für " + proposalNames(origins)
      : " ohne ursprünglichen Vorschlag") +
    " · " +
    cell(target.join(" · "))
  );
}

function showProtectionDraws(w: W, lines: string[]) {
  if (!w.protectionDraws.length) return;
  lines.push(
    "",
    "**Karte für den Schutz einer Agenda suchen**",
    "",
    "Der Zähler umfasst mögliche ICE, die in aktivem Zustand den modellierten Zugriff am Ziel senken. Einbau, Bezahlbarkeit und ausreichender Schutz bleiben offen. Die Deckreihenfolge ist unbekannt.",
    "",
    "| Aktion und Ziel | HQ nach Ziehen | Freie Klicks danach | Für Wertung gebunden | Geeignete ICE in F&E laut Suche | Abgleich mit sichtbaren Zonen | Weg zur Auswahl |",
    "|---|---:|---|---|---|---|---|",
    ...w.protectionDraws.map((d) => {
      const state =
        d.option !== null
          ? "#" + d.option + (d.selected ? " gewählt" : " vorgelegt")
          : !d.present
            ? "Vor dem Angebot entfallen"
            : d.sameCommand
              ? "Gleicher Befehl für anderen Auftrag"
              : "Im Plan, außerhalb der Auswahl";
      const stock =
        d.inventory === "confirmed"
          ? "bestätigt"
          : d.inventory === "disagrees"
            ? "abweichend (" + d.reconciled + ")"
            : "offen";
      return (
        "| " +
        cell(action(w, d.action)) +
        " · " +
        cell(d.fort) +
        " | " +
        d.handAfter +
        " / " +
        d.capacity +
        (d.cleanup ? " · Abbau nötig" : "") +
        " | " +
        d.clicksAvailable +
        (d.sameTurn ? " · Einbau zeitlich möglich" : " · erst später") +
        " | " +
        d.hardClicks +
        " Klicks, " +
        d.creditReserve +
        " Credits | " +
        d.suitable +
        " von " +
        d.remaining +
        " | " +
        stock +
        " | " +
        state +
        " |"
      );
    }),
  );
  for (const d of w.protectionDraws) {
    const p = d.oneClick;
    if (!p) continue;
    const r = p.scoreReserve;
    lines.push(
      "",
      "**Geld oder eine Karte im ersten Klick**",
      "",
      "Bei " +
        p.cash +
        " Credits hat der zusätzliche Credit aus #" +
        p.creditIndex +
        " für die Reserve des Wertungsplans (" +
        r.target +
        ") einen Geldwert von " +
        signed(r.gain) +
        " auf der linearen Skala. " +
        (p.waitingRez
          ? "Für die getrennte Rez-Rechnung beim Warten (" +
            p.waitingRez.target +
            ") beträgt er " +
            signed(p.waitingRez.gain) +
            ". "
          : "Eine getrennte Rez-Rechnung beim Warten ist hier nicht belegt. ") +
        "Die Ziele können sich überschneiden. Ihre Beiträge werden einzeln betrachtet.",
      "",
      (r.firstPositiveExtraCost
        ? "Das Sparen erhält beim Wertungsplan erst ab zusätzlichen Kosten von " +
          r.firstPositiveExtraCost +
          " einen positiven Wert. "
        : "") +
        (r.exactClosureExtraCost === null
          ? "Ein Credit allein schließt die Lücke noch nicht."
          : r.exactClosureExtraCost === 0
            ? "Ein Credit deckt genau die fehlende Reserve."
            : "Bei zusätzlichen Kosten von " +
              r.exactClosureExtraCost +
              " würde der Credit die Lücke genau schließen.") +
        " Der Preis einer künftigen Karte bleibt unbekannt. Die Rechnung gibt keine Rangfolge für Geld und Ziehen vor.",
    );
  }
}
type Audit = ReturnType<
  typeof import("./corp-decision-control.mts").decisionControl
>;

function showPlanner(w: W, lines: string[]) {
  const ice = w.iceDestination;
  if (ice) {
    const p = ice.result;
    lines.push("**ICE-Zielwahl bei zwei Klicks**", "");
    if (p.status === "open")
      lines.push("Vergleich offen · " + label(p.reason) + ".");
    else
      lines.push(
        "Zentrale " +
          label(p.target) +
          " mit Folge " +
          label(p.centralFollowUp) +
          " · " +
          linearNumber(p.central.total) +
          ". Neues Fort mit Agenda · " +
          linearNumber(p.fort.total) +
          ". Differenz zugunsten des Forts · " +
          linearNumber(p.margin) +
          (p.status === "tie"
            ? ". Bei Gleichstand bleibt die Zentrale vorn."
            : "."),
      );
    lines.push(
      "Geplantes Ziel · " +
        (ice.target ? label(ice.target) : "offen") +
        ". Tatsächlicher Einbau dieses ICE · " +
        (ice.appliedTarget ? label(ice.appliedTarget) : "keiner") +
        ". " +
        label(ice.execution) +
        ".",
    );
    if (ice.next)
      lines.push(
        "Aktion " +
          ice.next.index +
          " · " +
          label(ice.next.command.type) +
          (ice.next.command.site ? " · " + label(ice.next.command.site) : "") +
          " (" +
          ice.next.selection +
          ").",
      );
    lines.push("");
  }
  const stages = {
    need: "Bedarf",
    history: "Verlauf",
    capacity: "Kapazität",
    budget: "Finanzierung",
    route: "Suchweg",
    admission: "Zulassung",
  };
  const categories = {
    impossible: "unmöglich",
    obligation: "Pflicht verletzt",
    unknown: "unbekannt",
    not_recommended: "nicht empfohlen",
    not_chosen: "nicht gewählt",
  };
  const rows = w.observation.ownerDecisions.flatMap((e) => {
    const a = e.assessment;
    if (!a) return [];
    return [
      "- " +
        cell(
          [
            label(e.module),
            stages[a.stage],
            a.category
              ? categories[a.category]
              : a.stage === "route"
                ? "angeboten"
                : null,
            label(e.reason),
            a.knowledge === "unknown"
              ? "Wissensstand unvollständig"
              : "Grund bekannt",
            e.action && action(w, e.action),
            e.site && label(e.site),
            a.financedSearch === true ? "finanzierte Suche" : null,
            a.boundary === "unknown_draw" ? "gezogene Karte unbekannt" : null,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
    ];
  });
  if (rows.length) lines.push("", "**Agendasuche**", "", ...rows, "");
}
function showCosts(step: Audit["windows"][number], lines: string[]) {
  const { cost } = step.executed;
  const amount = (a: typeof cost.journal) =>
    a.clicks +
    (a.clicks === 1 ? " Klick, " : " Klicks, ") +
    a.credits +
    (a.credits === 1 ? " Credit" : " Credits");
  lines.push(
    "",
    "Angebot · " +
      amount(cost.offered) +
      ". Journal · " +
      amount(cost.journal) +
      ". Kasse " +
      cost.before.credits +
      " → " +
      cost.after.credits +
      ". Klicks " +
      cost.before.clicks +
      " → " +
      cost.after.clicks +
      ".",
  );
  const rez = cost.rez;
  if (rez)
    lines.push(
      rez.status === "pending"
        ? "Rez-Zahlung von " + rez.quote + " Credits noch offen."
        : "Rez bezahlt · " +
            rez.credits +
            " Credits" +
            (rez.regular === null
              ? ""
              : " (" +
                rez.regular +
                " regulär, " +
                rez.hosted +
                " gespeichert)") +
            ".",
    );
  lines.push(
    step.next
      ? "Danach · Aktion " +
          step.next.index +
          " · " +
          label(step.next.side) +
          " · " +
          label(step.next.type) +
          "."
      : "Der Bericht endet hier.",
  );
}

type Priority = W["priorities"][number];
const categories = {
  win: "Sieg",
  loss: "Drohende Niederlage",
  deadline: "Auslaufende Frist",
  urgency: "Sonstige Dringlichkeit",
  unproven: "Beleg fehlt",
} satisfies Record<Priority["cause"]["category"], string>;

const triggers = {
  win: "Mit der Wertung in diesem Zug reichen die Punkte zum Sieg",
  prevent_steal: "Diebstahl würde dem Runner den Sieg bringen",
  terminal_protection:
    "Schutz gegen den entscheidenden Diebstahl installieren oder finanzieren",
  last_draw_survival: "Letztes Ziehfenster für den Weg zum Sieg",
  advance_before_draw_rescue:
    "Erst die Agenda entwickeln, dann durch Virenbereinigung die nächste Pflichtziehung sichern",
  closeout: "Wertung in diesem Zug möglich",
  safer_access: "Geringeres Zugriffsrisiko nach dem Einbau",
  matchpoint: "Genug Punkte für einen späteren Sieg erreichbar",
  last_draw_window: "Noch eine Pflichtziehung möglich",
  current_turn_only: "Keine weitere Pflichtziehung möglich",
  forced_discard: "Erzwungenen Agendaabwurf vermeiden",
  exposed_agenda: "Eingebaute Agenda unzureichend geschützt",
  agenda_flood: "Hoher Agendabestand bei knappem F&E-Stapel",
  hq_exposure: "Agendarisiko nach Angriffen auf HQ",
  hq_capacity: "Agenden füllen die Hand",
  virus_draw: "Viren würden die nächste Pflichtziehung unmöglich machen",
  virus_pressure: "Kritische Belastung durch Viren",
  restore_draw: "Fehlende Karten für die Pflichtziehung zurücklegen",
  draw_buffer: "Ziehvorrat über die nächste Pflichtziehung hinaus aufbauen",
  empty_rd: "Leeres F&E vor der nächsten Pflichtziehung auffüllen",
  trigger_ambush: "Falle auslösen oder ihre Aktivierung unterstützen",
  flatline: "Sieg durch Schaden nach der aktuellen Projektion möglich",
  second_central: "Der Schutz der zweiten Zentrale kann nicht länger warten",
  block_steal: "Entscheidenden Diebstahl verhindern",
  terminal_central: "Entscheidender Zugriff auf eine Zentrale droht",
  archive_horizon: "Ziehvorrat über das Archiv sichern",
  install_support: "Schutz sofort vorbereiten",
  scoreline_tax: "Zugriff auf die Zentrale verteuern",
  material: "Erhöhtes Risiko an der Zentrale",
  acute: "Akutes Risiko an der Zentrale",
  urgent_defense: "Dringende Verteidigungsaktion",
  end_turn_payment: "Pflichtzahlung am Zugende",
  resolve_reserve_withdrawal: "Entnahme festlegen",
  resolve_automatic_run_income: "Run-Einkommen abwickeln",
  resolve_normal_advance_reward: "Ertrag der Entwicklung abwickeln",
  resolve_start_rez_choice: "Aktivierung zum Zugbeginn festlegen",
  immediate_on_rez: "Sofortiger Ertrag durch Aktivierung",
  missing_evidence: "Kein eindeutiger Fachgrund für dieses Angebot",
} satisfies Record<Priority["cause"]["reason"], string>;

function prioritySummary(windows: W[]) {
  const offers = windows.flatMap((w) => w.priorities);
  if (!offers.length) return [];
  return [
    "**Vorrang P1 bis P3**",
    "",
    "Angebote nach Hauptgrund, ohne Dubletten. In Klammern steht die Zahl der direkt ausgeführten Angebote.",
    "",
    ...Object.entries(categories).map(([category, name]) => {
      const rows = offers.filter((o) => o.cause.category === category);
      return (
        "- " +
        name +
        " · " +
        rows.length +
        " (" +
        rows.filter((o) => o.executed).length +
        ")"
      );
    }),
    "",
  ];
}

function showPriorities(w: W, lines: string[]) {
  if (!w.priorities.length) return;
  lines.push("**Grund des Vorrangs**", "");
  for (const p of w.priorities) {
    const c = p.cause;
    lines.push(
      "- " +
        [
          p.priority,
          categories[c.category],
          triggers[c.reason],
          "due" in c && c.due + " fällig, " + c.free + " frei",
          "credits" in c &&
            c.credits + " Credits und " + c.clicks + " Klick(s) nötig",
          "install" in c && c.install && "Einbau " + action(w, c.install),
          "currentDeckCount" in c &&
            c.currentDeckCount +
              " in F&E, " +
              c.requiredDrawCount +
              " zu ziehen",
          "fort" in c && c.fort && label(c.fort),
          "agenda" in c && c.agenda && "Agenda #" + c.agenda,
          label(p.beneficiary ?? "unbekannt") +
            (p.executor !== p.beneficiary ? " über " + label(p.executor) : ""),
          action(w, p.action),
          p.need && "Bedarf " + p.need,
          p.executed ? "direkt ausgeführt" : "angeboten",
        ]
          .filter(Boolean)
          .join(" · "),
    );
  }
  lines.push("");
}

function details(
  w: W,
  hand?: HandReview,
  development?: DevelopmentReview,
  linear = false,
  step?: Audit["windows"][number],
) {
  const d = w.decision;
  const lines = [
    "### Aktion " + w.index,
    "",
    "**" +
      verdict(w) +
      "** · " +
      w.clicks +
      (w.clicks === 1 ? " Klick · " : " Klicks · ") +
      w.credits +
      (w.credits === 1 ? " Credit · Zustand " : " Credits · Zustand ") +
      w.version +
      " · " +
      w.observation.legal.length +
      " legale Befehle",
    "",
  ];
  showPlanner(w, lines);
  showPriorities(w, lines);
  if (d) explainChoice(w, d, lines, linear);
  showProtectionDraws(w, lines);
  if (hand?.index === w.index) showHand(w, hand, lines);
  if (development?.index === w.index) showDevelopment(w, development, lines);
  showRemote(w, lines, label, cell, (id) => action(w, id));
  showIceRoutes(w, lines, label, cell, (id) => action(w, id));
  showInvestments(w, lines, label, cell);
  showIncome(w, lines, label, cell, (id) => action(w, id));
  showScoreRoutes(w, lines);
  showSafekeeping(w, lines);
  showAgendaWindows(w, lines);
  showAgendaSites(w, lines);
  if (d) explainInstallations(w, d, lines);
  if (d) {
    showSearchEndings(d, lines);
    if (!linear) showReserve(d, lines);
    showLinear(d, lines, linear);
    showLinearSearch(w, d, lines);
  }
  if (w.observation.projectedIce.length) {
    lines.push(
      "",
      "**ICE in der Vorschau**",
      "",
      "Der Einbau und ein späterer Rez haben getrennte Kosten. Die Prüfung der Kosten allein gibt den Befehl noch nicht frei.",
      "",
      ...w.observation.projectedIce.map(
        (p) =>
          "- " +
          cell(
            "#" +
              p.option +
              " · " +
              p.path.map(label).join(" → ") +
              " · " +
              iceReview(p.quote),
          ),
      ),
    );
  }
  if (w.observation.requestedIce)
    lines.push(
      "",
      "**Beim nächsten echten Auftrag geprüft** · " +
        cell(iceReview(w.observation.requestedIce)) +
        ".",
    );
  const credit = w.creditUse;
  if (credit) {
    const goal = credit.goal;
    const next = credit.next;
    const parts = [
      "**Geldklick im gespielten Verlauf**",
      goal &&
        [label(goal.kind), goal.card, goal.site && label(goal.site)]
          .filter(Boolean)
          .join(" "),
      credit.after === null
        ? "kein unmittelbar folgender eigener Entscheidungspunkt belegt"
        : "Kontostand " + credit.before + " → " + credit.after,
      credit.target !== null && "Ziel " + credit.target,
      credit.targetReached === null
        ? null
        : credit.targetReached
          ? "Zielbetrag erreicht"
          : "Zielbetrag offen",
      next &&
        "Aktion " +
          next.index +
          " " +
          [label(next.command), next.source, next.site && label(next.site)]
            .filter(Boolean)
            .join(" "),
      next && label(credit.followUp),
      credit.affordability && label(credit.affordability),
    ];
    lines.push("", cell(parts.filter(Boolean).join(" · ")) + ".");
  }
  for (const r of w.reviews)
    lines.push(
      "",
      "Auftrag aus Aktion " +
        r.origin +
        " bei Aktion " +
        r.index +
        " · " +
        label(r.goal) +
        " · " +
        label(r.type) +
        " · " +
        label(r.reason) +
        (r.installation ? " · " + label(r.installation.reason) : "") +
        " · " +
        (r.matched
          ? r.reason === "not_offered"
            ? "gleicher Befehl und Verbrauch, anderer Auftrag"
            : "Befehl und Verbrauch bestätigt"
          : "abweichende Ausführung") +
        ".",
    );
  const cuts: string[] = [];
  for (const p of w.proposals)
    if (
      p.outcome !== "retained" &&
      !(p.stage === "remote_site" && w.defense?.sites.gate === "open") &&
      !installOrigin(w, p.scoreOrigin) &&
      !(
        p.stage === "central_scan" &&
        w.defense?.routes.some(
          (r) =>
            r.command.action === p.binding.actionId &&
            r.initial &&
            "reason" in r.initial &&
            r.initial.reason === p.reason,
        )
      )
    ) {
      const b = p.binding;
      cuts.push(
        [
          label(p.stage),
          label(p.outcome),
          b.agenda,
          b.fort && label(b.fort),
          action(w, b.actionId),
          p.consolidation &&
            p.consolidation !== p.reason &&
            label(p.consolidation),
          label(p.reason),
          p.quoteFailure && iceQuoteReason(p.quoteFailure, label),
        ]
          .filter(Boolean)
          .join(" · "),
      );
    }
  for (const e of w.observation.ownerDecisions)
    if (!e.retained && !e.assessment && !installOrigin(w, e.scoreOrigin))
      cuts.push(
        [
          label(e.module),
          e.action && action(w, e.action),
          !e.action && e.site && label(e.site),
          label(e.reason),
        ]
          .filter(Boolean)
          .join(" · "),
      );
  for (const a of w.observation.admission?.excluded ?? [])
    cuts.push(
      [label(a.owner), action(w, a.actionId), label(a.reason)].join(" · "),
    );
  for (const e of w.observation.missedDefense)
    cuts.push(
      "Zusätzliche Verteidigung · " +
        action(w, e.action) +
        " · " +
        label(e.reason),
    );
  for (const h of w.candidates) {
    if (h.outcome === "presented") continue;
    const target = d?.options.find((o) => o.binding.candidate === h.into);
    cuts.push(
      "Suche · " +
        label(h.beneficiary ?? h.executor) +
        " · " +
        action(w, h.action) +
        " · " +
        label(h.outcome) +
        (target ? " → #" + target.index : h.into ? " → " + h.into : ""),
    );
  }
  const m = new Map<string, number>();
  for (const p of w.observation.previews)
    if (p.value === null) {
      const reason = "#" + p.option + " · " + label(p.stop);
      m.set(reason, (m.get(reason) ?? 0) + 1);
    }
  for (const [reason, n] of m)
    cuts.push("Vorschau zu Weg " + reason + " (" + n + "×)");
  if (cuts.length)
    lines.push(
      "",
      "**Zurückgestellte, verworfene oder ungeklärte Wege**",
      "",
      ...cuts.map((s) => "- " + cell(s)),
    );
  lines.push(
    "",
    "**Ausgeführt** · " +
      cell(action(w, w.execution.action)) +
      scoreReceipt(w) +
      " · Zustand danach `" +
      w.execution.hash +
      "`.",
  );
  if (step) showCosts(step, lines);
  return lines.join("\n");
}
type FundingComparison = {
  expanded?: {
    index: number;
    roots: number;
    extra: number;
    retained: number;
    selected: boolean;
    spread: number;
  }[];
  referenceActions: number;
  common: number;
  changedAction: number | null;
  changedPlan: number | null;
  rows: {
    index: number;
    previousOffers: number;
    offers: number;
    creditOptions: number;
    evaluated: boolean;
    sameProjection: boolean | null;
    creditOnly: boolean;
    limited: boolean;
    newlyEvaluated: boolean;
    measurable: boolean;
    differentValues: boolean;
    samePlan: boolean;
    sameCommand: boolean;
  }[];
};
function fundingSection(c: FundingComparison) {
  const { rows } = c;
  return [
    "## Getrennte Aufträge für denselben Geldklick",
    "",
    (c.expanded
      ? "Der Referenzlauf mit getrennten Geldaufträgen umfasste "
      : "Der zusätzliche Referenzlauf mit der bisherigen Auswahl von B umfasste ") +
      c.referenceActions +
      " Aktionen. Für die ersten " +
      c.common +
      " stimmen Befehl und anschließender Zustand überein." +
      (c.changedAction === null
        ? ""
        : " Erste Abweichung bei Aktion " + c.changedAction + ".") +
      (c.changedPlan === null
        ? " Im vergleichbaren Abschnitt blieb die Auftragsbindung gleich."
        : " Erste andere Auftragsbindung bei Aktion " +
          c.changedPlan +
          ". Ab hier kann die Planhistorie abweichen."),
    "",
    ...(c.expanded
      ? [
          "In " +
            c.expanded.length +
            " Entscheidungen erreichten insgesamt " +
            c.expanded.reduce((n, r) => n + r.extra, 0) +
            " weitere Einbaufolgen die gemeinsame Bewertung. Davon setzten sich " +
            c.expanded.reduce((n, r) => n + r.retained, 0) +
            " innerhalb ihres Auftrags durch. In " +
            c.expanded.filter((r) => r.selected).length +
            " Fällen wurde eine solche Folge gewählt.",
          "",
        ]
      : []),
    "In " +
      rows.length +
      " Fenstern gab es mehrere Zwecke für dasselbe Grundgeld. In " +
      rows.filter((x) => x.newlyEvaluated).length +
      " davon kam es erstmals zu einer Bewertung, in " +
      rows.filter((x) => x.differentValues).length +
      " erhielten die Geldzwecke unterschiedliche Werte.",
    "",
    "Die Folge umfasst die projizierten Schritte, die zugehörigen Ziele, den Endgrund und die sichtbare Endstellung. Verglichen werden die jeweils bevorzugten Vorschauen innerhalb des gemeinsamen Suchbudgets.",
    "",
    ...(rows.length
      ? [
          "| Aktion | Angebote Referenz → Versuch | Geldzwecke | Beste Folge | Geldwerte | Befehl | Auftrag |",
          "| ---: | ---: | ---: | --- | --- | --- | --- |",
          ...rows.map(
            (r) =>
              "| " +
              [
                r.index,
                r.previousOffers + " → " + r.offers,
                r.creditOptions,
                (r.sameProjection === null
                  ? "unbekannt"
                  : !r.sameProjection
                    ? "verschieden"
                    : r.creditOnly
                      ? "gleich, nur Geld"
                      : "gleich") + (r.limited ? " · begrenzt" : ""),
                !r.evaluated
                  ? "keine Bewertung"
                  : !r.measurable
                    ? "offen"
                    : r.differentValues
                      ? "verschieden"
                      : "gleich",
                r.sameCommand ? "gleich" : "anders",
                r.samePlan ? "gleich" : "anders",
              ].join(" | ") +
              " |",
          ),
          "",
        ]
      : []),
    "## Verlauf des Versuchs",
    "",
  ];
}
type AgendaComparison = {
  index: number;
  projects: NonNullable<D["agendaAfterIce"]>;
  originalNodes: number;
  totalNodes: number;
  referenceValues: number[];
  activeValues: number[];
  referenceSelected: number;
  selected: number;
  firstDifferentCommand: number | null;
};
function agendaSection(a: AgendaComparison) {
  return [
    "## Agenda nach dem eigenen ICE bei [Aktion " +
      a.index +
      "](#aktion-" +
      a.index +
      ")",
    "",
    "Der Kontrolllauf mit B bestätigt denselben Ausgangszustand und dieselben gebundenen Angebote. Die Suche behält alle ursprünglich bewerteten Schritte in ihrer Reihenfolge. Sie verwendet jetzt " +
      a.totalNodes +
      " von 24 Übergängen, vorher waren es " +
      a.originalNodes +
      ".",
    "",
    "| Angebot | ICE und Fort | Geschützte Agenda | Schutz vorher kalkuliert | Erneute Prüfung nach dem Einbau | Messbare Zugenden | Für das Angebot behalten | Wert B → Versuch |",
    "|---|---|---|---|---|---:|---|---|",
    ...a.projects.map(
      (p) =>
        "| #" +
        p.option +
        " | " +
        cell(p.iceTitle) +
        " · " +
        cell(p.requested === p.fort ? p.fort : p.requested + " → " + p.fort) +
        " | " +
        cell(p.title) +
        " (" +
        p.points +
        ") | " +
        (p.quoted ? "ja" : "nein") +
        " | " +
        cell(p.extra ? "zugelassen · " + label(p.stop!) : label(p.reason!)) +
        " | " +
        p.measured +
        " | " +
        (p.retained ? "ja" : "nein") +
        " | " +
        a.referenceValues[p.option] +
        " → " +
        a.activeValues[p.option] +
        " |",
    ),
    "",
    "B wählt #" +
      a.referenceSelected +
      ", der Versuch #" +
      a.selected +
      ". " +
      (a.firstDifferentCommand === null
        ? "Bis zum Ende des Abschnitts bleiben Befehle und Zustandsprüfsummen gleich."
        : "Der erste abweichende Befehl liegt bei Aktion " +
          a.firstDifferentCommand +
          ".") +
      " Die Spalte zum Behalten beschreibt die Vorschau. Die KI prüft die Ausführung im nächsten Entscheidungsfenster erneut.",
    "",
  ];
}
export function renderCorpDecisions(d: {
  standard: boolean;
  maestro?: typeof import("../../packages/ai/src/runtime/maestro").maestroPlanCompetition;
  audit?: Audit;
  simulationMs?: { baseline: number; details: number };
  termination?: string;
  hand?: HandReview;
  development?: DevelopmentReview;
  start: string;
  version: string;
  actions: number;
  comparison?: FundingComparison;
  agenda?: AgendaComparison;
  linear?: {
    index: number;
    schema: string;
    changed: boolean;
    changedPlan: boolean;
    changedContinuation?: boolean;
    firstDifferentCommand?: number | null;
    referenceExecution: W["execution"];
    referenceSelected: number;
    selected: number;
    referenceValues: number[];
  };
  measured?: {
    index: number;
    changed: boolean;
    reason: string;
    referenceExecution: W["execution"];
  };
  archive?:
    | {
        equalActions: number;
        firstDifference: { index: number; side: string; type: string } | null;
      }
    | undefined;
  windows: W[];
}) {
  const scored = d.windows.filter((w) => w.decision?.evaluated);
  const exposures = d.windows.flatMap((w) => w.agendaExposure ?? []);
  return [
    "# Planvergleich der Corporation",
    "",
    cell(d.start) +
      " · " +
      d.actions +
      " Aktionen · Basis `" +
      d.version.slice(0, 10) +
      "` · private Diagnose",
    "",
    d.maestro
      ? "Maestro H entscheidet in beiden Läufen mit derselben ICE-Vorprüfung und demselben Wertungshorizont. Befehle, Kostenbelege, Pläne, Bewertungen und Zustandsprüfsummen stimmen überein. Beide Replays sind geprüft."
      : d.standard
        ? "Oldboy entscheidet in beiden Läufen. Die Beobachtung zeigt die Angebote der Suche. Der zusätzliche strategische Bewerter bleibt aus. Befehle, Kostenbelege, Planbindungen und Zustandsprüfsummen stimmen überein. Beide Replays sind geprüft."
        : "Die Läufe mit und ohne Diagnose stimmen bei Befehlen, Bewertungsdaten, Bindungen und Zustandsprüfsummen überein. Replays geprüft.",
    "",
    ...(d.simulationMs
      ? [
          "Simulation mit Replay · ohne Detailaufzeichnung " +
            linearNumber(d.simulationMs.baseline / 1000) +
            " s · mit Detailaufzeichnung " +
            linearNumber(d.simulationMs.details / 1000) +
            " s. " +
            (d.termination === "action_limit"
              ? "Aktionsgrenze erreicht. Die Partie ist unvollständig."
              : "Partie beendet."),
          "",
        ]
      : []),
    ...prioritySummary(d.windows),
    ...(exposures.length
      ? [
          "**Agenda in HQ lassen oder einbauen**",
          "",
          "Entscheidungen mit Vergleich " +
            exposures.length +
            " · Runner-Sieg in mindestens einer Lage möglich " +
            exposures.filter((x) => x.terminal).length +
            " · unvollständige Angaben " +
            exposures.filter((x) => x.open).length +
            " · F&E erreichbar " +
            exposures.filter((x) => x.rd).length +
            ". Die Gruppen können sich überschneiden.",
          "",
          "Die Verteidigung vergleicht den nächsten Runner-Zug mit und ohne Einbau. Die Reserve gehört zum Einbau. Jede bekannte Agenda in den erreichbaren Beständen zählt je Entscheidung einmal. F&E bleibt anonym. Das Maximum und die bedingte Punktexposition können auf verschiedenen Wegen entstehen. Die Tiefe gilt vor Begrenzung auf den Bestand. Die Wege zeigen Möglichkeiten im Modell. Ob der Runner sie nutzt und welche Karten er stiehlt, bleibt offen.",
          "",
        ]
      : []),
    ...(d.comparison ? fundingSection(d.comparison) : []),
    ...(d.agenda ? agendaSection(d.agenda) : []),
    ...(d.linear
      ? [
          "**Einmaliger linearer Vergleich bei [Aktion " +
            d.linear.index +
            "](#aktion-" +
            d.linear.index +
            ")**",
          "",
          "Ein dritter Lauf mit B bestätigt denselben Verlauf bis zur Entscheidung, dieselben Vorschauen, Bindungen und ursprünglichen Angebote. B bewertet die Wege in ihrer Reihenfolge mit " +
            d.linear.referenceValues.join(", ") +
            " und führt #" +
            d.linear.referenceSelected +
            " (`" +
            d.linear.referenceExecution.action +
            "`) aus. Mit `" +
            d.linear.schema +
            "` gilt #" +
            d.linear.selected +
            ". " +
            (d.linear.changed
              ? "Der ausgeführte Befehl ändert sich. Ab hier werden die Verläufe getrennt betrachtet."
              : d.linear.changedPlan
                ? "Der Auftrag wechselt bei identischem ersten Befehl."
                : d.linear.changedContinuation
                  ? "Die geplante Fortsetzung wechselt bei identischem Einstieg. " +
                    (d.linear.firstDifferentCommand == null
                      ? "Bis zum Ende des Abschnitts bleibt die Befehlsfolge gleich."
                      : "Erste Abweichung bei Aktion " +
                        d.linear.firstDifferentCommand +
                        ".")
                  : "Alle Befehle und Zustandsprüfsummen blieben gleich."),
          "",
        ]
      : []),
    ...(d.development
      ? [
          "[Entwicklungsfolgen bei Aktion " +
            d.development.index +
            "](#aktion-" +
            d.development.index +
            ") · Gegenprobe mit legalen Schritten und geprüftem Replay.",
          "",
        ]
      : []),
    ...(d.measured
      ? [
          "**Einmalige Teilwahl bei [Aktion " +
            d.measured.index +
            "](#aktion-" +
            d.measured.index +
            ")**",
          "",
          "Ein dritter Lauf ohne Teilwahl bestätigt dieselben Entscheidungen vor dem Versuch und dieselben Angebote samt Bindungen am Ziel. " +
            (d.measured.changed
              ? "Der reguläre Vergleich im Experiment führte `" +
                d.measured.referenceExecution.action +
                "` aus. Die Teilwahl änderte den Befehl. Ab hier werden die Verläufe getrennt betrachtet."
              : "Der Versuch behielt den Befehl bei. Alle Befehle und Zustandsprüfsummen blieben gleich.") +
            " " +
            label(d.measured.reason) +
            ".",
          "",
        ]
      : []),
    ...(d.hand
      ? [
          "[Handalternativen bei Aktion " +
            d.hand.index +
            "](#aktion-" +
            d.hand.index +
            ") · Jede Variante wurde aus demselben Zustand geprüft.",
          "",
        ]
      : []),
    ...(d.archive
      ? [
          (d.standard
            ? "Beim Vergleich der Standardwahl mit dem gespeicherten Versuchsverlauf stimmen die ersten "
            : "Im Vergleich zum gespeicherten Verlauf stimmen die ersten ") +
            d.archive.equalActions +
            " Zustände nach der Aktion überein." +
            (d.archive.firstDifference
              ? " Erste Abweichung bei Aktion " +
                d.archive.firstDifference.index +
                " (" +
                d.archive.firstDifference.side +
                " · " +
                label(d.archive.firstDifference.type) +
                "). Ab hier sind gleiche Indizes keine Belege für dieselbe Stellung."
              : ""),
          "",
        ]
      : []),
    d.maestro
      ? "Hauptentscheidungen " +
        d.windows.length +
        " · vollständig bewertet " +
        scored.filter((w) => w.decision?.competition?.scope === "complete")
          .length +
        " · teilweise bewertet " +
        scored.filter((w) => w.decision?.competition?.scope === "partial")
          .length +
        " · Vergleich offen " +
        d.windows.filter((w) => w.decision?.competition?.scope === "open")
          .length +
        " · ICE-Ziel geprüft " +
        d.windows.filter((w) => w.iceDestination).length +
        ". Alle Indizes beginnen bei null."
      : d.windows.length +
        " Hauptentscheidungen, davon " +
        scored.length +
        " Bewertungsaufrufe und " +
        scored.filter((w) => !w.decision!.open.length).length +
        " vollständige Vergleiche. Alle Indizes beginnen bei null.",
    "",
    "[Einzelbelege und Planbindungen](Entscheidungen.json). Mehrere Aufträge können dieselbe Aktion nutzen. Eine verworfene Verwendung schließt andere Zwecke dieser Aktion nicht aus." +
      (d.standard || d.maestro
        ? ""
        : " Die Werte einzelner Vorschauzweige im Datensatz gelten vor der abschließenden Fähigkeitsbewertung."),
    "",
    "Die Modultabelle zeigt die reguläre Suche vor zusätzlichen Verteidigungsvarianten. Sie nennt aktive Module und trennt Auftraggeber und Ausführer. Die zweite Tabelle zeigt die verbliebenen Wege. Fett markiert ist die Auswahl im Planer. Unter Ausgeführt steht der bestätigte Befehl.",
    "",
    "| Aktion | Klicks | Credits | Wege | Entscheidung | Ausführung |",
    "| ---: | ---: | ---: | ---: | --- | --- |",
    ...d.windows.map(
      (w) =>
        "| [" +
        w.index +
        "](#aktion-" +
        w.index +
        ") | " +
        w.clicks +
        " | " +
        w.credits +
        " | " +
        (w.decision?.options.length ?? "–") +
        " | " +
        verdict(w) +
        " | " +
        cell(action(w, w.execution.action)) +
        " |",
    ),
    "",
    "## Einzelentscheidungen",
    "",
    d.windows
      .map((w, k) =>
        details(
          w,
          d.hand,
          d.development,
          d.linear?.index === w.index,
          d.audit?.windows[k],
        ),
      )
      .join("\n\n"),
    "",
  ].join("\n");
}
