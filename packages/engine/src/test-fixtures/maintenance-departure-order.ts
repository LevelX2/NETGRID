import { normalMaintenanceRewardFixture } from "./normal-maintenance-reward-fixture";
import {
  addRunnerFixtureGripCard,
  installPreparedRunnerFixtureCard,
} from "./runner-fixture-setup";
import {
  apply,
  applyChoice,
  putCorpIceOnServer,
} from "./mechanic-smoke-fixtures";

/** Prepared board/installation stage; repair and subsequent choices are native. */
export function maintenanceDeparturePosition(
  wearCount: 0 | 1 | 2,
  hiddenProtect = false,
  bonusRun = false,
) {
  const f = normalMaintenanceRewardFixture(
    bonusRun ? 1 : 0,
    false,
    false,
    wearCount,
  );
  let state = f.state;
  const kelp = addRunnerFixtureGripCard(state, 1055, "rge-p31-kelp");
  state = installPreparedRunnerFixtureCard(state, kelp);
  const hidden = hiddenProtect
    ? addRunnerFixtureGripCard(state, 211, "u58-concealed-protection")
    : undefined;
  if (hidden) state = installPreparedRunnerFixtureCard(state, hidden);
  const ice = putCorpIceOnServer(state, "hq", 461);
  state.cardInstances[ice]!.rezzed = true;
  state.cardInstances[ice]!.faceup = true;
  const unrezzed = putCorpIceOnServer(state, "rd", 663);
  return {
    ...f,
    state,
    kelp,
    ice,
    unrezzed,
    hidden,
    initial: structuredClone(state),
  };
}

export function maintenanceDepartureFixture(
  wearCount: 1 | 2,
  takeFirst: boolean,
  takeSecond = false,
  hiddenProtect = false,
  bonusRun = false,
) {
  const f = maintenanceDeparturePosition(wearCount, hiddenProtect, bonusRun);
  const repaired = apply(
    f.initial,
    "runner",
    (a) => a.type === "repair_card" && a.source === f.targets[0],
  );
  const firstSource = repaired.pendingChoice!.sourceCardInstanceId!;
  const afterFirst = applyChoice(
    repaired,
    "runner",
    takeFirst ? f.ice : "decline",
  );
  const secondSource =
    wearCount === 2
      ? afterFirst.pendingChoice!.sourceCardInstanceId!
      : undefined;
  const final =
    wearCount === 2
      ? applyChoice(afterFirst, "runner", takeSecond ? f.ice : "decline")
      : afterFirst;
  return { ...f, repaired, firstSource, afterFirst, secondSource, final };
}
