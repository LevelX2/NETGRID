import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import {
  hotPlugFixture,
  openHotPlug,
} from "../../../../../tests/cards/hot-plug-bay/fixture";
import { addRezzedCorpIceForTest } from "../../test-fixtures/index-test-helpers";
import { projectLegalActionForQuote } from "../action-quote-projection";
import { visibleRunnerPreEncounterInstallQuote } from "./runner-pre-encounter-install-quote";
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
  expect(JSON.stringify(beforeCorpView)).not.toContain(
    "runnerInitialPoolInstallQuote",
  );
  const afterCorpView = getPlayerView(after, "corp");
  const installedRef = after.cardInstances[f.glass]!.publicInstallation;
  expect(installedRef).toMatch(/^installed-position-v2:\d+$/);
  expect(
    getPlayerView(after, "runner").own.rig!.find(
      (card) => card.instanceId === f.glass,
    ),
  ).toMatchObject({ known: true, definitionId: 1045 });
  const publicGlass = afterCorpView.opponent.rig!.filter(
    (card) => card.instanceId === installedRef,
  );
  expect(publicGlass).toHaveLength(1);
  expect(publicGlass[0]).toMatchObject({ known: true, definitionId: 1045 });
  expect(JSON.stringify(afterCorpView)).not.toContain(JSON.stringify(f.glass));
  expect(JSON.stringify(afterCorpView)).not.toContain(
    "runnerInitialPoolInstallQuote",
  );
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

type InstallPreviewFixture = "initial" | "pre-encounter";

// Controlled synthetic public board; opponent identities are not disclosed
// by the preview. Actual offers and native install projection are used.
function previewFixture(kind: InstallPreviewFixture, concealed: boolean) {
  const opening =
    kind === "initial"
      ? lookingGlassSetup()
      : hotPlugFixture(false, "Simple Sentry ICE");
  const source = "before" in opening ? opening.before : opening.state;
  const first = addRezzedCorpIceForTest(source, 449, "rd", "preview-binding-a");
  const second = addRezzedCorpIceForTest(
    source,
    670,
    "rd",
    "preview-binding-b",
  );
  if (concealed) {
    for (const id of [first, second]) {
      source.cardInstances[id]!.rezzed = false;
      source.cardInstances[id]!.faceup = false;
    }
  }
  if ("before" in opening)
    return { state: source, target: opening.glass, first, second };
  return {
    state: openHotPlug(opening).state,
    target: opening.program,
    first,
    second,
  };
}

function nativePreview(
  kind: InstallPreviewFixture,
  state: GameState,
  target: string,
  change?: (after: GameState) => void,
) {
  const offer = getLegalActions(state, "runner").find(
    (a) =>
      a.type === "install_card" &&
      (kind === "initial" ? a.source === target : a.payload?.cardId === target),
  );
  if (!offer) throw Error("missing native fixture offer");
  const install = () => {
    const after = projectLegalActionForQuote(state, offer);
    change?.(after);
    return after;
  };
  return kind === "initial"
    ? visibleRunnerInitialPoolInstallQuote(state, offer, install)
    : visibleRunnerPreEncounterInstallQuote(state, offer, install);
}

it.each(["initial", "pre-encounter"] as const)(
  "preserves the native %s preview for indistinguishable synthetic boards and rejects changed public geometry",
  (kind) => {
    const f = previewFixture(kind, true);
    const before = hashState(f.state);
    const visibleBefore = getPlayerView(f.state, "runner");
    const quote = nativePreview(kind, f.state, f.target);
    expect(quote?.complete).toBe(true);
    // A controlled synthetic twin with the two unknown definitions exchanged,
    // not an actual change to a real match or an extra public reference.
    const twin = structuredClone(f.state);
    const first = twin.cardInstances[f.first]!;
    const second = twin.cardInstances[f.second]!;
    [first.definitionId, second.definitionId] = [
      second.definitionId,
      first.definitionId,
    ];
    expect(getPlayerView(twin, "runner")).toEqual(visibleBefore);
    expect(nativePreview(kind, twin, f.target)).toEqual(quote);

    const revealed = nativePreview(kind, f.state, f.target, (after) => {
      after.cardInstances[f.first]!.rezzed = true;
      after.cardInstances[f.first]!.faceup = true;
    });
    expect(revealed).toMatchObject({
      complete: false,
      reason: "unresolved_transition",
    });
    expect(revealed).not.toHaveProperty("after");

    const publicFixture = previewFixture(kind, false);
    const publicBefore = hashState(publicFixture.state);
    expect(
      nativePreview(kind, publicFixture.state, publicFixture.target)?.complete,
    ).toBe(true);
    const reordered = nativePreview(
      kind,
      publicFixture.state,
      publicFixture.target,
      (after) => {
        after.corp.servers.find((s) => s.id === "rd")!.ice.reverse();
      },
    );
    expect(reordered).toMatchObject({
      complete: false,
      reason: "unresolved_transition",
    });
    expect(reordered).not.toHaveProperty("after");

    // Keep the caller-specific boundaries separate from the shared board guard.
    const callerBoundary = nativePreview(kind, f.state, f.target, (after) => {
      if (kind === "initial") after.corp.rd.reverse();
      else after.runner.clicks++;
    });
    expect(callerBoundary).toMatchObject({
      complete: false,
      reason: "unresolved_transition",
    });
    expect(callerBoundary).not.toHaveProperty("after");
    expect(hashState(f.state)).toBe(before);
    expect(getPlayerView(f.state, "runner")).toEqual(visibleBefore);
    expect(hashState(publicFixture.state)).toBe(publicBefore);
  },
);
