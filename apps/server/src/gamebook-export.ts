import { spectatorEvent } from "./spectator-view";
import { projectEngineEventToPublicEvent } from "./event-projection";
import { CARD_DEFINITIONS_BY_ID } from "@netgrid/engine";
import {
  isCardDefinitionId,
  isRemoteServerId,
  type ApiMatchResultSnapshot,
  type GameEvent,
  type GameState,
  type Side,
} from "@netgrid/shared";
import {
  gamebookMessages,
  type GamebookLocale,
  type GamebookMessages,
} from "./gamebook-localization";
import { handFor, sideValue, stringValue } from "./match-state-readers";
import {
  INITIAL_STATE_SNAPSHOT_ID,
  preActionStateSnapshotId,
  type StateSnapshotId,
} from "./state-snapshot-id";

type GamebookInput = {
  publicOnly?: boolean;
  gameState: GameState;
  stateSnapshots: readonly {
    snapshotId: StateSnapshotId;
    stateVersion: number;
    gameState: GameState;
  }[];
  participantNames: Record<Side, string>;
  result: ApiMatchResultSnapshot | undefined;
};

export function renderGamebook(
  record: GamebookInput,
  locale: GamebookLocale,
): string {
  const messages = gamebookMessages(locale);
  const lines = [`# ${messages.title}`, ""];
  const { result, participantNames } = record;
  lines.push(
    `## ${messages.participantsHeading}`,
    "",
    `**${messages.side("runner")}:** ${participantNames.runner}`,
    `**${messages.side("corp")}:** ${participantNames.corp}`,
    "",
  );
  const initial = record.stateSnapshots.find(
    (snapshot) => snapshot.snapshotId === INITIAL_STATE_SNAPSHOT_ID,
  )?.gameState;
  if (initial && !record.publicOnly) {
    lines.push(`## ${messages.setupHeading}`, "");
    lines.push(
      `**${messages.side("corp")} – ${messages.openingHand}:** ${cardNames(initial, initial.corp.hq).join(", ")}`,
      "",
    );
    lines.push(
      `**${messages.side("runner")} – ${messages.firstOpeningHand}:** ${cardNames(initial, initial.runner.grip).join(", ")}`,
      "",
    );
  }
  const turns: Record<Side, number> = { corp: 0, runner: 0 };
  let activeSide: Side | undefined;
  for (const original of record.gameState.eventLog) {
    // Public text must never resolve titles from a private action or a snapshot.
    const event = record.publicOnly ? publicGamebookEvent(original) : original;
    const payload = event.publicPayload;
    const side = sideValue(payload.actor);
    if (!side) continue;
    const before = gamebookStateBefore(record, event);
    const after = record.publicOnly
      ? undefined
      : gamebookStateAfter(record, event);
    if (
      event.type === "resolve_choice" &&
      gamebookRecordValue(payload, "setupStep")
    ) {
      const decision = stringValue(payload.setupDecision);
      if (decision === "mulligan" && after) {
        lines.push(
          messages.mulligan(side),
          "",
          `**${messages.side(side)} – ${messages.newOpeningHand}:** ${cardNames(after, handFor(after, side)).join(", ")}`,
          "",
        );
      } else if (decision === "keep") {
        lines.push(messages.keepsOpeningHand(side), "");
      }
      continue;
    }
    const actionStart = gamebookNumberValue(payload.turnActionOrdinalStart);
    const actionEnd = gamebookNumberValue(payload.turnActionOrdinalEnd);
    const startsTurn =
      activeSide === undefined ||
      (side !== activeSide &&
        (event.type === "mandatory_draw" || actionStart === 1));
    if (startsTurn) {
      activeSide = side;
      turns[side] += 1;
      if (before) {
        lines.push(
          `## ${messages.turnHeading(side, turns[side])}`,
          "",
          ...(record.publicOnly
            ? []
            : [
                `**${messages.handAtTurnStart}:** ${cardNames(before, handFor(before, side)).join(", ")}`,
              ]),
          gamebookCredits(before, messages),
          "",
        );
      }
    }
    if (actionStart !== undefined) {
      const actionLabel = messages.actionLabel(actionStart, actionEnd);
      lines.push(
        `### ${actionLabel} – ${gamebookActionTitle(event, messages, record.publicOnly ? undefined : before)}`,
        "",
      );
    }
    const description = gamebookEventDescription(
      event,
      messages,
      record.publicOnly ? undefined : before,
      after,
      activeSide,
    );
    if (description) lines.push(description, "");
  }
  if (result) {
    lines.push(
      `## ${messages.finalResultHeading}`,
      "",
      `**${messages.winnerField}:** ${gamebookWinnerLabel(result.winner, result, messages)}`,
      `**${messages.finalScoreField}:** ${messages.finalScore(result.runner.agendaPoints, result.corp.agendaPoints)}`,
      `**${messages.endedByField}:** ${messages.resultReason(result.reason)}`,
      gamebookCredits(record.gameState, messages),
      "",
    );
  }
  return `${lines.join("\n")}\n`;
}

function publicGamebookEvent(event: GameEvent): GameEvent {
  const { privatePayload: _private, ...fields } = event;
  return {
    ...fields,
    publicPayload: spectatorEvent(projectEngineEventToPublicEvent(event))
      .publicPayload,
  };
}

function cardNames(state: GameState, ids: readonly string[]): string[] {
  return ids.map((id) => {
    const definitionId = state.cardInstances[id]?.definitionId;
    return definitionId
      ? (CARD_DEFINITIONS_BY_ID[definitionId]?.title ?? String(definitionId))
      : id;
  });
}

function gamebookStateBefore(
  record: GamebookInput,
  event: GameEvent,
): GameState | undefined {
  const snapshotId =
    event.stateVersionAfter === 0
      ? INITIAL_STATE_SNAPSHOT_ID
      : preActionStateSnapshotId(event.stateVersionAfter);
  return (
    record.stateSnapshots.find((snapshot) => snapshot.snapshotId === snapshotId)
      ?.gameState ??
    record.stateSnapshots.find(
      (snapshot) => snapshot.stateVersion === event.stateVersionBefore,
    )?.gameState
  );
}

function gamebookStateAfter(
  record: GamebookInput,
  event: GameEvent,
): GameState | undefined {
  return (
    record.stateSnapshots.find(
      (snapshot) =>
        snapshot.snapshotId ===
        preActionStateSnapshotId(event.stateVersionAfter + 1),
    )?.gameState ??
    (record.gameState.stateVersion === event.stateVersionAfter
      ? record.gameState
      : undefined)
  );
}

function gamebookCredits(state: GameState, messages: GamebookMessages): string {
  return messages.credits(state.runner.credits, state.corp.credits);
}

function gamebookWinnerLabel(
  winner: Side | "draw",
  result: ApiMatchResultSnapshot,
  messages: GamebookMessages,
): string {
  if (winner === "draw") return messages.winner("draw");
  const player = winner === "runner" ? result.runner : result.corp;
  return messages.winner(winner, player.displayName);
}

function gamebookActionTitle(
  event: GameEvent,
  messages: GamebookMessages,
  before?: GameState,
): string {
  const title = cardTitleForEvent(event, before);
  if (event.type === "start_run")
    return messages.runAction(
      stringValue(event.publicPayload.serverLabel) ?? messages.unknownServer,
    );
  if (title) {
    if (event.type === "install_card") return messages.installAction(title);
    if (event.type === "play_event" || event.type === "play_operation")
      return messages.playAction(title);
    if (event.type === "rez_card" || event.type === "rez_ice")
      return messages.rezAction(title);
    return title;
  }
  return messages.unknownAction(event.type);
}

function gamebookEventDescription(
  event: GameEvent,
  messages: GamebookMessages,
  before?: GameState,
  after?: GameState,
  turnSide?: Side,
): string | undefined {
  const side = sideValue(event.publicPayload.actor);
  if (!side) return undefined;
  const actor = messages.actorPrefix(side, side === turnSide);
  const title = cardTitleForEvent(event, before);
  const creditStatus = after ? ` ${gamebookCredits(after, messages)}` : "";
  if (event.type === "mandatory_draw" || event.type === "draw_card") {
    const drawn = before && after ? addedCards(before, after, side) : [];
    return `${messages.draws(actor, drawn)}${creditStatus}`;
  }
  if (event.type === "install_card") {
    const server =
      stringValue(event.publicPayload.serverLabel) ??
      serverForEvent(event, messages);
    const placement = stringValue(event.publicPayload.installPlacement);
    const position =
      title && after
        ? installedPosition(after, title, placement, messages)
        : undefined;
    return `${messages.installs(actor, title ?? messages.unknownCard, server, position)}${creditStatus}`;
  }
  if (event.type === "play_event" || event.type === "play_operation") {
    const effects = resolvedEffectText(event.publicPayload, messages);
    return `${messages.plays(actor, title ?? messages.unknownCard, effects)}${creditStatus}`;
  }
  if (event.type === "start_run")
    return `${messages.startsRun(actor, stringValue(event.publicPayload.serverLabel) ?? messages.unknownServer)}${creditStatus}`;
  if (event.type === "access_card")
    return `${messages.accesses(actor, title ?? messages.unknownCard)}${creditStatus}`;
  if (event.type === "end_turn")
    return `${messages.endsTurn(actor)}${creditStatus}`;
  if (event.type === "advance_card") {
    const advanced = before && after ? advancedCard(before, after) : undefined;
    return `${messages.advances(actor, advanced?.count ?? 1, advanced?.title ?? title ?? messages.unknownCard)}${creditStatus}`;
  }
  if (event.type === "score_agenda")
    return `${messages.scores(actor, title ?? messages.unknownAgenda)}${creditStatus}`;
  return `${messages.unknownEvent(actor, event.type)}${creditStatus}`;
}

function cardTitleForEvent(
  event: GameEvent,
  before?: GameState,
): string | undefined {
  const direct = stringValue(event.publicPayload.title);
  if (direct) return direct;
  const definitionId = event.publicPayload.cardDefinitionId;
  if (isCardDefinitionId(definitionId))
    return CARD_DEFINITIONS_BY_ID[definitionId]?.title;
  const side = sideValue(event.publicPayload.actor);
  const privatePayload = side ? event.privatePayload?.[side] : undefined;
  const source =
    privatePayload && gamebookRecordValue(privatePayload, "legalAction")
      ? stringValue(
          (privatePayload.legalAction as Record<string, unknown>).source,
        )
      : undefined;
  const sourceDefinitionId =
    source && before?.cardInstances[source]?.definitionId;
  return sourceDefinitionId
    ? CARD_DEFINITIONS_BY_ID[sourceDefinitionId]?.title
    : undefined;
}

function serverForEvent(
  event: GameEvent,
  messages: GamebookMessages,
): string | undefined {
  const side = sideValue(event.publicPayload.actor);
  const privatePayload = side ? event.privatePayload?.[side] : undefined;
  const payload =
    privatePayload && gamebookRecordValue(privatePayload, "legalAction")
      ? (privatePayload.legalAction as Record<string, unknown>).payload
      : undefined;
  const serverId =
    payload && gamebookRecordValue(payload, "serverId")
      ? stringValue((payload as Record<string, unknown>).serverId)
      : undefined;
  if (!serverId) return undefined;
  if (serverId === "new_remote") return messages.newRemote;
  if (serverId === "rd") return "R&D";
  if (serverId === "hq") return "HQ";
  if (serverId === "archives") return "Archives";
  return isRemoteServerId(serverId) ? `Remote ${serverId.slice(1)}` : serverId;
}

function installedPosition(
  state: GameState,
  title: string,
  placement?: string,
  messages?: GamebookMessages,
): string | undefined {
  const candidate = Object.entries(state.cardInstances).find(
    ([, card]) =>
      CARD_DEFINITIONS_BY_ID[card.definitionId]?.title === title &&
      (card.zone.zone === "serverIce" || card.zone.zone === "serverRoot"),
  );
  if (!candidate) return undefined;
  const zone = candidate[1].zone;
  if (zone.zone !== "serverIce" && zone.zone !== "serverRoot") return undefined;
  const serverState = state.corp.servers.find(
    (item) => item.id === zone.serverId,
  );
  if (!serverState) return undefined;
  if (placement === "ice")
    return messages?.icePosition(serverState.ice.indexOf(candidate[0]) + 1);
  return messages?.remoteArea;
}

function advancedCard(
  before: GameState,
  after: GameState,
): { title: string; count: number } | undefined {
  for (const [instanceId, afterCard] of Object.entries(after.cardInstances)) {
    const beforeCard = before.cardInstances[instanceId];
    if (
      !beforeCard ||
      afterCard.advancementCounters <= beforeCard.advancementCounters
    )
      continue;
    return {
      title:
        CARD_DEFINITIONS_BY_ID[afterCard.definitionId]?.title ?? "eine Karte",
      count: afterCard.advancementCounters - beforeCard.advancementCounters,
    };
  }
  return undefined;
}

function addedCards(before: GameState, after: GameState, side: Side): string[] {
  const beforeHand = new Set(handFor(before, side));
  return cardNames(
    after,
    handFor(after, side).filter((id) => !beforeHand.has(id)),
  );
}

function resolvedEffectText(
  payload: Record<string, unknown>,
  messages: GamebookMessages,
): string | undefined {
  const gained = gamebookNumberValue(payload.gainedCredits);
  return gained !== undefined
    ? messages.gainsCredits(sideValue(payload.actor) ?? "corp", gained)
    : undefined;
}

function gamebookRecordValue(
  value: unknown,
  key: string,
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    key in value
  );
}

function gamebookNumberValue(value: unknown): number | undefined {
  return typeof value === "number" ? value : undefined;
}
