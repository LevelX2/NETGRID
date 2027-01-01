import type {
  CardDefinition,
  CardInstanceId,
  ChoiceOption,
  GameState,
  DirectStackInstallTarget,
} from "@netgrid/shared";
import { cardImplementationForDefinitionId } from "../../card-implementations/registry";

export type RunnerProgramInstallTarget =
  | { kind: "installed_ice"; selectedCardId: CardInstanceId }
  | { kind: "icebreaker_subtype"; selectedSubtype: string };

export type InstallSelection = {
  selectedCardId?: CardInstanceId;
  selectedSubtype?: string;
};

/** A targetless install has one variant. A mandatory choice with no targets has none. */
export function programInstallTargets(
  state: Pick<GameState, "corp" | "cardInstances">,
  definition: CardDefinition,
  implementation = cardImplementationForDefinitionId,
): (RunnerProgramInstallTarget | undefined)[] {
  const installBinding = implementation(definition.id)?.installTargetBinding;
  return installBinding?.kind === "choose_installed_ice_on_install"
    ? state.corp.servers
        .flatMap((server) =>
          server.ice.filter((id) => {
            const zone = state.cardInstances[id]?.zone;
            return (
              zone?.side === "corp" &&
              zone.zone === "serverIce" &&
              zone.serverId === server.id
            );
          }),
        )
        .map((selectedCardId) => ({ kind: "installed_ice", selectedCardId }))
    : installBinding?.kind === "choose_icebreaker_subtype_on_install"
      ? (installBinding.choices ?? ["code_gate", "sentry", "wall"]).map(
          (selectedSubtype) => ({
            kind: "icebreaker_subtype",
            selectedSubtype,
          }),
        )
      : [undefined];
}

export function assertProgramInstallSelection(
  state: Pick<GameState, "corp" | "cardInstances">,
  definition: CardDefinition,
  selection: {
    selectedCardId?: CardInstanceId | undefined;
    selectedSubtype?: string | undefined;
  },
) {
  const valid = programInstallTargets(state, definition).some(
    (target) =>
      (target?.kind === "installed_ice" ? target.selectedCardId : undefined) ===
        selection.selectedCardId &&
      (target?.kind === "icebreaker_subtype"
        ? target.selectedSubtype
        : undefined) === selection.selectedSubtype,
  );
  if (!valid) throw Error("program_install_target_invalid");
}

/** Read the public placement of the actual selected ICE; unrezzed identity is never published. */
export function publicProgramInstallTarget(
  state: Pick<GameState,"corp"|"cardInstances">,
  selection: InstallSelection,
): DirectStackInstallTarget|undefined {
  if(selection.selectedCardId){
    const ice=state.cardInstances[selection.selectedCardId],zone=ice?.zone;
    const server=zone?.side==="corp"&&zone.zone==="serverIce"?state.corp.servers.find(s=>s.id===zone.serverId):undefined;
    const position=server ? server.ice.indexOf(selection.selectedCardId)+1 : 0;
    if(!ice||!server||position<1)throw Error("direct_stack_install_target_receipt_invalid");
    return {kind:"ice",serverId:server.id,position,...(ice.rezzed&&{definitionId:ice.definitionId})};
  }
  if(selection.selectedSubtype)return {kind:"subtype",subtype:selection.selectedSubtype};
}

/** Only an ordinal and a public position cross the choice boundary for face-down ICE. */
export function programInstallOptions(
  state: Pick<GameState, "corp" | "cardInstances">,
  definition: CardDefinition,
  destinations: ChoiceOption[],
): ChoiceOption[] {
  const targets = programInstallTargets(state, definition);
  return destinations.flatMap((destination) =>
    targets.map((target, i) => {
      if (!target) return destination;
      const metadata = {
        ...destination.metadata,
        targetDefinitionId: definition.id,
      };
      if (target.kind === "icebreaker_subtype")
        return {
          ...destination,
          id: `${destination.id}__${target.selectedSubtype}`,
          label: `${destination.label} · ${target.selectedSubtype}`,
          metadata: {
            ...metadata,
            delayedInstallSubtype: target.selectedSubtype,
          },
        };
      const ice = target.selectedCardId;
      const server = state.corp.servers.find((s) => s.ice.includes(ice))!;
      const position = server.ice.indexOf(ice) + 1;
      return {
        ...destination,
        id: `${destination.id}__ice_${i + 1}`,
        label: `${destination.label} · ${server.label} · ICE ${position}`,
        installIceId: ice,
        metadata: {
          ...metadata,
          targetServerId: server.id,
          targetIcePosition: position,
          ...(state.cardInstances[ice]?.faceup && {
            installIceDefinitionId: state.cardInstances[ice]!.definitionId,
          }),
        },
      };
    }),
  );
}

export function programInstallChoiceSelection(
  state: Pick<GameState, "corp" | "cardInstances">,
  definition: CardDefinition,
  option: ChoiceOption,
): InstallSelection {
  const ice = option.installIceId;
  const subtype = option.metadata?.delayedInstallSubtype;
  if (ice) {
    const server = state.corp.servers.find(
      (s) => s.id === option.metadata?.targetServerId,
    );
    if (
      !server ||
      server.ice.indexOf(ice) + 1 !== option.metadata?.targetIcePosition
    )
      throw Error("program_install_position_changed");
  }
  const selection = {
    ...(ice && { selectedCardId: ice }),
    ...(subtype && { selectedSubtype: subtype }),
  };
  assertProgramInstallSelection(state, definition, selection);
  return selection;
}
