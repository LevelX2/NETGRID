import { installRunnerFixtureCopy } from "./runner-fixture-setup";
import {
  applyChoice,
} from "./mechanic-smoke-fixtures";
import {
  programReserveFixture,
  installReserveSource,
  runToReserveChoice,
  finishReserveRun,
  nextRunnerTurn,
} from "./program-reserve-fixture";

export function runnerInstallationRewardFixture(
  copies = 2,
  crash = false,
  targetDefinitionId = 220,
  extras: Array<{ id: number; quantity: number }> = [],
) {
  const f = programReserveFixture(
    targetDefinitionId,
    [
      { id: 1228, quantity: 3 },
      { id: 369, quantity: 1 },
      { id: 220, quantity: 3 },
      ...extras,
    ],
    [
      { id: 525, quantity: 1 },
      { id: 490, quantity: 1 },
      { id: 491, quantity: 1 },
    ],
  );
  let state = installReserveSource(f.state, f.source);
  state = applyChoice(runToReserveChoice(state), "runner", f.target);
  state = nextRunnerTurn(finishReserveRun(state));
  state.runner.credits = 30;
  state.runner.clicks = 12;
  const install = (definitionId: number) => {
    const installed = installRunnerFixtureCopy(state, definitionId);
    state = installed.state;
    return installed.instanceId;
  };
  const sources = Array.from({ length: copies }, () => install(1228));
  if (crash) install(369);
  return { ...f, state, sources };
}
