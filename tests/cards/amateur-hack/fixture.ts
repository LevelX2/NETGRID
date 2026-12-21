import {
  toolkitFixture,
  toolkitRunnerDeck,
} from "../programmers-toolkit/fixture";
import { icepick } from "../icepick-prototype/fixture";

export const amateurHack = 1195;
export const amateurHackRunnerDeck = [
  ...toolkitRunnerDeck,
  { cardId: amateurHack, quantity: 2 },
];

export function amateurHackFixture({
  credits = 5,
  contest = false,
}: { credits?: number; contest?: boolean } = {}) {
  const f = toolkitFixture({ credits, pressure: contest, autoRepair: false });
  // Keep the installed non-Icebreaker (Toolkit) in the rig to test target exclusion.
  f.state.cardInstances[f.first]!.strengthModifier = -2; // 3 -> 6 through Padlock.
  f.state.cardInstances[f.second]!.strengthModifier = -3; // 2 -> 5, insufficient.
  const sourceIds = ["runner-amateur-hack-first", "runner-amateur-hack-second"];
  for (const id of sourceIds) {
    f.state.runner.grip.push(id);
    f.state.cardInstances[id] = {
      instanceId: id,
      definitionId: amateurHack,
      faceup: false,
      rezzed: false,
      owner: "runner",
      controller: "runner",
      zone: { side: "runner", zone: "grip" },
      advancementCounters: 0,
      strengthModifier: 0,
    };
  }
  return { ...f, sourceIds, icepick };
}
