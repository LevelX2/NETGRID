import {
  COUNTER_SABOTAGE_CHOICES as CHOICE,
  type AiDecisionInput,
  type VisibleCard,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

type View = AiDecisionInput["playerView"];
type Option = VisibleChoiceRequest["options"][number];

/** Removal of Runner-applied locks/malware can help the Corp; don't pay for it. */
function counterValue(type: string): number {
  switch (type) {
    case "bug":
    case "puzzle":
    case "acid":
    case "leech":
    case "virus":
    case "pattel":
    case "breaker_strength_penalty":
      return 0;
    case "power":
    case "data_raven":
    case "trace_tag_counter":
    case "deus":
    case "quality":
    case "advancement":
      return 3;
    default:
      return 1;
  }
}

function selfTrashReserve(ice: VisibleCard | undefined, type: string) {
  return (
    ice?.known &&
    ice.rezzed &&
    !ice.maintenance &&
    ice.definitionId !== undefined &&
    planningCardByDefinitionId(ice.definitionId)?.engine.fortRunWindows?.some(
      (w) =>
        w.kind === "transfer_strength_counter_after_pass" &&
        w.counterType === type &&
        w.onEmpty === "trash_unpreventably",
    )
  );
}

function iceSabotageValue(ice: VisibleCard, budget: number): number {
  if (!ice.known || !ice.rezzed) return 0;
  let left = Math.max(0, budget);
  let payoff = 0;
  for (const [type, count] of Object.entries({
    ...ice.counters,
    advancement: ice.advancementCounters ?? 0,
  }).sort((a, b) => counterValue(b[0]) - counterValue(a[0]))) {
    if (!Number.isSafeInteger(count) || count <= 0) continue;
    if (selfTrashReserve(ice, type) && count <= budget)
      payoff += 8 + (ice.rezCost ?? 0);
    if (counterValue(type) <= 1) continue;
    const take = Math.min(left, count);
    payoff += take * counterValue(type);
    left -= take;
  }
  return payoff;
}

export function visibleCounterSabotagePayoff(
  view: View,
  serverId: string,
  budget: number,
) {
  const fort = view.servers.find((s) => s.id === serverId);
  if (!fort) return 0;
  // A known/strongly signalled agenda can be worth delaying, but the
  // counter-transfer target is chosen by Corp; never assume a favourable one.
  const advancement = Math.max(
    0,
    ...(serverId === "archives"
      ? (fort.archivesInstalledRoot ?? [])
      : fort.root
    ).map((card) =>
      card.type === "agenda" ||
      (!card.known && (card.advancementCounters ?? 0) >= 2)
        ? Math.min(Math.floor(budget / 2), card.advancementCounters ?? 0) * 2
        : 0,
    ),
  );
  return Math.max(
    advancement,
    ...fort.ice.map((ice) => iceSabotageValue(ice, budget)),
  );
}

function currentPosition(view: View, option: Option): VisibleCard | undefined {
  const m = option.metadata;
  const fort = view.servers.find((s) => s.id === m?.targetServerId);
  const position = m?.counterSabotagePosition;
  if (!fort || !position) return;
  const index = Number(position.split(":")[1]);
  return position.startsWith("ice:")
    ? fort.ice[index]
    : (fort.id === "archives" ? fort.archivesInstalledRoot : fort.root)?.[
        index
      ];
}

export function selectCounterSabotageOption(
  input: AiDecisionInput,
  choice: VisibleChoiceRequest,
  options: readonly Option[],
): Option | undefined {
  if (
    choice.side !== input.side ||
    choice.stateVersion !== input.playerView.stateVersion
  )
    return;
  const view = input.playerView;
  const pass = options.find((o) => o.id === "pass");
  if (choice.source === CHOICE.ice) {
    const next = options
      .map((option) => {
        const m = option.metadata;
        const type = m?.counterSabotageCounterType;
        if (m?.optionKind !== "add_ice_counter" || !type)
          return { option, value: 0 };
        const canCloseReserve =
          selfTrashReserve(currentPosition(view, option), type) &&
          (m.amount ?? 0) > 0 &&
          (m.amount ?? Infinity) <= (m.secondaryAmount ?? 0);
        return { option, value: canCloseReserve ? 12 : counterValue(type) };
      })
      .filter((row) => row.value > 1)
      .sort(
        (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
      )[0]?.option;
    return next ?? options.find((o) => o.id === "commit") ?? pass;
  }
  if (choice.source === CHOICE.fallback)
    return options.find((o) => o.id === "pay") ?? pass;
  if (choice.source === CHOICE.destination) {
    return options
      .map((option) => {
        const card = currentPosition(view, option);
        if (!card?.known || card.instanceId !== option.value)
          return { option, value: -1 };
        const count =
          (card.advancementCounters ?? 0) + (option.metadata?.amount ?? 0);
        if (card.type === "agenda") {
          const ready =
            count >=
            (card.advancementRequirement ?? Infinity) +
              (card.agendaDifficultyModifier ?? 0);
          return {
            option,
            value:
              30 + (ready ? 100 : 0) + (card.agendaPoints ?? 0) * 15 + count,
          };
        }
        return { option, value: Math.min(20, count * 2) };
      })
      .filter((row) => row.value >= 0)
      .sort(
        (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
      )[0]?.option;
  }
  if (choice.source !== CHOICE.source) return;
  return (
    options
      .map((option) => {
        const card = currentPosition(view, option);
        const m = option.metadata;
        if (!card || !m?.amount) return { option, value: 0 };
        if (m.optionKind === "remove_ice")
          return { option, value: iceSabotageValue(card, m.amount) * 2 };
        const sourceIsUrgent =
          card.type === "agenda" ||
          (!card.known && (card.advancementCounters ?? 0) >= 2);
        return { option, value: sourceIsUrgent ? m.amount * 2 : 0 };
      })
      .filter((row) => row.value > 0)
      .sort(
        (a, b) => b.value - a.value || a.option.id.localeCompare(b.option.id),
      )[0]?.option ?? pass
  );
}
