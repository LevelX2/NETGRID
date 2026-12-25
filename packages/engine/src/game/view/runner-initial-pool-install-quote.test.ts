import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState } from "../../index";
import {
  lookingGlassSetup,
  apply,
} from "../../test-fixtures/looking-glass-fixture";
import { visibleRunnerRunContinuationBoard } from "./runner-run-continuation-board";
import { visibleRunnerInitialPoolInstallQuote } from "./runner-initial-pool-install-quote";

it("quotes the native paid installation and every receiver without mutating or disclosing the source state", () => {
  const f = lookingGlassSetup();
  const before = hashState(f.before);
  const a = getLegalActions(f.before, "runner").find(
    (a) => a.type === "install_card" && a.source === f.glass,
  )!;
  const q = a.runnerInitialPoolInstallQuote!;
  expect(q).toMatchObject({
    complete: true,
    actionId: a.actionId,
    targetCardInstanceId: f.glass,
    costs: [{ clicks: 1, credits: 8 }],
  });
  if (!q.complete) throw Error(q.reason);
  const after = apply(
    f.before,
    "runner",
    (offer) => offer.actionId === a.actionId,
  );
  expect(q.after).toEqual(
    visibleRunnerRunContinuationBoard({
      ...after,
      stateVersion: f.before.stateVersion,
    }),
  );
  expect(
    q.after.own.rig!.find((c) => c.instanceId === f.glass)!.counterDisplays,
  ).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        amount: 2,
        creditPool: expect.objectContaining({
          refresh: {
            timing: "start_of_runner_turn",
            behavior: "replace_spent_credits",
            pendingReplacement: 0,
          },
        }),
      }),
    ]),
  );
  expect(hashState(f.before)).toBe(before);
  const beforeCorpView = getPlayerView(f.before, "corp");
  expect(JSON.stringify(beforeCorpView)).not.toContain(JSON.stringify(f.glass));
  expect(JSON.stringify(beforeCorpView)).not.toContain("runnerInitialPoolInstallQuote");
  const afterCorpView = getPlayerView(after, "corp");
  const installedRef = after.cardInstances[f.glass]!.publicInstallation;
  expect(installedRef).toMatch(/^installed-position-v2:\d+$/);
  expect(getPlayerView(after, "runner").own.rig!.find((card) => card.instanceId === f.glass))
    .toMatchObject({ known: true, definitionId: 1045 });
  const publicGlass = afterCorpView.opponent.rig!.filter((card) => card.instanceId === installedRef);
  expect(publicGlass).toHaveLength(1);
  expect(publicGlass[0]).toMatchObject({ known: true, definitionId: 1045 });
  expect(JSON.stringify(afterCorpView)).not.toContain(JSON.stringify(f.glass));
  expect(JSON.stringify(afterCorpView)).not.toContain("runnerInitialPoolInstallQuote");
  const visible = JSON.stringify(q);
  for (const id of f.before.corp.hq) expect(visible).not.toContain(id);
  expect(
    JSON.stringify(getPlayerView(f.before, "corp").legalActions),
  ).not.toContain("runnerInitialPoolInstallQuote");
});

it.each(["random", "choice", "new_information"] as const)(
  "leaves %s installation outcomes unknown, without numeric after-facts",
  (kind) => {
    const f = lookingGlassSetup();
    const a = getLegalActions(f.before, "runner").find(
      (a) => a.type === "install_card" && a.source === f.glass,
    )!;
    const q = visibleRunnerInitialPoolInstallQuote(f.before, a, () => {
      const after = structuredClone(f.state);
      if (kind === "random") after.randomCounter++;
      if (kind === "choice")
        after.pendingCorpDraw = {} as NonNullable<typeof after.pendingCorpDraw>;
      if (kind === "new_information") after.cardInstances[f.ice]!.faceup = true;
      return after;
    })!;
    expect(q.complete).toBe(false);
    expect(q).not.toHaveProperty("after");
  },
);
