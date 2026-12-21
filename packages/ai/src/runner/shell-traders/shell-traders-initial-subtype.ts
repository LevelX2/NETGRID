import { cardImplementationForDefinitionId } from "@netgrid/engine";
import type { AiDecisionInput, VisibleCard } from "@netgrid/shared";
import { currentEncounteredIceCard } from "../../runtime/current-encounter";
import { isRemoteServerTarget } from "../../runtime/server-target";
import { visibleInstalledRoot } from "../../runtime/visible-server-cards";
import { assessKnownRezzedIcePath } from "../../visible-run-analysis";
import { visibleRunnerPathTraceContext } from "../../run-analysis/trace-rules-profile-planning";

export function shellInitialSubtypes(card: VisibleCard | undefined) {
  if (!card?.known || !card.definitionId) return undefined;
  const binding = cardImplementationForDefinitionId(
    card.definitionId,
  )?.installTargetBinding;
  return binding?.kind === "choose_icebreaker_subtype_on_install"
    ? binding.choices
    : undefined;
}

// Use the same public positions at countdown and at the mandatory install choice.
// A future paid change of mode is never part of the free initial selection.
export function preferredShellSubtype(
  input: AiDecisionInput,
  card: VisibleCard,
  choices: readonly string[],
  credits: number,
) {
  const view = input.playerView;
  const encounter = view.run && currentEncounteredIceCard(input);
  const immediate = choices.find(
    (mode) =>
      encounter?.known &&
      encounter.rezzed &&
      encounter.subtypes?.includes(mode),
  );
  if (immediate) return immediate;
  const ranked = choices.map((mode) => {
    let advances = -1;
    let cost = Infinity;
    let matches = 0;
    for (const server of view.servers) {
      const root = visibleInstalledRoot(server);
      const remote = isRemoteServerTarget(server.id);
      if (remote && !root.length) continue;
      if (
        !server.ice.some(
          (ice) => ice.known && ice.rezzed && ice.subtypes?.includes(mode),
        )
      )
        continue;
      matches++;
      if (
        server.ice.some(
          (ice) => !ice.known || !ice.rezzed || !ice.effectiveRunQuote,
        )
      )
        continue;
      const path = assessKnownRezzedIcePath(
        server.ice,
        [...(view.own.rig ?? []), { ...card, selectedSubtype: mode }],
        credits,
        root,
        view.opponent.credits,
        {
          targetServerId: server.id,
          availableRunnerClicks: view.own.clicks,
          ...visibleRunnerPathTraceContext(input),
        },
      );
      if (
        !path.canReachAccess ||
        path.blocked ||
        path.preRunPreparation ||
        path.visibleBreakCost === undefined ||
        path.conditionalAccessReasons?.length ||
        path.conditionalRiskReasons?.length ||
        (path.futureClicksLost ?? 0) > 0
      )
        continue;
      const pressure = Math.max(
        0,
        ...root.map((c) => c.advancementCounters ?? 0),
      );
      if (
        pressure > advances ||
        (pressure === advances && path.visibleBreakCost < cost)
      ) {
        advances = pressure;
        cost = path.visibleBreakCost;
      }
    }
    return { mode, advances, cost, matches };
  });
  return ranked.sort(
    (a, b) =>
      b.advances - a.advances ||
      a.cost - b.cost ||
      b.matches - a.matches ||
      a.mode.localeCompare(b.mode),
  )[0]?.mode;
}
