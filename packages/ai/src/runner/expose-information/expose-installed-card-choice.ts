import {
  isRemoteServerId,
  isChoiceSourceOf,
  readChoiceBindings,
} from "@netgrid/shared";
import type { AiDecisionInput } from "@netgrid/shared";
import { reconstructBeliefState } from "../../belief-state";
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
  known: boolean;
  advanced: boolean;
};

export type RunnerExposeInstalledOpportunity = {
  unseenPositions: RunnerExposeInstalledPosition[];
};

function isInstalledCardExposure(source: string): boolean {
  return isChoiceSourceOf(
    source,
    "p3_36.expose_installed_card",
    "p3_36.expose_installed_card_review",
    "p3_36.expose_installed_cards",
    "p3_36.expose_installed_cards_fort_select",
    "p3_36.expose_installed_cards_review",
  );
}

export function selectedRunnerExposeInstalledCardChoiceOptionIds(
  input: AiDecisionInput,
  choice: PendingChoice,
  selectableOptions: PendingChoice["options"],
): string[] | undefined {
  if (
    input.side !== "runner" ||
    choice.kind !== "select_cards" ||
    !isInstalledCardExposure(choice.source)
  ) {
    return undefined;
  }

  const knownPositions = observedPositions(input);
  const ranked = selectableOptions
    .flatMap((option, order) => {
      const position = optionPosition(input, option, knownPositions);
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
  const knownPositions = observedPositions(input);
  const positions = input.playerView.servers.flatMap((server) => [
    ...server.ice.map((_, index) =>
      positionFor(server, "ice", index, knownPositions),
    ),
    ...server.root.map((_, index) =>
      positionFor(server, "root", index, knownPositions),
    ),
  ]);
  return {
    unseenPositions: positions.filter((position) => !position.known),
  };
}

function optionPosition(
  input: AiDecisionInput,
  option: ChoiceOption,
  knownPositions: ReadonlySet<string>,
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
      return positionFor(server, area, index, knownPositions);
    }
  }
  return undefined;
}

function positionFor(
  server: Server,
  area: InstalledArea,
  index: number,
  knownPositions: ReadonlySet<string>,
): RunnerExposeInstalledPosition {
  const card = server[area][index]!;
  return {
    serverId: server.id,
    area,
    index,
    known:
      card.rezzed === true ||
      Boolean(card.known && card.definitionId) ||
      knownPositions.has(`${server.id}:${area}:${index}`),
    advanced: (card.advancementCounters ?? 0) > 0,
  };
}

function exposePositionScore(position: RunnerExposeInstalledPosition): number {
  if (position.known) return -10_000;
  let score = 50;
  if (isRemoteServerId(position.serverId) && position.area === "root")
    score += 1_000;
  else if (isRemoteServerId(position.serverId) && position.area === "ice")
    score += 550;
  else if (position.area === "ice") score += 250;
  else score += 100;
  if (position.advanced) score += 300;
  return score;
}

function observedPositions(input: AiDecisionInput): ReadonlySet<string> {
  const positions =
    reconstructBeliefState(input).knownPositionMemory ?? [];
  return new Set(positions.map((entry) => `${entry.zone}:${entry.positionKey}`));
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
  const fortSelect = readChoiceBindings(
    choice.source,
    "p3_36.expose_installed_cards_fort_select",
  );
  if (choice.kind === "select_option" && fortSelect) {
    const maximum = fortSelect.max;
    if (maximum === undefined) return fail();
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
