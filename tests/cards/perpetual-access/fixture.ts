import {
  apply,
  cardCounterAmount,
  setCardCounterForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addInstalledRunnerProgramForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import { patternDevelopmentSetup, startRdAccess } from "../rip-access/fixture";
import { decoder, labyrinth } from "../labyrinth/fixture";
import { icepick } from "../icepick-prototype/fixture";

export const perpetualAccess = 1301;

export function perpetualAccessPatternFixture(counters = 3, copies = 2) {
  const pattern = patternDevelopmentSetup(true);
  const sinks = Array.from({ length: copies }, (_, ix) =>
    addInstalledRunnerProgramForTest(
      pattern.state,
      perpetualAccess,
      `rip_sink_${ix}`,
    ),
  );
  if (sinks[0]) setCardCounterForTest(pattern.state, sinks[0], "rip", counters);
  return { ...pattern, sinks };
}

export function perpetualAccessPatternTranscript(counters = 3, copies = 2) {
  const start = perpetualAccessPatternFixture(counters, copies);
  const marked = startRdAccess(start.state);
  let end = apply(marked, "runner", (a) => a.type === "steal_agenda");
  for (let i = 0; i < 6 && end.run; i++) {
    end = apply(end, end.activeSide, (a) => a.type === "continue_run");
  }
  return { ...start, marked, end };
}

export function perpetualAccessLabyrinthFixture({
  counters = 4,
  useDecoder = true,
  useIcepick = false,
} = {}) {
  let sink = "";
  const f = gladiatorEncounter({
    definitionId: labyrinth,
    rezCost: 8,
    breakerDefinitionId: decoder,
    secondBreakerDefinitionId: icepick,
    credits: 11,
    configure(state) {
      sink = addInstalledRunnerProgramForTest(
        state,
        perpetualAccess,
        "labyrinth_sink",
      );
      setCardCounterForTest(state, sink, "rip", counters);
    },
  });
  let beforePass = f.encounter;
  if (useDecoder) {
    for (let i = 0; i < 4; i++)
      beforePass = apply(
        beforePass,
        "runner",
        (a) => a.type === "pump_breaker" && a.source === f.breaker,
      );
    beforePass = apply(
      beforePass,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breaker,
    );
  }
  if (useIcepick)
    beforePass = apply(
      beforePass,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.secondBreaker,
    );
  const passed = apply(beforePass, "runner", (a) => a.type === "continue_run");
  return {
    ...f,
    sink,
    beforePass,
    passed,
    counterAmount: cardCounterAmount(passed, sink, "rip"),
  };
}
