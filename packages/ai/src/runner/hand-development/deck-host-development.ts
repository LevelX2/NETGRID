import {
  DECK_HOST_SWITCH_CHOICE,
  type AiDecisionInput,
  type LegalAction,
  type VisibleCard,
} from "@netgrid/shared";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import {
  exactCurrentChoiceAction,
  unresolvedChoiceFailure,
  type PendingChoice,
  type PendingChoiceOptions,
} from "../../runtime/plan-bound-choice-contract";
import type { RunnerDevelopmentSignal } from "./development-types";

type Destination = {
  id: string;
  kind: "restore_parked_deck" | "install_new_hosted_deck";
  credits: number;
  points: number;
  memory: number;
};

function ownedDestinations(input: AiDecisionInput, current?: string) {
  const hand = input.playerView.own.gripOrHq;
  const parked = input.playerView.specialZones?.setAside ?? [];
  const existing = (input.playerView.own.rig ?? []).filter(
    ({ instanceId }) => instanceId === current,
  );
  return [...hand, ...parked, ...existing].filter(({ known }) => known);
}

function utility(
  input: AiDecisionInput,
  card: VisibleCard,
  current: VisibleCard | undefined,
  memory: number,
  credits: number,
  points: number,
) {
  const { own, opponent } = input.playerView;
  const currentMemory = current?.memoryLimitBonus ?? 0;
  const netFutureMemory =
    (own.memoryLimit ?? 0) - (own.memoryUsed ?? 0) + memory - currentMemory;
  const spareBefore = (own.memoryLimit ?? 0) - (own.memoryUsed ?? 0);
  const needsMemory = own.gripOrHq.some(
    (c) =>
      c.type === "program" &&
      (c.memoryCost ?? 0) > Math.max(0, spareBefore) &&
      (c.memoryCost ?? 0) <= netFutureMemory,
  );
  const hint =
    card.definitionId === undefined
      ? undefined
      : AI_HINTS_BY_CARD.get(card.definitionId);
  const currentHint =
    current?.definitionId === undefined
      ? undefined
      : AI_HINTS_BY_CARD.get(current.definitionId);
  const protection = (signals: readonly string[] | undefined) =>
    Number(signals?.includes("defense.tag_prevention")) *
      (opponent.credits <= 2 ? 110 : 20) +
    Number(signals?.includes("defense.net_damage_prevention")) *
      (own.gripOrHq.length < 3 &&
      own.rig?.some((c) => c.subtypes?.includes("connection"))
        ? 100
        : 15);
  return (
    (needsMemory ? 256 : 16) * Math.max(0, memory - currentMemory) -
    600 * Math.max(0, -netFutureMemory) +
    protection(hint?.functionSignals) -
    protection(currentHint?.functionSignals) -
    (credits * 22 + points * 220)
  );
}

function parseDestinations(action: LegalAction): Destination[] {
  if (typeof action.payload?.deckHostSwitchPreview !== "string") return [];
  const unknown: unknown = JSON.parse(action.payload.deckHostSwitchPreview);
  if (!Array.isArray(unknown)) return [];
  return (unknown as Destination[]).filter(
    (o) =>
      typeof o?.id === "string" &&
      ["restore_parked_deck", "install_new_hosted_deck"].includes(o.kind) &&
      [o.credits, o.points, o.memory].every(
        (n) => Number.isSafeInteger(n) && n >= 0,
      ),
  );
}

export function runnerDeckHostDevelopments(
  input: AiDecisionInput,
): RunnerDevelopmentSignal[] {
  if (input.side !== "runner") return [];
  return input.legalActions.flatMap((action) => {
    if (
      action.type !== "activated_card_ability" ||
      action.payload?.cardImplementationEffectKind !==
        "park_and_switch_hosted_deck"
    )
      return [];
    const ownRig = input.playerView.own.rig ?? [];
    const host = ownRig.find(
      (c) =>
        c.known &&
        c.instanceId === action.source &&
        c.deckHost?.activeDeckCount === 1,
    );
    const current = ownRig.find(
      (c) =>
        c.known &&
        c.hostedOn === action.source &&
        c.instanceId === action.payload?.deckHostParkedCandidateId,
    );
    if (!host?.definitionId || !current) return [];
    const legalDestinations = ownedDestinations(input, current.instanceId);
    const positive = Math.max(
      0,
      ...parseDestinations(action).flatMap((dest) => {
        const target = legalDestinations.find(
          (c) => c.instanceId === dest.id && c.subtypes?.includes("deck"),
        );
        return target && target.instanceId !== current.instanceId
          ? [
              utility(
                input,
                target,
                current,
                dest.memory,
                dest.credits,
                dest.points,
              ),
            ]
          : [];
      }),
    );
    const advance = positive >= 82 && input.playerView.own.clicks >= 2;
    return [
      {
        developmentId: `deck_host_switch:${action.actionId}`,
        definitionId: host.definitionId,
        targetKind: "capability",
        phase: "execute",
        purposeCode: "activate_better_legal_hosted_deck",
        assignedDomainPlanIds: [],
        duplicateAlreadyInstalled: false,
        affordableOrSupportable: advance,
        semanticActionTypes: ["card_ability.trigger"],
        actionIds: [action.actionId],
        priorityClass: positive >= 256 && advance ? "P3" : advance ? "P4" : "P6",
        value: advance ? (positive >= 256 ? 520 : 200) + positive : -1,
        evidenceCode: advance
          ? "deck_host_engine_quoted_upgrade"
          : "deck_host_no_useful_current_switch",
      } satisfies RunnerDevelopmentSignal,
    ];
  });
}

export function selectedRunnerDeckHostSwitch(
  input: AiDecisionInput,
  action: LegalAction,
  choice: PendingChoice,
  options: PendingChoiceOptions,
) {
  if (
    input.side !== "runner" ||
    choice.source !== DECK_HOST_SWITCH_CHOICE ||
    exactCurrentChoiceAction(input, choice) !== action
  )
    throw unresolvedChoiceFailure(
      input,
      action,
      "Use the current Runner-only Deck Host choices.",
    );
  const currentOptions = ownedDestinations(input);
  const ranked = options
    .flatMap((option) => {
      const m = option.metadata;
      const target = currentOptions.find(
        (c) =>
          c.instanceId === m?.targetCardInstanceId &&
          c.definitionId === m.targetDefinitionId,
      );
      if (
        !target ||
        !m ||
        typeof m.deckHostNewMemoryBonus !== "number" ||
        typeof m.creditCost !== "number"
      )
        return [];
      return [
        {
          option,
          value: utility(
            input,
            target,
            undefined,
            m.deckHostNewMemoryBonus,
            m.creditCost,
            m.deckHostInstallAgendaPointCost ?? 0,
          ),
        },
      ];
    })
    .sort(
      (a, b) =>
        b.value - a.value ||
        Number(b.option.id.startsWith("restore:")) -
          Number(a.option.id.startsWith("restore:")) ||
        a.option.id.localeCompare(b.option.id),
    );
  if (!ranked.length)
    throw unresolvedChoiceFailure(
      input,
      action,
      "A paid Deck Host switch must restore or install an offered Deck.",
    );
  return [ranked[0]!.option.id];
}
