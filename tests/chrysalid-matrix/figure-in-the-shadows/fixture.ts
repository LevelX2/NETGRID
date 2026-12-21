import {
  onrV1Game,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  offer,
  choose,
} from "../../maintenance-window/repair-reactive-group/fixture";
import type { GameState } from "../../../packages/shared/src/index";

export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export function setupFigure(credits: number, tag: string) {
  let state = onrV1Game(`figure-in-the-shadows-${tag}`);
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = credits;
  const source = addRezzedCorpRootForTest(state, 1010, "r1", "figure");
  return { state, source };
}

export function startFigureRun(
  credits: number,
  tag: string,
  targetId = 1016,
  attackedServer: "hq" | "rd" = "hq",
) {
  const f = setupFigure(credits, tag);
  const state = toRunnerTurnFromCorpMain(f.state);
  const target = addCorpCardToHqForTest(state, targetId, "root-support-target");
  const secret = addCorpCardToHqForTest(state, 435, "unrelated-hidden-card");
  state.corp.credits = credits;
  const open = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === attackedServer,
    ),
  );
  return { state, open, source: f.source, target, secret };
}

export function installFigureTarget(
  open: GameState,
  target: string,
  serverId: string,
) {
  const option = open.pendingChoice!.options.find(
    (o) => o.value === target && o.metadata?.targetServerId === serverId,
  );
  if (!option) throw Error("figure test option unavailable");
  return choose(open, option.id);
}

export function moveFigure(credits: number, tag: string, targetId = 30) {
  const f = setupFigure(credits, tag);
  const target = addRezzedCorpRootForTest(
    f.state,
    targetId,
    "hq",
    "relocation-target",
  );
  const action = offer(
    f.state,
    "corp",
    (a) =>
      a.payload?.corpRootSupportMode === "move" &&
      a.payload?.targetCardId === target &&
      a.payload?.serverId === "rd",
  );
  return { ...f, target, moved: apply(f.state, action) };
}
