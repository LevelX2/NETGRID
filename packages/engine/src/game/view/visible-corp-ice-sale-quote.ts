import { engineCardByDefinitionId } from "@netgrid/cards/engine";
import type { CorpIceSaleQuote, GameState, LegalAction } from "@netgrid/shared";
import {
  installationQuotePrivateBoundaryCrossed,
  projectLegalActionForQuote,
} from "../action-quote-projection";
import { corpBoardRunProjection } from "./corp-board-run-projection";
import { hasUnprovenInstalledRunnerVisibility } from "./post-install-rez-background";
import { corpGeneralCreditAvailability } from "../payment/corp-general-credit-availability";

// A forecast is conditional on reaching each step without a response.
// No activation is fabricated when the last click was used for the install.
export function visibleCorpIceSaleQuote(
  state: GameState,
  action: LegalAction,
  available: (s: GameState, rezSource?: string) => LegalAction[],
): CorpIceSaleQuote | undefined {
  if (
    action.side !== "corp" ||
    state.timingPoint !== "corp_action.main" ||
    state.pendingChoice ||
    state.run
  )
    return;
  const stage =
    action.type === "install_card" && action.payload?.placement === "root"
      ? "install"
      : action.type === "rez_card"
        ? "rez"
        : typeof action.payload?.targetCardId === "string" &&
            typeof action.payload?.gainedCredits === "number"
          ? "sell"
          : undefined;
  if (!stage) return;
  const src = state.cardInstances[action.source];
  if (!src || src.controller !== "corp") return;
  const sale = engineCardByDefinitionId(
    src.definitionId,
  )?.engine.abilities?.find(
    (a) =>
      a.kind === "activated" &&
      a.timing === "corp_main" &&
      a.effects.length === 1 &&
      a.effects[0]?.kind === "trash_own_rezzed_ice_for_credits" &&
      (stage !== "sell" ||
        a.capabilityKey === action.payload?.cardImplementationAbilityKey),
  );
  if (
    sale?.kind !== "activated" ||
    sale.effects[0]?.kind !== "trash_own_rezzed_ice_for_credits" ||
    sale.costs.length !== 1 ||
    sale.costs[0]?.kind !== "action"
  )
    return;
  const targetServerId =
    stage === "install"
      ? action.payload?.serverId
      : src.zone.zone === "serverRoot"
        ? src.zone.serverId
        : undefined;
  if (typeof targetServerId !== "string") return;
  const bind = {
    schemaVersion: 1 as const,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
    sourceId: action.source,
    sourceDefinitionId: src.definitionId,
    stage,
    targetServerId,
    saleClicks: sale.costs[0].amount,
    proceeds: sale.effects[0].gainCredits,
  } as const;
  const interrupted = { ...bind, complete: false, reason: "response" } as const;
  const unavailable = {
    ...bind,
    complete: false,
    reason: "setup_unavailable",
  } as const;
  if (hasUnprovenInstalledRunnerVisibility(state))
    return { ...bind, complete: false, reason: "unproven_visibility" };
  const stop = (s: GameState) =>
    s.winner ||
    s.pendingChoice ||
    s.eventModificationWindow ||
    s.replacementWindow ||
    s.pendingCorpCreditGainReplacement ||
    s.timingPoint !== "corp_action.main" ||
    s.activeSide !== "corp" ||
    installationQuotePrivateBoundaryCrossed(state, s, action.source);
  if (action.choiceRequirements?.length) return interrupted;
  let ready = state;
  if (stage !== "sell") {
    if (
      !state.corp.servers.some((s) =>
        s.ice.some((id) => state.cardInstances[id]?.rezzed),
      )
    )
      return unavailable;
    ready = projectLegalActionForQuote(state, action);
    if (stop(ready)) return interrupted;
    const source = ready.cardInstances[action.source];
    if (
      source?.zone.zone !== "serverRoot" ||
      (targetServerId !== "new_remote" &&
        source.zone.serverId !== targetServerId)
    )
      return unavailable;
    if (!source.rezzed && stage === "install") {
      const rez = available(ready, action.source).find(
        (a) => a.source === action.source && a.type === "rez_card",
      );
      if (!rez || rez.choiceRequirements?.length) return unavailable;
      ready = projectLegalActionForQuote(ready, rez);
      if (stop(ready)) return interrupted;
    }
  }
  if (
    !ready.cardInstances[action.source]?.rezzed ||
    ready.corp.clicks < bind.saleClicks
  )
    return unavailable;
  const choices: Extract<CorpIceSaleQuote, { complete: true }>["choices"] = [];
  for (const a of stage === "sell" ? [action] : available(ready)) {
    if (
      a.source !== action.source ||
      a.payload?.cardImplementationAbilityKey !== sale.capabilityKey
    )
      continue;
    const ice = a.payload?.targetCardId;
    if (
      typeof ice !== "string" ||
      a.payload?.gainedCredits !== bind.proceeds ||
      a.choiceRequirements?.length
    )
      return interrupted;
    const loc = ready.cardInstances[ice]?.zone;
    if (loc?.zone !== "serverIce" || !ready.cardInstances[ice]?.rezzed)
      throw Error("corp_ice_sale:unbound_target");
    const after = projectLegalActionForQuote(ready, a);
    if (
      stop(after) ||
      hasUnprovenInstalledRunnerVisibility(after) ||
      !after.corp.archives.includes(ice) ||
      after.corp.clicks !== ready.corp.clicks - bind.saleClicks
    )
      return interrupted;
    choices.push({
      ice,
      server: loc.serverId,
      credits: corpGeneralCreditAvailability(after),
      clicks: after.corp.clicks,
      board: corpBoardRunProjection(after),
    });
  }
  if (!choices.length) return unavailable;
  return {
    ...bind,
    complete: true,
    setupCredits: state.corp.credits - ready.corp.credits,
    setupClicks: state.corp.clicks - ready.corp.clicks,
    choices,
  };
}
