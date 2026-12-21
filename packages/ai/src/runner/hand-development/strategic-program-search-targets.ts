import type { RunnerStrategicProgramSearchTarget } from "./search-target-types";
import {
  finiteBreakerDemand,
  needsWorkshopMaterial,
  hasHardwareSale,
} from "./hardware-demand";
import type { AiDecisionInput } from "@netgrid/shared";
import {
  planningCardByDefinitionId,
  planningCardFactsByDefinitionId,
} from "@netgrid/cards/planning";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input-types";
import type { RunnerStrategicIntentProfile } from "../../runner-strategic-intent";
import { rolesForDeckDoctrineCard } from "../../deck-doctrine-card-roles";
import { rolesHaveBreakerRole } from "../../runtime/breaker-role-match";
import { rolesMatch } from "../../role-match";
import { AI_HINTS_BY_CARD } from "../../ai-hints";
import { runnerEffectsProvideNonNoisyBreakerCredits } from "../../runner-canonical-hint-semantics";
function runnerUnrepresentedProgramDevelopmentTargets(
  input: AiDecisionInput,
  cardType: "program" | "hardware",
): number[] | undefined {
  const deckSnapshot = (input as AiDecisionInputWithDeckCapabilities)
    .ownDeckSnapshot;
  if (!deckSnapshot) return undefined;
  const representedDefinitions = new Set(
    [
      ...input.playerView.own.gripOrHq,
      ...(input.playerView.own.rig ?? []),
    ].flatMap((card) => (card.definitionId ? [card.definitionId] : [])),
  );
  const outsideStackByDefinition = new Map<number, Set<string>>();
  const ownUnavailable = [
    ...(input.playerView.specialZones?.setAside ?? []),
    ...(input.playerView.specialZones?.removedFromGame ?? []),
  ].filter((card) => card.owner === "runner");
  for (const card of [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
    ...input.playerView.own.heapOrArchives,
    ...input.playerView.own.scoreArea,
    ...ownUnavailable,
  ]) {
    if (!card.known || !card.definitionId) continue;
    const instances =
      outsideStackByDefinition.get(card.definitionId) ?? new Set<string>();
    instances.add(card.instanceId);
    outsideStackByDefinition.set(card.definitionId, instances);
  }
  return deckSnapshot.cards.flatMap((entry) => {
    const definition = planningCardFactsByDefinitionId(entry.cardId);
    const plausibleStackCopies =
      entry.quantity - (outsideStackByDefinition.get(entry.cardId)?.size ?? 0);
    return definition?.type === cardType &&
      plausibleStackCopies > 0 &&
      !representedDefinitions.has(entry.cardId)
      ? [entry.cardId]
      : [];
  });
}

type HardwarePairBudget = { distinctTitleLimit: number; reserve: number };

export function runnerStrategicProgramSearchTargets(
  input: AiDecisionInput,
  strategicIntent: RunnerStrategicIntentProfile,
  cardType: "program" | "hardware" = "program",
  searchCost = 0,
  pairBudget?: HardwarePairBudget,
): RunnerStrategicProgramSearchTarget[] | undefined {
  const unrepresented = runnerUnrepresentedProgramDevelopmentTargets(
    input,
    cardType,
  );
  if (!unrepresented) return undefined;
  const strategicState = (input as AiDecisionInputWithDeckCapabilities)
    .ownStrategicIntentState;
  const preferredCentral =
    strategicState?.targetVector.kind === "central" &&
    (strategicState.targetVector.targetId === "rd" ||
      strategicState.targetVector.targetId === "hq")
      ? strategicState.targetVector.targetId
      : undefined;
  const recurringEngineActive = strategicIntent.engineLineIds?.includes(
    "runner.engine.compatible_recurring_economy",
  );
  const recurringProviderIds = new Set(
    (strategicIntent.engineProviders ?? [])
      .filter((provider) =>
        provider.capabilities.includes("runner.economy.recurring_breaker"),
      )
      .map((provider) => provider.cardId),
  );
  const compatibleBreakerDemand =
    runnerHasCompatibleNonNoisyBreakerDemand(input);
  const memoryRemaining =
    typeof input.playerView.own.memoryLimit === "number"
      ? input.playerView.own.memoryLimit -
        (input.playerView.own.memoryUsed ?? 0)
      : undefined;
  const ranked = unrepresented
    .flatMap((definitionId): RunnerStrategicProgramSearchTarget[] => {
      const definition = planningCardFactsByDefinitionId(definitionId);
      if (!definition || definition.type !== cardType) return [];
      const roles = rolesForDeckDoctrineCard(definitionId);
      const subtypes = new Set(
        (definition.subtypes ?? []).map((subtype) =>
          subtype.trim().toLocaleLowerCase("en-US"),
        ),
      );
      const breaker =
        rolesHaveBreakerRole(roles) ||
        ["icebreaker", "fracter", "decoder", "killer", "worm"].some((subtype) =>
          subtypes.has(subtype),
        );
      if (breaker) return [];

      const hint = AI_HINTS_BY_CARD.get(definitionId);
      const immediatelyInstallable =
        (definition.installCost ?? Number.POSITIVE_INFINITY) <=
          input.playerView.own.credits &&
        (memoryRemaining === undefined ||
          (definition.memoryCost ?? 0) <= memoryRemaining);
      const feasibilityRank = immediatelyInstallable ? 20 : 0;
      if (
        recurringEngineActive &&
        recurringProviderIds.has(definitionId) &&
        compatibleBreakerDemand &&
        runnerEffectsProvideNonNoisyBreakerCredits(hint?.effects)
      ) {
        return [
          {
            definitionId,
            purpose: "recurring_breaker_economy",
            rank: 400 + feasibilityRank,
            evidenceCodes: [
              "runner_program_search_target_non_noisy_breaker_demand",
              "runner_program_search_target_recurring_engine_active",
            ],
          },
        ];
      }
      if (
        (definition.memoryLimitBonus ?? 0) > 0 &&
        memoryRemaining !== undefined &&
        memoryRemaining <= 1 &&
        (cardType === "program" ||
          input.playerView.own.gripOrHq.some(
            (card) =>
              card.known &&
              card.type === "program" &&
              (card.memoryCost ?? 0) > memoryRemaining &&
              !(input.playerView.own.rig ?? []).some(
                (installed) => installed.definitionId === card.definitionId,
              ),
          ))
      ) {
        return [
          {
            definitionId,
            purpose: "memory_support",
            rank: 300 + feasibilityRank,
            evidenceCodes: [
              `runner_program_search_target_memory_remaining:${memoryRemaining}`,
            ],
          },
        ];
      }
      if (cardType === "hardware") {
        if (subtypes.has("chip") && needsWorkshopMaterial(input, searchCost)) {
          return [
            {
              definitionId,
              purpose: "workshop_material",
              rank: 280,
              evidenceCodes: ["runner_search_missing_workshop_chip"],
            },
          ];
        }
        const price = definition.installCost;
        if (
          price != null &&
          price + searchCost <= input.playerView.own.credits
        ) {
          const demand = finiteBreakerDemand(
            input,
            definitionId,
            price,
            searchCost,
          );
          if (demand)
            return [
              {
                definitionId,
                purpose: "finite_breaker_pool",
                rank: 260,
                evidenceCodes: [
                  "runner_search_finite_breaker_pool:" + demand.server,
                ],
              },
            ];
          if (
            findsHardwareOnInstall(definitionId) &&
            input.playerView.own.stackOrRdCount > 1 &&
            unrepresented.some((other) => other !== definitionId) &&
            hasHardwareSale(input)
          ) {
            return [
              {
                definitionId,
                purpose: "install_search",
                rank: 130,
                evidenceCodes: ["runner_search_consumable_installation"],
              },
            ];
          }
        }
      }
      if (
        preferredCentral === "rd" &&
        rolesMatch(roles, ["pressure_rnd", "multiaccess_rnd"])
      ) {
        return [
          {
            definitionId,
            purpose: "rd_pressure_support",
            rank: 200 + feasibilityRank,
            evidenceCodes: ["runner_program_search_target_active_rd_pressure"],
          },
        ];
      }
      if (
        preferredCentral === "hq" &&
        rolesMatch(roles, ["pressure_hq", "multiaccess_hq"])
      ) {
        return [
          {
            definitionId,
            purpose: "hq_pressure_support",
            rank: 200 + feasibilityRank,
            evidenceCodes: ["runner_program_search_target_active_hq_pressure"],
          },
        ];
      }
      return [];
    })
    .sort(
      (left, right) =>
        right.rank - left.rank || left.definitionId - right.definitionId,
    );
  return cardType === "hardware" && pairBudget
    ? hardwarePair(input, unrepresented, ranked, searchCost, pairBudget)
    : ranked;
}

// A second distinct result is a hand option, never a second free install.
// Before the search, only the own deck and known zones can support this estimate.
function hardwarePair(
  input: AiDecisionInput,
  unrepresented: number[],
  ranked: RunnerStrategicProgramSearchTarget[],
  searchCost: number,
  budget: HardwarePairBudget,
) {
  const { own } = input.playerView;
  if (
    budget.distinctTitleLimit < 2 ||
    own.stackOrRdCount < 2 ||
    own.gripOrHq.length + (input.playerView.pendingChoice ? 2 : 1) >
      own.maxHandSize
  )
    return ranked;
  const available = own.credits - searchCost - budget.reserve;
  const restock = !own.gripOrHq.some((c) => c.type === "hardware");
  const options = unrepresented
    .flatMap((id) => {
      const card = planningCardFactsByDefinitionId(id);
      if (card?.installCost === undefined) return [];
      return [
        {
          id,
          title: card.title,
          cost: card.installCost,
          target: ranked.find((t) => t.definitionId === id),
        },
      ];
    })
    .sort(
      (a, b) =>
        (b.target?.rank ?? 0) - (a.target?.rank ?? 0) ||
        a.cost - b.cost ||
        a.id - b.id,
    );
  // A cartridge still needs hardware left to inspect after taking the pair.
  // Never count that possible third find as income.
  const canInspect =
    own.stackOrRdCount > 2 && new Set(options.map((o) => o.title)).size > 2;
  const needsSaleMaterial =
    hasHardwareSale(input) && !own.rig?.some((c) => c.type === "hardware");
  const primary = ranked.length
    ? options.find((o) => o.id === ranked[0]!.definitionId)
    : restock
      ? options.find(
          (o) =>
            needsSaleMaterial || (canInspect && findsHardwareOnInstall(o.id)),
        )
      : undefined;
  if (!primary) return ranked;
  const second = options.find(
    (o) =>
      o.title !== primary.title &&
      primary.cost + o.cost <= available &&
      (o.target ? o.target.purpose !== primary.target?.purpose : restock),
  );
  if (!second) return ranked;
  const top: RunnerStrategicProgramSearchTarget = ranked[0] ?? {
    definitionId: primary.id,
    purpose: "hardware_restock",
    rank: 100,
    evidenceCodes: ["runner_search_missing_hardware"],
  };
  return [
    {
      ...top,
      secondDefinitionId: second.id,
      evidenceCodes: [
        ...top.evidenceCodes,
        "runner_search_second_hardware:" + second.id,
      ],
    },
    ...ranked.slice(1),
  ];
}
function findsHardwareOnInstall(id: number) {
  return planningCardByDefinitionId(id)?.engine.lifecycle?.on_install?.some(
    (e) =>
      e.kind === "look_top_stack_take_matching" &&
      (e.maxTaken ?? 0) > 0 &&
      e.allowedTypes.includes("hardware") &&
      e.costPerTaken === 0,
  );
}

function runnerHasCompatibleNonNoisyBreakerDemand(
  input: AiDecisionInput,
): boolean {
  return [
    ...input.playerView.own.gripOrHq,
    ...(input.playerView.own.rig ?? []),
  ].some((card) => {
    const roles = rolesForDeckDoctrineCard(card.definitionId);
    const subtypes = new Set(
      (card.subtypes ?? []).map((subtype) =>
        subtype.trim().toLocaleLowerCase("en-US"),
      ),
    );
    return (
      (rolesHaveBreakerRole(roles) ||
        ["icebreaker", "fracter", "decoder", "killer", "worm"].some((subtype) =>
          subtypes.has(subtype),
        )) &&
      !subtypes.has("noisy")
    );
  });
}
