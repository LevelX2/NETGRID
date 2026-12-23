import { quoteCorpRootInstallRezCredits } from "../../payment/corp-rez-cost";
import {
  bindChoiceSource,
  type CardInstanceId,
  type ChoiceOption,
  type CorpServer,
  type LegalAction,
  type PlayerAction,
  type ServerId,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../../card-implementations/registry";
import { selectedChoiceIds } from "../../choices/choice-validation";
import { canInstallCorpIceInServer } from "../../install/corp-ice-install-restrictions";
import {
  finalizeCorpIceInstallAfterExternalPayment,
  installCorpRootCardFromEffect,
  type InstallCardHost,
} from "../../install/install-card";
import { drawCorpCards } from "../../state/draw-random";
import { corpNewDataFortCreationLocked } from "../../turn/corp-data-fort-lock";

export type ScoreDrawOrInstallHost = {
  install: InstallCardHost;
  action: LegalAction;
  player?: PlayerAction;
  iceInstallCost: (cardId: CardInstanceId, server: CorpServer) => number;
};

type InstallOffer = {
  option: ChoiceOption;
  cardId: CardInstanceId;
  serverId: ServerId;
  credits: number;
  replacedRootCardId?: CardInstanceId;
};

const CHOICE_KIND = "scored_agenda.draw_or_install";

function profile(host: ScoreDrawOrInstallHost, source: CardInstanceId) {
  const { state, cards } = host.install;
  const definition = cards.definitionFor(source);
  const effect = cardImplementationForDefinitionId(definition.id)?.scoredAgenda;
  if (
    !state.corp.scoreArea.includes(source) ||
    effect?.kind !== "score_draw_or_install_hq_non_agenda" ||
    !Number.isSafeInteger(effect.drawCount) ||
    effect.drawCount < 1
  )
    throw Error("score_draw_or_install_source_invalid");
  return { definition, effect };
}

/** Enumerates normal placement, replacement, uniqueness and payment rules without
 * granting a click or temporarily entering the main-action window. */
function installOffers(host: ScoreDrawOrInstallHost): InstallOffer[] {
  const { state, cards, servers } = host.install;
  const destinations: Array<{ serverId: ServerId; server: CorpServer }> =
    state.corp.servers
      .filter(
        (s) => s.kind !== "remote" || s.ice.length > 0 || s.root.length > 0,
      )
      .map((server) => ({ serverId: server.id, server }));
  if (!corpNewDataFortCreationLocked(state))
    destinations.push({
      serverId: "new_remote",
      server: {
        id: "r0",
        kind: "remote",
        label: "Neues Datenfort",
        root: [],
        ice: [],
      },
    });
  const result: InstallOffer[] = [];
  for (const cardId of [...state.corp.hq].sort()) {
    const definition = cards.definitionFor(cardId);
    if (!["ice", "asset", "upgrade"].includes(definition.type)) continue;
    for (const { serverId, server } of destinations) {
      const ice = definition.type === "ice";
      if (ice && !canInstallCorpIceInServer(definition, server)) continue;
      const credits = ice
        ? serverId === "new_remote"
          ? 0
          : host.iceInstallCost(cardId, server)
        : servers.rootInstallRezzesOnInstall(definition)
          ? quoteCorpRootInstallRezCredits(state, cardId, serverId)
          : 0;
      if (!Number.isSafeInteger(credits) || credits < 0)
        throw Error("score_draw_or_install_price_invalid");
      if (credits > state.corp.credits) continue;
      const full =
        definition.type === "asset" &&
        server.kind === "remote" &&
        servers.corpRootMainCardIdsInServer(server).length >=
          servers.corpRootAgendaOrNodeCapacityInServer(server);
      const replacements = full
        ? servers.corpRootAssetIdsInServer(server)
        : [undefined];
      for (const replacedRootCardId of replacements) {
        if (
          !ice &&
          !servers.canInstallCorpRootCardInServer(
            definition,
            server,
            replacedRootCardId,
          )
        )
          continue;
        result.push({
          cardId,
          serverId,
          credits,
          ...(replacedRootCardId ? { replacedRootCardId } : {}),
          option: {
            id: `install:${cardId}:${serverId}:${replacedRootCardId ?? ""}`,
            value: cardId,
            label: `${definition.title} → ${server.label} (${credits} Credits)`,
            publicLabel: "Karte aus HQ installieren",
            metadata: {
              sourceCardInstanceId: cardId,
              cardTitle: definition.title,
              targetServerId: serverId,
              creditCost: credits,
              optionKind: "install",
              ...(replacedRootCardId
                ? {
                    secondaryAmount:
                      server.root.indexOf(replacedRootCardId) + 1,
                  }
                : {}),
            },
          },
        });
      }
    }
  }
  return result;
}

function publicResult(
  host: ScoreDrawOrInstallHost,
  source: CardInstanceId,
  status: string,
) {
  host.action.payload = {
    ...host.action.payload,
    hiddenZoneBarrier: true,
    hiddenZoneAction: "score_draw_or_install",
    scoreBuildSourceDefinitionId: host.install.cards.definitionFor(source).id,
    scoreBuildStatus: status,
  };
}

export function startScoreDrawOrInstall(
  host: ScoreDrawOrInstallHost,
  source: CardInstanceId,
): void {
  const { state } = host.install;
  const { definition, effect } = profile(host, source);
  if (state.pendingChoice) throw Error("score_draw_or_install_window_occupied");
  state.pendingChoice = {
    choiceId: `score_build_${source}_${state.stateVersion + 1}`,
    source: bindChoiceSource(CHOICE_KIND, { sourceCardId: source }),
    sourceCardInstanceId: source,
    sourceCardDefinitionId: definition.id,
    side: "corp",
    presentationKey: "corp_score_draw_or_install",
    prompt: "Karten ziehen oder eine Nicht-Agenda aus HQ installieren.",
    kind: "select_option",
    options: [
      {
        id: "draw",
        value: "draw",
        label: `${effect.drawCount} Karten ziehen`,
        publicLabel: "Karten ziehen",
        metadata: { optionKind: "draw", amount: effect.drawCount },
      },
      ...installOffers(host).map((o) => o.option),
    ],
    minSelections: 1,
    maxSelections: 1,
    stateVersion: state.stateVersion + 1,
    visibility: "hidden_info_barrier",
  };
  publicResult(host, source, "choice");
  host.action.payload!.scoreBuildDrawCount = effect.drawCount;
}

export function resolveScoreDrawOrInstall(host: ScoreDrawOrInstallHost): void {
  const { state } = host.install;
  const choice = state.pendingChoice;
  const source = choice?.sourceCardInstanceId;
  if (
    !choice ||
    !source ||
    choice.source !== bindChoiceSource(CHOICE_KIND, { sourceCardId: source }) ||
    choice.side !== "corp" ||
    host.action.side !== "corp" ||
    choice.stateVersion !== state.stateVersion
  )
    throw Error("score_draw_or_install_choice_invalid");
  const { definition, effect } = profile(host, source);
  const ids = selectedChoiceIds(host.player?.selectedChoices);
  if (ids.length !== 1 || choice.sourceCardDefinitionId !== definition.id)
    throw Error("score_draw_or_install_selection_invalid");
  const selected = choice.options.find((o) => o.id === ids[0]);
  if (!selected) throw Error("score_draw_or_install_option_missing");
  if (selected.id === "draw") {
    if (
      selected.value !== "draw" ||
      selected.metadata?.amount !== effect.drawCount
    )
      throw Error("score_draw_or_install_draw_drift");
    delete state.pendingChoice;
    const before = state.corp.hq.length;
    drawCorpCards(state, effect.drawCount);
    publicResult(host, source, state.pendingCorpDraw ? "drawing" : "drawn");
    host.action.payload!.scoreBuildDrawCount = state.corp.hq.length - before;
    return;
  }
  const offer = installOffers(host).find((o) => o.option.id === selected.id);
  if (!offer || JSON.stringify(offer.option) !== JSON.stringify(selected))
    throw Error("score_draw_or_install_offer_drift");
  delete state.pendingChoice;
  host.action.payload = {
    ...host.action.payload,
    ...(offer.replacedRootCardId
      ? { replacedRootCardId: offer.replacedRootCardId }
      : {}),
  };
  const card = host.install.cards.definitionFor(offer.cardId);
  let installedServer: Pick<CorpServer, "id" | "label">;
  if (card.type === "ice") {
    const server =
      offer.serverId === "new_remote"
        ? host.install.servers.createRemote()
        : host.install.servers.mustServer(offer.serverId);
    host.install.payment.spendCredits("corp", offer.credits);
    finalizeCorpIceInstallAfterExternalPayment(
      host.install,
      offer.cardId,
      server,
      host.action,
    );
    installedServer = server;
  } else {
    installedServer = installCorpRootCardFromEffect(
      host.install,
      host.action,
      offer.cardId,
      offer.serverId,
    );
  }
  publicResult(host, source, "installed");
  host.action.payload!.scoreBuildCreditsPaid = offer.credits;
  host.action.payload!.scoreBuildServerId = installedServer.id;
  host.action.payload!.scoreBuildPlacement =
    card.type === "ice" ? "ice" : "root";
}
