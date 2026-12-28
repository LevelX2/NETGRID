import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import { corpDiscard } from "../dumpster-cam/fixture";
import {
  apply,
  assertReplay,
  mediaWipeFixture,
  offer,
  remove,
  wipe,
} from "./fixture";

it("returns future actual HQ discards to being concealed when a targeted wipe lowers Cam from three to two", () => {
  const f = mediaWipeFixture({
    credits: 0,
    drawPile: 8,
    main: true,
    empty: true,
  });
  f.state.purgeableRunnerVirusCounters = { corp: { cam: 3 } };
  // Hold six cards after playing the operation, so both branches produce one mandatory discard.
  while (f.state.corp.hq.length > 7) {
    const id = f.state.corp.hq.find((id) => id !== f.source)!;
    f.state.corp.hq = f.state.corp.hq.filter((card) => card !== id);
    f.state.corp.rd.push(id);
    f.state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  while (f.state.corp.hq.length < 7) {
    const id = f.state.corp.rd.shift()!;
    f.state.corp.hq.push(id);
    f.state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const discarded = f.state.corp.hq.find((id) => id !== f.source)!;
  const opened = wipe(f.state, f.source);
  const cam = opened.pendingChoice!.options.find(
    (o) => o.metadata?.optionKind === "cam",
  )!;
  const control = remove(opened);
  const cleared = remove(opened, cam.id);
  expect(control.purgeableRunnerVirusCounters?.corp?.cam).toBe(3);
  expect(cleared.purgeableRunnerVirusCounters?.corp?.cam).toBe(2);
  for (const [before, visible] of [
    [control, true],
    [cleared, false],
  ] as const) {
    const choice = apply(
      before,
      offer(before, "corp", (a) => a.type === "end_turn"),
    );
    const after = corpDiscard(choice, discarded);
    expect(after.corp.archives).toContain(discarded);
    expect(after.cardInstances[discarded]?.faceup).toBe(visible);
    const archive = getPlayerView(after, "runner").servers.find(
      (s) => s.id === "archives",
    );
    const alreadyFaceup = choice.corp.archives.filter((id) => choice.cardInstances[id]!.faceup);
    const expectedFaceup = [...alreadyFaceup, ...(visible ? [discarded] : [])];
    expect(archive?.root.map((card) => [card.instanceId, card.known, card.definitionId])).toEqual(
      expectedFaceup.map((id, index) => [`archives-${index + 1}`, true, after.cardInstances[id]!.definitionId]),
    );
    expect(JSON.stringify(archive?.root)).not.toContain(JSON.stringify(discarded));
    const receipt = getPlayerView(after, "runner").publicEvents.at(-1)
      ?.publicPayload.faceupCorpHqDiscards;
    expect(receipt).toEqual(
      visible
        ? [{
            sourceDefinitionId: 1048,
            discardedDefinitionId: after.cardInstances[discarded]!.definitionId,
          }]
        : undefined,
    );
    assertReplay(f.state, after);
  }
});
