import { ACCESSED_ICE_INSTALLATION } from "@netgrid/shared";
import type {
  CardInstanceId,
  ChoiceOption,
  GameState,
  LegalAction,
  PlayerAction,
  PublicEventPayload,
  ServerId,
} from "@netgrid/shared";
import { canInstallCorpIceInServer } from "../install/corp-ice-install-restrictions";
import {
  finalizeCorpIceInstallAfterExternalPayment,
  type InstallCardHost,
} from "../install/install-card";
import {
  quoteCorpIceInstallCost,
  quoteCorpRezCost,
} from "../payment/corp-rez-cost";
import { corpAutomaticIceRezCreditsAvailable } from "../payment/corp-ice-rez-payment";
import { fortVirusCounterEffectCount } from "../../mechanics/fort-virus-counter-effects";
import { corpAgendaPointTotal } from "../damage/damage-runtime-context";
import { spendCredits } from "../state/economy-mutation";
import { corpMayRezWithPrintedRestriction } from "../rez/corp-printed-rez-restrictions";
import {
  effectDrivenCorpIceRezAgendaPointCost,
  effectDrivenCorpIceRezVariants,
  rezCard,
  type RezCardHost,
} from "../rez/rez-card";
import { definitionFor } from "../state/card-server-lookup";
import { isTurnDerezLocked } from "../../mechanics/turn-ice-derez-state";
import { iceIsBugRezLocked } from "../counters/ice-bug-counters";

export { ACCESSED_ICE_INSTALLATION };

type Destination = Exclude<ServerId, "new_remote">;

/** Only completed, actually accessed objects still held in the breached pile.
 * Do not substitute an unaccessed copy, installed root, redirected pile, or an
 * ICE that has left HQ/R&D during a concurrent access effect. */
function installOptions(state: GameState) {
  const run = state.run;
  const breach = run?.breach;
  const serverId = run?.successfulRunServerOverride ?? run?.attackedServerId;
  if (
    !run?.successful ||
    !run.accessedIceInstallation ||
    run.accessedIceInstallation.used ||
    !breach?.completed ||
    (serverId !== "hq" && serverId !== "rd") ||
    breach.serverId !== serverId
  )
    return [];
  // The text chooses a fort already in play, then orders installation on it.
  const forts = state.corp.servers.map((fort) => ({ id: fort.id, fort }));
  const actual = [
    ...new Set(
      breach.queue.flatMap((entry) =>
        entry.zone === serverId &&
        entry.serverId === serverId &&
        (entry.status === "accessed" || entry.status === "declined")
          ? [entry.cardInstanceId]
          : [],
      ),
    ),
  ];
  return actual.flatMap((id, iceIndex) => {
    const instance = state.cardInstances[id];
    const definition = definitionFor(state, id);
    if (
      !instance ||
      instance.owner !== "corp" ||
      instance.controller !== "corp" ||
      instance.rezzed ||
      instance.zone.side !== "corp" ||
      instance.zone.zone !== serverId ||
      !state.corp[serverId].includes(id) ||
      definition.type !== "ice" ||
      isTurnDerezLocked(state, id) ||
      iceIsBugRezLocked(instance) ||
      run.rezLockedIceId === id ||
      !corpMayRezWithPrintedRestriction(state, definition.id)
    )
      return [];
    const agendaPointCost = effectDrivenCorpIceRezAgendaPointCost(definition);
    if (agendaPointCost > 0 && corpAgendaPointTotal(state) < agendaPointCost)
      return [];
    return forts.flatMap(({ id: fortId, fort }, fortIndex) => {
      if (!canInstallCorpIceInServer(definition, fort)) return [];
      // The ordinary install/rez prices are waived, not outside taxes or a
      // separate mandatory card-text cost (Security Purge / Glacier ruling).
      const installQuote = quoteCorpIceInstallCost(state, id, fort, {
        additionalCredits: fortVirusCounterEffectCount(
          state.poxCountersByServer?.[fort.id] ?? 0,
        ),
      });
      const installCredits = Number(
        installQuote.publicPayload.iceInstallAdditionalCost ?? 0,
      );
      if (state.corp.credits < installCredits) return [];
      const availableRezCredits =
        state.corp.credits -
        installCredits +
        corpAutomaticIceRezCreditsAvailable(state);
      const variant = effectDrivenCorpIceRezVariants(
        definition,
        availableRezCredits,
      )
        .sort((a, b) => a.additionalCreditCost - b.additionalCreditCost)
        .find(
          (candidate) =>
            quoteCorpRezCost(state, id, {
              waiveBaseCreditCost: true,
              projectedServerId: fort.id,
              additionalCreditCost: candidate.additionalCreditCost,
            }).finalCredits <= availableRezCredits,
        );
      if (!variant) return [];
      const option: ChoiceOption = {
        id: `install:${iceIndex}:${fortIndex}`,
        value: id,
        label: `${definition.title} → ${fort.label}`,
        publicLabel: "Zugriffs-ICE installieren und rezzen",
        metadata: {
          targetCardInstanceId: id,
          targetDefinitionId: definition.id,
          targetTitle: definition.title,
          targetServerId: fortId,
          creditCost: 0,
        },
      };
      return [
        {
          option,
          id,
          fortId,
          definition,
          variant,
          installCredits,
          agendaPointCost,
        },
      ];
    });
  });
}

export function startAccessedIceInstallation(state: GameState): boolean {
  if (state.pendingChoice || state.winner) return false;
  const run = state.run;
  const rule = run?.accessedIceInstallation;
  if (!run || !rule) return false;
  const options = installOptions(state).map(({ option }) => option);
  if (!options.length) return false;
  const version = state.stateVersion + 1;
  state.pendingChoice = {
    choiceId: `accessed_ice_install_${run.runId}_${version}`,
    side: "runner",
    source: ACCESSED_ICE_INSTALLATION,
    sourceCardDefinitionId: rule.sourceDefinitionId,
    kind: "select_option",
    prompt: "Ein tatsächlich zugegriffenes ICE und ein Datenfort wählen",
    presentationKey: "accessed_ice_installation",
    options,
    minSelections: 1,
    maxSelections: 1,
    visibility: "hidden_info_barrier",
    stateVersion: version,
  };
  state.activeSide = "runner";
  return true;
}

export function resolveAccessedIceInstallation(
  install: InstallCardHost,
  rezHost: () => RezCardHost,
  action: LegalAction,
  playerAction: PlayerAction,
): void {
  const state = install.state;
  const run = state.run;
  const rule = run?.accessedIceInstallation;
  const choice = state.pendingChoice;
  const selected = playerAction.selectedChoices;
  if (
    !run ||
    !rule ||
    !choice ||
    choice.source !== ACCESSED_ICE_INSTALLATION ||
    choice.side !== "runner" ||
    playerAction.side !== "runner" ||
    choice.stateVersion !== state.stateVersion ||
    !selected ||
    Array.isArray(selected) ||
    selected.choiceId !== choice.choiceId ||
    !Array.isArray(selected.selectedOptionIds) ||
    selected.selectedOptionIds.length !== 1 ||
    typeof selected.selectedOptionIds[0] !== "string"
  )
    throw Error("accessed_ice_installation_choice_unbound");
  const selectedId = selected.selectedOptionIds[0];
  const picked = choice.options.find(({ id }) => id === selectedId);
  const live = installOptions(state).find(
    ({ option }) =>
      option.id === picked?.id &&
      option.value === picked.value &&
      option.metadata?.targetServerId === picked.metadata?.targetServerId,
  );
  if (!live)
    throw Error(
      "accessed_ice_installation_target_not_actually_accessed_or_illegal",
    );
  const server = install.servers.mustServer(live.fortId);
  rule.used = true;
  delete state.pendingChoice;
  const corpAction: LegalAction = {
    ...action,
    side: "corp",
    payload: {
      ...action.payload,
      cardId: live.id,
      serverId: server.id,
      installCostPaid: live.installCredits,
    },
  };
  spendCredits(state, "corp", live.installCredits);
  finalizeCorpIceInstallAfterExternalPayment(
    install,
    live.id,
    server,
    corpAction,
    { placement: "outermost" },
  );
  if (server.ice.includes(live.id)) {
    corpAction.payload = {
      ...corpAction.payload,
      ...live.variant.payload,
      cardId: live.id,
      ...(live.agendaPointCost > 0
        ? { agendaPointCost: live.agendaPointCost }
        : {}),
    };
    rezCard(rezHost(), live.id, false, corpAction, {
      waiveBaseCreditCost: true,
      runContinuation: "none",
    });
  }
  action.payload = {
    ...corpAction.payload,
    accessedIceInstallationResolved: true,
    accessedIceInstallationSourceDefinitionId: rule.sourceDefinitionId,
    accessedIceInstallationObjectId: live.id,
    accessedIceInstallationServerId: server.id,
  };
  if (corpAction.resolvedEffects)
    action.resolvedEffects = corpAction.resolvedEffects;
}

export function publicAccessedIceInstallationResult(
  state: GameState,
  action: LegalAction,
): Pick<PublicEventPayload, "accessedIceInstallation"> {
  const p = action.payload;
  if (
    p?.accessedIceInstallationResolved !== true ||
    typeof p.accessedIceInstallationObjectId !== "string"
  )
    return {};
  const card = state.cardInstances[p.accessedIceInstallationObjectId];
  if (!card?.faceup) return {};
  const installCredits = Number(p.installCostPaid ?? 0);
  const rezCredits = card.rezzed ? Number(p.rezCostPaid ?? 0) : 0;
  const agendaPoints = card.rezzed ? Number(p.agendaPointCostPaid ?? 0) : 0;
  return {
    accessedIceInstallation: {
      sourceDefinitionId: Number(p.accessedIceInstallationSourceDefinitionId),
      iceDefinitionId: card.definitionId,
      serverId: p.accessedIceInstallationServerId as Destination,
      rezzed: card.rezzed,
      ...(installCredits || rezCredits || agendaPoints
        ? { additionalCosts: { installCredits, rezCredits, agendaPoints } }
        : {}),
    },
  };
}
