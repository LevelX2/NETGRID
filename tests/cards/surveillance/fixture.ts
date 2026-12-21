import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  addInstalledRunnerProgramForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const surveillance = 1194;
export const surveillanceRunnerDeck = [
  ...DEMO_DECKS.demo_runner_001.cards,
  { id: surveillance, quantity: 2 },
].map(({ id, quantity }) => ({ cardId: id, quantity }));

export function surveillanceFixture({
  copies = 1,
  allSuccess = false,
}: { copies?: number; allSuccess?: boolean } = {}) {
  const matchId = `rip-surveillance-${copies}-${allSuccess}`;
  const start = toRunnerTurn(
    createGameAfterSetup({
      matchId,
      seed: matchId,
      corpDeck: DEMO_DECKS.demo_corp_001,
      runnerDeck: DEMO_DECKS.demo_runner_001,
    }),
  );
  start.corp.credits = 0;
  start.runner.credits = 0;
  const sources = Array.from({ length: copies }, (_, i) =>
    addInstalledRunnerProgramForTest(start, surveillance, `surveillance-${i}`),
  );
  start.runner.memoryUsed = copies;
  if (!allSuccess) addRezzedCorpIceForTest(start, 1133, "hq", "padlock");
  return { start, sources };
}

export function finishSurveillanceRun(
  state: ReturnType<typeof surveillanceFixture>["start"],
  success: boolean,
) {
  let next = apply(
    state,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.payload?.serverId === (success ? "archives" : "hq"),
  );
  for (let n = 0; next.run && n < 8; n++) {
    next = apply(next, next.activeSide, (a) =>
      ["continue_run", "decline_rez", "decline_trash", "access_card"].includes(
        a.type,
      ),
    );
  }
  if (next.run) throw Error("surveillance_test_run_never_finished");
  return next;
}
