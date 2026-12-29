import { grantRunnerTagAvoidanceForTest } from "../../../packages/engine/src/test-fixtures/runner-tag-avoidance-fixture";
import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  apply,
  toRunnerTurn,
  ONR_V1_RUNNER_DECK,
  ONR_V1_CORP_DECK,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const registrationCardId = 1201;
export const wutechId = 1259;
export const zz37Id = 1260;
export const icepickId = 1184;
export const ninjaId = 1189;
export const autopingId = 1180;
export function registrationFixture({
  programs = [icepickId],
  hardware = false,
  seed = "registration",
  avoidance = false,
}: {
  programs?: number[];
  hardware?: boolean;
  seed?: string;
  avoidance?: boolean;
} = {}) {
  const initial = toRunnerTurn(
    createGameAfterSetup({
      seed,
      matchId: seed,
      runnerDeck: ONR_V1_RUNNER_DECK,
      corpDeck: ONR_V1_CORP_DECK,
      agendaPointsToWin: 7,
    }),
  );
  initial.runner.credits = 24;
  initial.runner.clicks = 1 + programs.length + (hardware ? 2 : 0);
  initial.runner.tags = 0;
  if (avoidance) grantRunnerTagAvoidanceForTest(initial);
  const source = "electronic-registration-source";
  addRunnerHandCard(initial, source, registrationCardId);
  const installed = programs.map((definitionId, index) => ({
    definitionId,
    instanceId: `registered-program-${index}`,
  }));
  const hardwareCards = hardware
    ? [
        { definitionId: wutechId, instanceId: "registration-wutech" },
        { definitionId: zz37Id, instanceId: "registration-zz37" },
      ]
    : [];
  const second = "other-program-hand";
  addRunnerHandCard(initial, second, programs[0] ?? icepickId);
  for (const c of [...hardwareCards, ...installed])
    addRunnerHandCard(initial, c.instanceId, c.definitionId);
  let before = initial;
  for (const c of [...hardwareCards, ...installed]) {
    before = apply(
      before,
      "runner",
      (a) =>
        a.type === "install_card" &&
        a.payload?.cardId === c.instanceId &&
        !a.payload.hostOnCardId &&
        !a.payload.runnerProgramTrashBeforeInstall,
    );
    if (c.definitionId === autopingId)
      before = completeRegistrationRequiredRun(before, c.instanceId);
  }
  return { initial, before, source, second, installed, hardwareCards };
}

/** Resolve the source's normal install-triggered run without bypassing Engine offers. */
export function completeRegistrationRequiredRun(
  state: ReturnType<typeof createGameAfterSetup>,
  source: string,
) {
  let after = apply(
    state,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.source === source &&
      a.payload?.serverId === "archives" &&
      a.payload.requiredInstallRun === "start",
  );
  for (let i = 0; i < 15 && after.run; ++i)
    after = apply(after, after.activeSide, (a) =>
      ["continue_run", "access_card", "decline_trash", "steal_agenda"].includes(
        a.type,
      ),
    );
  if (after.run || after.winner)
    throw Error("registration test run did not finish");
  return after;
}
