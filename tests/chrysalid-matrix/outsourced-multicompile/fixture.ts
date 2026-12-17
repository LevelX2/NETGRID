import { onrV1Game } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import type { GameState, ServerId } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export function setupMulticompile(
  credits: number,
  tag: string,
  count = 5,
  definitionId = 456,
) {
  let state = onrV1Game(`outsourced-multicompile-${tag}`);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  // Isolate exact HQ candidates. Keep each removed filler instance in R&D.
  for (const id of state.corp.hq.splice(0)) {
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  state.corp.credits = credits;
  const source = addCorpCardToHqForTest(state, 1035, "multicompile");
  const copies = Array.from({ length: count }, (_, i) =>
    addCorpCardToHqForTest(state, definitionId, `copy-${i}`),
  );
  return { state, source, copies };
}
export function playMulticompile(state: GameState, source: string) {
  return apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === source,
    ),
  );
}
export function selectCopy(state: GameState, copy: string, serverId: ServerId) {
  const option = state.pendingChoice?.options.find(
    (o) => o.value === copy && o.metadata?.targetServerId === serverId,
  );
  if (!option) throw Error(`Missing plan step for ${copy}→${serverId}`);
  return choose(state, option.id);
}
