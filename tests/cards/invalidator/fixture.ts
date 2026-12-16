import {
  apply,
  applyChoice,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { brazenAccess } from "../brazen-ai/fixture";
import { addRunnerHandCard } from "../electronic-interference/fixture";

export const invalidator = 1186;
export const theorem = 8;

export function invalidatorFixture({
  credits = 7,
  tax = true,
  tollCopies = 0,
  target = "brazen",
  copies = 1,
}: {
  credits?: number;
  tax?: boolean;
  tollCopies?: number;
  target?: "brazen" | "theorem" | "rd";
  copies?: number;
} = {}) {
  const f = brazenAccess({ tax, runnerCredits: credits });
  const state = f.beforeRun;
  const serverId =
    target === "rd"
      ? "rd"
      : state.corp.servers.find((s) => s.root.includes(f.id))!.id;
  let agenda = f.id;
  if (target === "theorem") {
    removeFromAllZones(state, f.id);
    state.corp.archives.unshift(f.id);
    state.cardInstances[f.id]!.zone = { side: "corp", zone: "archives" };
    addCorpCardToHqForTest(state, theorem, "invalidator-theorem-proof");
    agenda = putCorpRootInRemote(state, theorem);
  } else if (target === "rd") {
    removeFromAllZones(state, f.id);
    state.corp.rd.unshift(f.id);
    state.cardInstances[f.id]!.zone = { side: "corp", zone: "rd" };
    state.cardInstances[f.id]!.faceup = false;
  }
  for (let i = 0; i < tollCopies; i++) {
    const scored = addCorpCardToHqForTest(
      state,
      1106,
      `invalidator-net-matrix-${i}`,
    );
    removeFromAllZones(state, scored);
    state.corp.scoreArea.push(scored);
    Object.assign(state.cardInstances[scored]!, {
      faceup: true,
      zone: { side: "corp", zone: "scoreArea" },
    });
    state.runner.tags = 2;
  }
  const programs = Array.from({ length: copies }, (_, i) => {
    const id = `runner-invalidator-${i}`;
    addRunnerHandCard(state, id, invalidator);
    return id;
  });
  return { state, serverId, agenda, programs, tollCopies };
}

type Fixture = ReturnType<typeof invalidatorFixture>;

export function openInvalidatorAccess(
  f: Fixture,
  installCopies = f.programs.length,
) {
  let state = f.state;
  for (const id of f.programs.slice(0, installCopies))
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  state = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === f.serverId,
  );
  for (let i = 0; i < f.tollCopies; i++)
    state = applyChoice(state, "runner", "pay");
  for (let i = 0; state.run?.accessedCardId !== f.agenda && i < 6; i++) {
    state = state.run?.accessedCardId
      ? apply(state, "runner", (a) => a.type === "decline_trash")
      : apply(state, "runner", (a) => a.type === "access_card");
  }
  if (state.run?.accessedCardId !== f.agenda)
    throw Error("invalidator_fixture_agenda_not_accessed");
  return state;
}
