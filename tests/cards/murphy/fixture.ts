import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, applyChoice, setCardCounterForTest } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { patternDevelopmentSetup, startRdAccess } from "../rip-access/fixture";
import { gladiatorEncounter } from "../gladiator-2-0/fixture";
import { icepick } from "../icepick-prototype/fixture";
import { decoder, labyrinth } from "../labyrinth/fixture";

export const murphy = 1303;
export function murphyAccessFixture(zone: "rd" | "archives" | "hq" = "rd") {
  const part = patternDevelopmentSetup(true);
  const state = part.state;
  const source = addCorpCardToHqForTest(state, murphy, "murphy");
  removeFromAllZones(state, source);
  state.corp[zone].unshift(source);
  state.cardInstances[source]!.zone = { side: "corp", zone };
  state.cardInstances[source]!.faceup = zone === "archives";
  if (zone === "hq") {
    while (state.corp.hq.length > 1) {
      const id = state.corp.hq.pop()!;
      state.corp.rd.push(id);
      state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    }
  }
  if (zone === "archives") {
    state.activeSide = "runner";
    state.phase = "run";
    state.timingPoint = "access.resolve_card";
    state.run = {
      runId: state.stateVersion + 1,
      attackedServerId: "archives",
      phase: "access",
      position: { kind: "server", serverId: "archives" },
      brokenSubroutineIndexes: [],
      resolvedSubroutineIndexes: [],
      bartmossUsedBreakerIdsThisEncounter: [],
      blinkUsedSubroutinesByBreakerThisEncounter: {},
      successful: true,
      accessCount: 1,
    };
  }
  const offered = zone === "archives"
    ? apply(state, "runner", (a) => a.type === "access_card")
    : startRdAccess(state, zone);
  return { ...part, source, offered };
}

export function murphyAccessTranscript() {
  const f = murphyAccessFixture();
  const target = f.breakers[1]!;
  const after = applyChoice(f.offered, "corp", `card_${target}`);
  return { ...f, target, after };
}

export function murphyRunFixture(seedIndex: number, counters: number, returns = false) {
  return gladiatorEncounter({
    definitionId: labyrinth,
    rezCost: 8,
    breakerDefinitionId: returns ? icepick : decoder,
    credits: 5,
    caseId: `murphy-${seedIndex}-${returns}`,
    configure(state, _, breaker) {
      setCardCounterForTest(state, breaker, "murphy", counters);
    },
  });
}
