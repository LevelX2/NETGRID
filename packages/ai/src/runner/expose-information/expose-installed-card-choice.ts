import { isRemoteServerId } from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import { PlanResolutionFailure } from "../../plans/plan-resolution-failure";

type PendingChoice = NonNullable<
  AiDecisionInput["playerView"]["pendingChoice"]
>;
type ChoiceOption = PendingChoice["options"][number];
type Server = AiDecisionInput["playerView"]["servers"][number];
type InstalledArea = "ice" | "root";

export type RunnerExposeInstalledPosition = {
  serverId: string;
  area: InstalledArea;
  index: number;
  hidden: boolean;
  advanced: boolean;
  exactExposed: boolean;
  legacyServerExposed: boolean;
};

export type RunnerExposeInstalledOpportunity = {
  positions: RunnerExposeInstalledPosition[];
  unseenPositions: RunnerExposeInstalledPosition[];
};

export function selectedRunnerExposeInstalledCardChoiceOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: PendingChoice["options"],
): string[] | undefined {
  if (
    input.side !== "runner" ||
    choice.kind !== "select_cards" ||
    !choice.source.includes("expose_installed_card")
  ) {
    return undefined;
  }

  const history = exposeHistory(input);
  const ranked = selectableOptions
    .flatMap((option, order) => {
      const position = optionPosition(input, option, history);
      return position
        ? [{ option, order, score: exposePositionScore(position) }]
        : [];
    })
    .sort(
      (left, right) => right.score - left.score || left.order - right.order,
    );
  const selectionCount = Math.min(
    choice.maxSelections,
    Math.max(
      choice.minSelections,
      ranked.filter((entry) => entry.score > 0).length,
    ),
  );
  if (
    ranked.length !== selectableOptions.length ||
    ranked.length < selectionCount
  ) {
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((action) => action.type),
      owner: "continuation",
      removalCondition:
        "Bind selectable exposure targets to current side-safe installed positions.",
    });
  }
  return ranked.slice(0, selectionCount).map((entry) => entry.option.id);
}

export function runnerExposeInstalledOpportunity(
  input: AiDecisionInput,
): RunnerExposeInstalledOpportunity {
  const history = exposeHistory(input);
  const positions = input.playerView.servers.flatMap((server) => [
    ...installedPositions(server, "ice", history),
    ...installedPositions(server, "root", history),
  ]);
  return {
    positions,
    unseenPositions: positions.filter((position) => !position.exactExposed),
  };
}

function optionPosition(
  input: AiDecisionInput,
  option: ChoiceOption,
  history: ExposeHistory,
): RunnerExposeInstalledPosition | undefined {
  const visibleIds = new Set(
    option.card
      ? [option.card.instanceId]
      : [
          option.id.startsWith("card_")
            ? option.id.slice("card_".length)
            : option.id,
          ...(typeof option.value === "string" ? [option.value] : []),
        ],
  );
  for (const server of input.playerView.servers) {
    for (const area of ["ice", "root"] as const) {
      const index = server[area].findIndex((card) =>
        visibleIds.has(card.instanceId),
      );
      if (index < 0) continue;
      return positionFor(server, area, index, history);
    }
  }
  return undefined;
}

function installedPositions(
  server: Server,
  area: InstalledArea,
  history: ExposeHistory,
): RunnerExposeInstalledPosition[] {
  return server[area].flatMap((card, index) => {
    if (card.rezzed === true || (card.known && card.definitionId)) return [];
    return [positionFor(server, area, index, history)];
  });
}

function positionFor(
  server: Server,
  area: InstalledArea,
  index: number,
  history: ExposeHistory,
): RunnerExposeInstalledPosition {
  const card = server[area][index]!;
  const key = positionKey(server.id, area, index);
  return {
    serverId: server.id,
    area,
    index,
    hidden: !card.known || !card.definitionId,
    advanced: (card.advancementCounters ?? 0) > 0,
    exactExposed: history.exactPositions.has(key),
    legacyServerExposed: history.legacyServers.has(server.id),
  };
}

function exposePositionScore(position: RunnerExposeInstalledPosition): number {
  if (!position.hidden || position.exactExposed) return -10_000;
  let score = 0;
  if (isRemoteServerId(position.serverId) && position.area === "root")
    score += 1_000;
  else if (isRemoteServerId(position.serverId) && position.area === "ice")
    score += 550;
  else if (position.area === "ice") score += 250;
  else score += 100;
  if (position.advanced) score += 300;
  if (position.hidden) score += 50;
  if (position.legacyServerExposed) score -= 120;
  if (position.exactExposed) score -= 10_000;
  return score;
}

type ExposeHistory = {
  exactPositions: Set<string>;
  legacyServers: Set<string>;
};

function exposeHistory(input: AiDecisionInput): ExposeHistory {
  const exactPositions = new Set<string>();
  const legacyServers = new Set<string>();
  const eventsById = new Map(
    [...(input.playerView.publicEvents ?? []), ...(input.eventTail ?? [])].map(
      (event) => [event.eventId, event] as const,
    ),
  );
  const events = [...eventsById.values()].sort(
    (left, right) =>
      left.stateVersionAfter - right.stateVersionAfter ||
      left.eventId - right.eventId,
  );
  for (const event of events) {
    const exposedServerIds = commaSeparatedValues(
      event.publicPayload.exposedServerIds,
    );
    const exposedPositionKeys = commaSeparatedValues(
      event.publicPayload.exposedPositionKeys,
    );
    if (
      exposedServerIds.length > 0 &&
      exposedServerIds.length === exposedPositionKeys.length
    ) {
      for (let index = 0; index < exposedServerIds.length; index += 1) {
        const serverId = exposedServerIds[index];
        const position = exposedPositionKeys[index];
        if (serverId && /^(ice|root):\d+$/.test(position ?? "")) {
          exactPositions.add(`${serverId}:${position}`);
        }
      }
      continue;
    }
    const serverId = stringValue(event.publicPayload.exposedServerId);
    if (serverId) {
      const area = stringValue(event.publicPayload.exposedArea);
      const index = numberValue(event.publicPayload.exposedIndex);
      if ((area === "ice" || area === "root") && index !== undefined) {
        exactPositions.add(positionKey(serverId, area, index));
      } else {
        legacyServers.add(serverId);
      }
      continue;
    }
    invalidateExposedPositionsForBoardMutation(exactPositions, event);
  }
  return { exactPositions, legacyServers };
}

function invalidateExposedPositionsForBoardMutation(
  exactPositions: Set<string>,
  event: AiDecisionInput["eventTail"][number],
): void {
  const payload = event.publicPayload;
  if (payload.hiddenZoneAction === "hq_ice_swap_swap") {
    const serverId = stringValue(payload.serverId);
    const index = numberValue(payload.iceIndex);
    if (serverId && index !== undefined)
      exactPositions.delete(positionKey(serverId, "ice", index));
    else if (serverId) forgetExposedArea(exactPositions, serverId, "ice");
    return;
  }
  if (typeof payload.movedIceCount === "number" && payload.movedIceCount > 0) {
    for (const serverId of new Set(
      [payload.serverId, payload.sourceServerId, payload.targetServerId].map(
        stringValue,
      ),
    )) {
      if (serverId) forgetExposedArea(exactPositions, serverId, "ice");
    }
    return;
  }
  const actionType = stringValue(payload.actionType) ?? stringValue(event.type);
  if (
    ![
      "install_card",
      "trash_accessed_card",
      "trash_card",
      "move_card",
      "swap_card",
    ].includes(actionType ?? "")
  ) {
    return;
  }
  const serverId =
    stringValue(event.publicPayload.serverId) ??
    stringValue(event.publicPayload.installedServerId);
  if (!serverId) return;
  const placement =
    stringValue(event.publicPayload.placement) ??
    stringValue(event.publicPayload.installedArea);
  const areas: InstalledArea[] =
    placement === "ice" || placement === "root" ? [placement] : ["ice", "root"];
  for (const area of areas) forgetExposedArea(exactPositions, serverId, area);
}

function forgetExposedArea(
  exactPositions: Set<string>,
  serverId: string,
  area: InstalledArea,
): void {
  const prefix = `${serverId}:${area}:`;
  for (const key of exactPositions) {
    if (key.startsWith(prefix)) exactPositions.delete(key);
  }
}

function positionKey(
  serverId: string,
  area: InstalledArea,
  index: number,
): string {
  return `${serverId}:${area}:${index}`;
}

function stringValue(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function numberValue(value: unknown): number | undefined {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : undefined;
}

function commaSeparatedValues(value: unknown): string[] {
  return typeof value === "string"
    ? value
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => entry.length > 0)
    : [];
}

/** Owner-side selection for the current Engine fort/card matrix. */
export function planRunnerInstalledExposureChoice(
  input: AiDecisionInput,
  choice: PendingChoice,
): string[] {
  const fail = (): never => {
    throw new PlanResolutionFailure("step_target_mismatch", {
      side: input.side,
      stateVersion: input.playerView.stateVersion,
      timingPoint: input.playerView.timingPoint,
      legalActionTypes: input.legalActions.map((a) => a.type),
      owner: "continuation",
      removalCondition:
        "Expose the complete current optional fort/card matrix before the Information owner selects it.",
    });
  };
  const selectable = choice.options.filter((o) => o.selectable !== false);
  if (choice.kind === "select_cards") {
    const selected = selectedRunnerExposeInstalledCardChoiceOptionIds(
      input,
      choice,
      selectable,
    );
    if (selected !== undefined) return selected;
  }
  if (
    choice.kind === "select_option" &&
    choice.source.startsWith("p3_36.expose_installed_cards_fort_select:")
  ) {
    const tokens = choice.source.split(":");
    const maximum = Number(tokens[4]);
    if (!Number.isSafeInteger(maximum) || maximum < 0) return fail();
    const positions = runnerExposeInstalledOpportunity(input).unseenPositions;
    const quoted = selectable
      .filter((o) => o.id !== "fort_none")
      .map((option) => {
        const serverId =
          typeof option.value === "string" ? option.value : undefined;
        if (
          !serverId ||
          option.id !== "fort_" + serverId ||
          !input.playerView.servers.some((s) => s.id === serverId)
        )
          return fail();
        const values = positions
          .filter((p) => p.serverId === serverId)
          .map(exposePositionScore)
          .filter((v) => v > 0)
          .sort((a, b) => b - a)
          .slice(0, maximum);
        return { option, value: values.reduce((a, b) => a + b, 0) };
      })
      .sort(
        (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
      );
    if (quoted[0] && quoted[0].value > 0) return [quoted[0].option.id];
    const decline = selectable.find(
      (o) => o.id === "fort_none" && o.value === "none",
    );
    if (decline) return [decline.id];
  }
  return fail();
}
