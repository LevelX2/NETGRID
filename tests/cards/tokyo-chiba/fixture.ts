import type { LegalAction } from "../../../packages/shared/src/index";
import { apply } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { wastelandFixture } from "../wasteland/fixture";

export const tokyoChibaId = 1274;
export const tokyoDrawOffer = (source: string) => (a: LegalAction) =>
  a.type === "activated_card_ability" &&
  a.source === source &&
  a.payload?.cardImplementationAbilityKey === "draw_three_cards_once_per_turn";
export function tokyoChibaFixture({
  seed = "tokyo-chiba-draw",
  credits = 4,
  stackSize = 4,
  installed = true,
} = {}) {
  const f = wastelandFixture({ seed, credits });
  const state = f.installed;
  state.runner.clicks = 4;
  const source = "tokyo-chiba-first";
  addRunnerHandCard(state, source, tokyoChibaId);
  for (const id of state.runner.stack.slice(stackSize)) {
    removeFromAllZones(state, id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, {
      faceup: true,
      zone: { side: "runner", zone: "heap" },
    });
  }
  const earlier = f.source;
  const after = installed
    ? apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      )
    : state;
  return { before: state, state: after, source, earlier };
}
