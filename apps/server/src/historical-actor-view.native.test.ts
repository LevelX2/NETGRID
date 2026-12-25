import { expect, it } from "vitest";
import { getPlayerView } from "@netgrid/engine";
import { nativeInput } from "../../../tests/maintenance-window/final-support/fixture";
import { endTurn } from "../../../tests/maintenance-window/lena-pays-on-time/fixture";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture,
  apply,
  offer,
  start,
  reachWindow,
  assertReplay,
} from "../../../tests/maintenance-window/the-walls-have-ears/fixture";
import { historicalActorView } from "./historical-actor-view";

it("keeps the accessed copy after an earlier root leaves without exposing a third identical card", () => {
  const initial = fixture(0);
  const first = addRezzedCorpRootForTest(initial, 722, "r1", "a");
  const second = addRezzedCorpRootForTest(initial, 722, "r1", "b");
  Object.assign(initial.cardInstances[second]!, {
    rezzed: false,
    faceup: false,
  });
  // A third copy is installed only after the observation.
  const third = addCorpCardToHqForTest(initial, 722, "c");
  let s = reachWindow(start(initial, "r1"));
  const access = () => {
    s = apply(
      s,
      offer(s, "runner", (a) => a.type === "access_card"),
    );
  };
  const decline = () => {
    s = apply(
      s,
      offer(s, "runner", (a) => a.type === "decline_trash"),
    );
  };
  access();
  decline();
  access();
  const ai = () => nativeInput(s, "runner");
  const snapshot = () => historicalActorView(s, "runner", ai());
  const accessInput = ai();
  const secondRef = s.cardInstances[second]!.publicInstallation;
  expect(secondRef).toMatch(/^installed-position-v2:/);
  expect(snapshot().run?.agendaImpactQuote?.sourceCardInstanceId).toBe(
    secondRef,
  );
  expect(getPlayerView(s, "runner").run?.agendaImpactQuote).toBeUndefined();
  decline();
  expect(s.run).toBeUndefined();
  expect(() => historicalActorView(s, "runner", accessInput)).toThrow(
    "ai_trace_runner_view_binding_mismatch",
  );
  const root = () => snapshot().servers.find((v) => v.id === "r1")!.root;
  expect(root()[1]).toMatchObject({
    instanceId: secondRef,
    known: true,
    rezzed: false,
  });
  expect(
    getPlayerView(s, "runner").servers.find((v) => v.id === "r1")!.root[1]
      ?.known,
  ).toBe(false);
  s = endTurn(s, "runner");
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === third &&
        a.payload?.serverId === "r1",
    ),
  );
  s = endTurn(s, "corp");
  expect(root()[2]?.known).toBe(false);
  s = reachWindow(start(s, "r1"));
  access();
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "trash_accessed_card" && a.source === first,
    ),
  );
  expect(root()).toMatchObject([
    { known: true, instanceId: secondRef },
    { known: false },
  ]);
  expect(JSON.stringify(root())).not.toContain(third);
  expect(JSON.stringify(root())).not.toContain(second);
  assertReplay(initial, s);
});
