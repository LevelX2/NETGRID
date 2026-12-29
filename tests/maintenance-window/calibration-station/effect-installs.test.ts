import { expect, it } from "vitest";
import {
  hashState,
  replayEvents,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { fixture, act, offered, select } from "./fixture";

it.each([false, true])(
  "calibrates the accepted Data Fort Reclamation rez before resuming the sequence (first rez: %s)",
  (firstRez) => {
    let { s } = fixture();
    const agenda = moveCorpCardToHq(s, 409);
    s = act(
      s,
      offered(
        s,
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "new_remote",
      ),
    );
    s.cardInstances[agenda]!.advancementCounters = 4;
    const station = s.corp.hq.find((id) => s.cardInstances[id]!.definitionId === 672)!;
    const second = s.corp.hq.find((id) => s.cardInstances[id]!.definitionId === 672 && id !== station)!;
    const partner = moveCorpCardToHq(s, 575);
    const ids = [station, partner];
    s = act(
      s,
      offered(s, (a) => a.type === "score_agenda" && a.source === agenda),
    );
    const before = structuredClone(s);
    expect(() => act(
      s, offered(s, (a) => a.type === "resolve_choice"),
      { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [station, second].map((id) => "card_" + id) },
    )).toThrow();
    expect(hashState(s)).toBe(hashState(before));
    s = act(
      s,
      offered(s, (a) => a.type === "resolve_choice"),
      {
        choiceId: s.pendingChoice!.choiceId,
        selectedOptionIds: ids.map((id) => "card_" + id),
      },
    );
    expect(s.pendingChoice?.source).toContain(
      "hq_cards_into_new_remote_then_rez.rez:",
    );
    s = act(
      s,
      offered(s, (a) => a.type === "resolve_choice"),
      {
        choiceId: s.pendingChoice!.choiceId,
        selectedOptionIds: firstRez ? ["card_" + ids[0]] : [],
      },
    );
    if (firstRez) {
      expect(s.pendingChoice?.source).toBe("corp.rez_ice_subtype");
      s = select(s, "wall");
    }
    expect(s.cardInstances[ids[0]!]!.selectedSubtype).toBe(
      firstRez ? "wall" : undefined,
    );
    expect(s.pendingChoice?.source).toContain(
      "hq_cards_into_new_remote_then_rez.rez:",
    );
    s = act(
      s,
      offered(s, (a) => a.type === "resolve_choice"),
      {
        choiceId: s.pendingChoice!.choiceId,
        selectedOptionIds: ["card_" + ids[1]],
      },
    );
    expect(s.pendingChoice).toBeUndefined();
    expect(s.cardInstances[ids[0]!]!.selectedSubtype).toBe(
      firstRez ? "wall" : undefined,
    );
    expect(s.cardInstances[ids[1]!]!.selectedSubtype).toBeUndefined();
    expect(s.cardInstances[ids[1]!]!.rezzed).toBe(true);
    const replay = replayEvents(
      before,
      s.eventLog.slice(before.eventLog.length),
    );
    expect(replay.ok).toBe(true);
    if (replay.ok) expect(hashState(replay.state)).toBe(hashState(s));
  },
);

it("offers no type choice on Archives installation and chooses when its normal rez is accepted", () => {
  let { s } = fixture();
  const agenda = moveCorpCardToHq(s, 646);
  s = act(
    s,
    offered(
      s,
      (a) =>
        a.type === "install_card" &&
        a.source === agenda &&
        a.payload?.serverId === "new_remote",
    ),
  );
  s.cardInstances[agenda]!.advancementCounters = 5;
  s = act(
    s,
    offered(s, (a) => a.type === "score_agenda" && a.source === agenda),
  );
  const target = s.corp.hq.find(
    (id) => s.cardInstances[id]!.definitionId === 672,
  )!;
  removeEverywhere(s, target);
  s.corp.archives.push(target);
  Object.assign(s.cardInstances[target]!, {
    zone: { side: "corp", zone: "archives" },
    faceup: true,
    rezzed: false,
    selectedSubtype: "sentry",
  });
  const before = structuredClone(s);
  s = act(
    s,
    offered(
      s,
      (a) =>
        a.source === agenda &&
        a.payload?.targetCardId === target &&
        a.payload?.serverId === "hq",
    ),
  );
  expect(s.pendingChoice?.source).toBe("corp.archives_root_install_rez");
  const runnerTarget = () => {
    const index = s.corp.servers
      .find((x) => x.id === "hq")!
      .root.indexOf(target);
    return getPlayerView(s, "runner").servers.find((x) => x.id === "hq")!.root[
      index
    ]!;
  };
  expect(runnerTarget()).not.toHaveProperty("selectedSubtype");
  s = select(s, "rez");
  expect(s.pendingChoice?.source).toBe("corp.rez_ice_subtype");
  s = select(s, "code_gate");
  expect(s.cardInstances[target]!.rezzed).toBe(true);
  expect(runnerTarget().selectedSubtype).toBe("code_gate");
  const replay = replayEvents(before, s.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  if (replay.ok) expect(hashState(replay.state)).toBe(hashState(s));
});
