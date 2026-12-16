import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  applyChoices,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const interfaceUpgrade = 1278;
export const adaptektDeck = 1214;
export const bodyweightDeck = 335;
export const cyberDeck = 192;
export const normalHardware = 351;
export const cyberHardware = 342;
export const umbrellaPolicy = 398;
export const shatteredRemains = 527;

type State = ReturnType<typeof brazenAccess>["beforeRun"];

export function interfaceUpgradeHand(
  state: State,
  name: string,
  definitionId: number,
) {
  addRunnerHandCard(state, name, definitionId);
  return name;
}

export function fixtureInstalled(
  state: State,
  name: string,
  definitionId: number,
  type: "hardware" | "resource" | "program" = "hardware",
) {
  const id = interfaceUpgradeHand(state, name, definitionId);
  removeFromAllZones(state, id);
  (type === "hardware"
    ? state.runner.rig.hardware
    : type === "resource"
      ? state.runner.rig.resources
      : state.runner.rig.programs
  ).push(id);
  Object.assign(state.cardInstances[id]!, {
    zone: { side: "runner", zone: "rig" },
    faceup: true,
    rezzed: true,
  });
  return id;
}

export function interfaceUpgradeFixture(
  options: { credits?: number; installed?: boolean; umbrella?: boolean } = {},
) {
  const { beforeRun: state } = brazenAccess({
    runnerCredits: options.credits ?? 1,
  });
  state.runner.clicks = 4;
  const source = options.installed
    ? fixtureInstalled(state, "fixture-interface-upgrade", interfaceUpgrade)
    : interfaceUpgradeHand(
        state,
        "fixture-interface-upgrade",
        interfaceUpgrade,
      );
  if (options.installed) state.cardInstances[source]!.counters = { bit: 4 };
  if (options.umbrella)
    fixtureInstalled(state, "fixture-umbrella", umbrellaPolicy, "resource");
  return { state, source };
}

export function interfaceUpgradeInstall(
  state: State,
  source: string,
  payment?: number,
) {
  return apply(
    state,
    "runner",
    (a) =>
      a.type === "install_card" &&
      a.source === source &&
      (payment === undefined ||
        a.payload?.runnerInstallPaymentHostedCredits === payment),
  );
}
export function startInterfaceTrap(state: State, counters = 1) {
  const serverId = "r7";
  const trap = addRezzedCorpRootForTest(
    state,
    shatteredRemains,
    serverId,
    "interface-test-shattered",
  );
  state.cardInstances[trap]!.advancementCounters = counters;
  return { trap, serverId };
}
export function enterInterfaceTrap(state: State, serverId: string) {
  const run = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === serverId,
  );
  return apply(run, "runner", (a) => a.type === "access_card");
}
export function chooseHardwareTrash(state: State, ids: readonly string[]) {
  return applyChoices(
    state,
    "corp",
    ids.map(
      (id) =>
        state.pendingChoice?.options.find((o) => o.value === id)?.id ?? "",
    ),
  );
}
export function nextInterfaceTurn(state: State) {
  state = apply(state, "runner", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase")
    state = applyChoices(
      state,
      "runner",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((a) => a.id),
    );
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = apply(state, "corp", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase")
    state = applyChoices(
      state,
      "corp",
      state.pendingChoice.options
        .slice(0, state.pendingChoice.minSelections)
        .map((a) => a.id),
    );
  return state;
}
