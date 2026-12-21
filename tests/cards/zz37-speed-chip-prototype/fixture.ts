import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import {
  wutechInstallFixture,
  wutechRunnerDeck,
  wutech,
} from "../wutech-memory-prototype/fixture";
export const zz37 = 1260;
export const zz37RunnerDeck = [
  ...wutechRunnerDeck,
  { cardId: zz37, quantity: 1 },
  { cardId: 266, quantity: 1 },
];
type S = ReturnType<typeof wutechInstallFixture>["state"];
function add(state: S, definitionId: number, key: string) {
  const id = `runner-zz37-${key}`;
  state.runner.rig.hardware.push(id);
  state.cardInstances[id] = {
    instanceId: id,
    definitionId,
    owner: "runner",
    controller: "runner",
    faceup: true,
    rezzed: false,
    zone: { side: "runner", zone: "rig" },
    advancementCounters: 0,
    strengthModifier: 0,
    counters: definitionId === zz37 ? { bit: 1 } : {},
  };
  return id;
}
export function zz37InstallFixture() {
  const f = wutechInstallFixture();
  f.state.cardInstances[f.prototype]!.definitionId = zz37;
  return f;
}
export function zz37Encounter({
  contest = false,
  decoder = false,
  returning = false,
  pair = false,
}: {
  contest?: boolean;
  decoder?: boolean;
  returning?: boolean;
  pair?: boolean;
} = {}) {
  let chip = "",
    paired = "";
  const f = gladiatorEncounter({
    caseId: `zz37-${contest}-${decoder}-${returning}-${pair}`,
    contest,
    definitionId: decoder ? 590 : 1140,
    rezCost: decoder ? 7 : 4,
    breakerDefinitionId: decoder ? 591 : returning ? 1184 : 266,
    secondBreakerDefinitionId: 248,
    credits: 1,
    configure(state) {
      chip = add(state, zz37, "source");
      if (pair) paired = add(state, wutech, "paired");
    },
  });
  return { ...f, chip, paired };
}
