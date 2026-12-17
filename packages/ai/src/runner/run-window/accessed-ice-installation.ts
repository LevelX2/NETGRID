import {
  ACCESSED_ICE_INSTALLATION,
  type AiDecisionInput,
  type VisibleChoiceRequest,
} from "@netgrid/shared";
import { planningCardByDefinitionId } from "@netgrid/cards/planning";

type Option = VisibleChoiceRequest["options"][number];

/** We must place legally accessed ICE, not give the Corp a useful scoring
 * lane. No unseen agenda or arrangement is assumed. */
export function chooseAccessedIcePlacement(
  input: AiDecisionInput,
  options: readonly Option[],
): Option | undefined {
  const view = input.playerView;
  const choice = view.pendingChoice;
  if (
    input.side !== "runner" ||
    choice?.source !== ACCESSED_ICE_INSTALLATION ||
    choice.side !== "runner" ||
    choice.stateVersion !== view.stateVersion ||
    choice.sourceCardDefinitionId === undefined ||
    planningCardByDefinitionId(choice.sourceCardDefinitionId)?.engine
      .runnerUtilityLongtail?.kind !==
      "central_run_strength_marker_access_ice_install"
  )
    return undefined;
  return options
    .flatMap((option) => {
      const target = option.metadata?.targetDefinitionId;
      const fortId = option.metadata?.targetServerId;
      const fort = view.servers.find(({ id }) => id === fortId);
      const ice =
        target === undefined ? undefined : planningCardByDefinitionId(target);
      if (
        !ice ||
        ice.cardType !== "ice" ||
        !fortId ||
        !fort ||
        option.metadata?.creditCost !== 0
      )
        return [];
      const strength = ice.engine.characteristics.strength;
      const danger =
        (strength.kind === "fixed" ? strength.value : 6) +
        2 * (ice.engine.printedSubroutines?.length ?? 0);
      const root =
        fort.id === "archives" ? (fort.archivesInstalledRoot ?? []) : fort.root;
      const knownAgenda = fort.root.some(
        (card) => card.known && card.type === "agenda",
      );
      const pressure =
        fortId === "archives"
          ? knownAgenda
            ? 140
            : 0
          : fortId === "hq" || fortId === "rd"
            ? 90
            : root.length > 0
              ? 100 + 10 * root.length
              : 45;
      return [{ option, score: pressure + danger, position: fort.ice.length }];
    })
    .sort(
      (a, b) =>
        a.score - b.score ||
        b.position - a.position ||
        a.option.id.localeCompare(b.option.id),
    )[0]?.option;
}
