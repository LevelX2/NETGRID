import type { EventDetailContext } from "../event-detail-context";
import { type ChronicleDetail } from "../detail-types";
import { chronicleServerLabel } from "../chronicle-public-location";
import { isSecurityPurgePayload } from "../../../actions/action-payload";
import { publicTitles, quantity, revealedCardTitles } from "../detail-payload";
import { exposedInstalledPosition } from "../chronicle-public-location";
import { cardDefinitionIdsFromCsv } from "../../../cards/card-definition-id";

export function stackAndHeapSearchDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    context,
    t,
    action,
    hidden,
    n,
    s,
    d,
    b,
    name,
    target,
    known,
    titles,
    say,
    detail,
  } = facts;
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    s("searchFilter") === "cyberpunk_resource"
  ) {
    if (action === "play_event") return say("cyberpunkSearchOpened");
    const count = n("selectedCount");
    const cards = titles("revealedCardDefinitionIds");
    if (count === undefined || cards.length !== count || !b("shufflePerformed"))
      throw Error("bounded_public_cyberpunk_search_chronicle_unbound");
    return say(count === 0 ? "cyberpunkSearchZero" : "cyberpunkSearchTaken", {
      count,
      cards: cards.join(", "),
    });
  }
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    (s("searchFilter") === "resource" || s("searchFilter") === "hardware")
  ) {
    const source = name(d("sourceDefinitionId"));
    if (!source) throw Error("territory_search_public_source_missing");
    if (!b("shufflePerformed"))
      return say(
        s("searchFilter") === "hardware"
          ? "territoryHardwareSearchStarted"
          : "territorySearchStarted",
        { source },
      );
    const count = n("selectedCount") ?? 0;
    const cards = titles("revealedCardDefinitionIds");
    if (cards.length !== count)
      throw Error("territory_search_reveal_not_bound");
    return say(count ? "territorySearchTook" : "territorySearchEmpty", {
      source,
      cards: cards.join(", "),
    });
  }
  const stackInstall =
    hidden === "search_stack" && s("searchDestination") === "install_program";
  if (hidden === "stack_inspection_remainder")
    return say("stackInspectionOrdered", {
      count: known(n("stackRemainderCount")),
    });
  if (hidden === "p3_37_look_top_stack_take_matching") {
    const count = n("takenCardCount");
    const looked = n("privateLookCount");
    if (count === undefined || looked === 0)
      return say(
        action === "install_card"
          ? "stackInspectionInstalled"
          : "stackInspectionOpened",
        { count: known(looked) },
      );
    const cards = titles("publicRevealDefinitionIds");
    const paid = n("paidCredits");
    if (cards.length !== count || (count > 0 && paid === undefined))
      throw Error("chronicle_stack_inspection_result_unbound");
    const joined =
      action === "install_card" ||
      facts.event.choiceSummary?.kind === "inspection";
    const result = joined
      ? say(
          action === "install_card"
            ? "stackInspectionInstalled"
            : "stackInspectionOpened",
          { count: known(looked) },
        )
      : say(count ? "stackInspectionTaken" : "stackInspectionDeclined", {
          cards: cards.join(", "),
          count,
          paid: known(paid),
        });
    if (joined) {
      result.title +=
        " " +
        detail(count ? "stackInspectionAdded" : "stackInspectionSkipped", {
          cards: cards.join(", "),
          count,
        });
      if (paid)
        result.title +=
          " " + t("effect.creditsPaidChip", { amount: paid }) + ".";
    }
    const remainder = n("stackRemainderCount");
    if (remainder !== undefined && remainder > 0)
      result.title +=
        " " +
        detail(
          b("stackRemainderPending")
            ? "stackInspectionOrderPending"
            : "stackInspectionBottomDone",
          { count: remainder },
        );
    else if (b("shufflePerformed") && joined)
      result.title += " " + detail("stackShuffled");
    return result;
  }
  if (hidden === "sneak_preview_choose_source")
    return say("sneakSource", {
      zone:
        s("searchSource") === "runner_heap"
          ? t("server.runnerDiscard")
          : "Stack",
    });
  if (hidden === "v1911_short_circuit_search")
    return say(
      action === "resolve_choice" ? "shortCircuitChosen" : "stackSearchOpened",
      {
        program:
          name(d("publicRevealDefinitionId", "cardDefinitionId")) ??
          context.cardTitle ??
          target,
      },
    );
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    (action === "play_event" || action === "activated_card_ability")
  )
    return say(
      action === "play_event" ? "stackSearchPlayed" : "stackSearchOpened",
    );
  if (
    hidden === "p3_37_search_trash_to_grip" &&
    (action === "activated_card_ability" || action === "play_event")
  )
    return say("heapSearchOpened");
  if (
    hidden === "p3_37_search_trash_to_grip" ||
    hidden === "p3_38_move_top_trash_to_grip" ||
    (b("returnedToGrip") === true && s("sourceZone") === "heap")
  )
    return { ...say("heapToGrip", {
      card:
        name(
          d(
            "returnedCardDefinitionId",
            "targetDefinitionId",
            "targetCardDefinitionId",
            "publicRevealDefinitionId",
          ),
        ) ?? target,
      count: known(n("returnedCount", "movedCardCount", "selectedCount")),
    }), importance: "important", replaceCardContext: true,
      ...(d("returnedCardDefinitionId", "targetDefinitionId", "targetCardDefinitionId", "publicRevealDefinitionId") && {
        cardDefinitionId: d("returnedCardDefinitionId", "targetDefinitionId", "targetCardDefinitionId", "publicRevealDefinitionId")!,
        cardTitle: name(d("returnedCardDefinitionId", "targetDefinitionId", "targetCardDefinitionId", "publicRevealDefinitionId")) ?? target,
      }),
    };
  if (hidden === "search_stack" && !stackInstall) {
    const publicReveal = s("searchReveal") === "public";
    return {
      ...say(publicReveal ? "stackToHand" : "privateStackToHand", {
        card:
          name(d("publicRevealDefinitionId", "cardDefinitionId")) ??
          (publicReveal ? s("publicRevealTitle", "title") : undefined) ??
          context.cardTitle ??
          target,
        count: known(n("selectedCount")),
      }),
      visibility: publicReveal ? "public" : "redacted",
      category: publicReveal ? "card" : "hidden",
      ...(!publicReveal && { chips: [] }),
    };
  }
  if (
    hidden === "p3_37_search_stack_to_grip" &&
    action === "resolve_choice" &&
    !d("publicRevealDefinitionId") &&
    s("publicRevealKind") !== "reveal"
  )
    return {
      ...say("privateStackToHand", { count: known(n("selectedCount")) }),
      visibility: "redacted", category: "hidden", chips: [],
    };
}

export function exposeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const {
    context,
    server,
    p,
    hidden,
    n,
    s,
    d,
    name,
    target,
    known,
    titles,
    say,
    detail,
  } = facts;
  if (hidden === "schematics_search_engine_expose_installed_cards_finish")
    return say("exposeReviewFinished", {}, undefined, "hidden");
  if (hidden === "expose_installed_card_finish" || hidden === "expose_installed_card_review") {
    const id = d("publicRevealDefinitionId", "cardDefinitionId");
    const card = name(id) ?? s("publicRevealTitle", "exposedCardTitle", "title");
    if (!id || !card) throw Error("chronicle_exposed_card_unbound");
    const location = exposedInstalledPosition(
      s("exposedServerId", "exposedServerLabel"), s("exposedArea"), n("exposedIndex"), facts.t);
    const result = say(hidden === "expose_installed_card_finish"
      ? "exposeSingleReviewFinished" : "exposeSingle", { card, location });
    return { ...result, replaceCardContext: true, cardDefinitionId: id, cardTitle: card,
      chips: [...(result.chips ?? []), location] };
  }
  if (
    (hidden === "expose_installed_cards_single_fort" ||
      hidden === "multi_expose_installed_corp_cards") &&
    s("publicRevealKind") === "expose"
  ) {
    const cards = revealedCardTitles(p.publicRevealDefinitionIds, p.publicRevealTitles, name);
    const locations = s("exposedServerLabels")?.split(",").map(label => label.trim()) ?? [];
    const count = n("revealedCount");
    if (!quantity(count) || count !== cards.length || locations.length !== count || locations.some(label => !label))
      throw Error("chronicle_exposed_positions_unbound");
    const pairs = cards.map((card, i) => detail("exposedCardAt", { card, location: locations[i]! }));
    const result = say("exposeMultiple", { count }, detail("exposedCards", { cards: pairs.join(", ") }));
    return { ...result, chips: [...(result.chips ?? []), ...locations] };
  }
  if (hidden === "schematics_search_engine_expose_installed_cards_review")
    return say(
      "schematicsReview",
      {
        count: known(n("revealedCount")),
        cards:
          publicTitles(p.publicRevealTitles).join(", ") ||
          titles("publicRevealDefinitionIds").join(", "),
      },
      detail("exposeAwaitingReview"),
      "run",
    );
}

export function revealedReorderAndInstallationDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { hidden, n, d, b, name, source, target, known, titles, say, detail } = facts;
  if (hidden === "v1911_aujourdoui_top5") {
    const count = n("selectedCount");
    const cards = revealedCardTitles(facts.p.publicRevealDefinitionIds, facts.p.publicRevealTitles, name);
    if (!quantity(count) || cards.length !== count ||
        (count > 0 && facts.s("publicRevealKind") !== "reveal"))
      throw Error("chronicle_top_program_reveal_unbound");
    const result = say("aujourdhui", { count, cards: cards.join(", ") });
    const id = d("publicRevealDefinitionId");
    if (!id) return result;
    const card = name(id) ?? cards[0];
    if (!card) throw Error("chronicle_top_program_target_unbound");
    return { ...result, replaceCardContext: true, cardDefinitionId: id, cardTitle: card };
  }
  if (hidden === "p3_38_look_top_stack_show_to_corp_then_install_matching")
    return say(
      b("installed") === true ||
        (n("installedProgramCount") ?? 0) > 0 ||
        d("installedProgramDefinitionId") !== undefined
        ? "mysteryInstalled"
        : b("programFound") === false
          ? "mysteryNoProgram"
          : facts.action === "activated_card_ability"
            ? "mysteryAwaitingReview"
            : "mysteryProgramChoice",
      {
        program:
          name(d("installedProgramDefinitionId", "publicRevealDefinitionId")) ??
          target,
        count: known(n("revealCount")),
      },
      detail(
        b("selfTrashed") === true || b("sourceTrashed") === true
          ? "sourceTrashed"
          : "sourceRemains",
        { source },
      ),
      "run",
    );
  if (hidden === "shuffle_source_into_corp_rd")
    return say("sourceShuffledIntoRd", {}, undefined, "card");
}

export function securityPurgeDetail(
  facts: EventDetailContext,
): ChronicleDetail | undefined {
  const { p, n, s, b, known, titles, say, detail, name, t } = facts;
  if (isSecurityPurgePayload(p)) {
    const ids = cardDefinitionIdsFromCsv(p.installedIceDefinitionIds);
    const locations = s("installedIceServerLabels");
    const forts = locations ? locations.split(",").map(label => label.trim()) : [];
    const count = n("installedIceCount");
    if (!quantity(count) || ids.length !== count || forts.length !== ids.length || forts.some(fort => !fort))
      throw Error("chronicle_security_purge_install_locations_invalid");
    const installed = ids.map((id, i) => {
      const ice = name(id);
      if (!ice) throw Error("chronicle_security_purge_install_title_missing");
      return detail("securityPurgeInstalledAt", { card: ice, server: chronicleServerLabel(forts[i], t) });
    });
    return say(
      "securityPurge",
      {
        count: known(n("revealedCount")),
        ice: known(n("revealedIceCount")),
        installed: known(n("installedIceCount")),
        trashed: known(n("trashedCount")),
        cards: titles("publicRevealDefinitionIds").join(", "),
      },
      detail(
        b("securityPurgeTargetChoiceOpened") === true ||
          b("agendaPurgeTargetChoiceOpened") === true
          ? "securityPurgeTargets"
          : b("securityPurgeTargetChoiceResolved") === true ||
              b("agendaPurgeTargetChoiceResolved") === true
            ? "securityPurgeResolved"
            : "securityPurgeReview",
        {
          cards: installed.join("; "),
          trash: titles("trashedDefinitionIds").join(", "),
        },
      ),
      "agenda",
    );
  }
}
