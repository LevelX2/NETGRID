import { listPublicCardViews } from "@netgrid/cards/server";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { presentation } from "../../test-utils/chronicle-run-start";
import { daemonInstall } from "../../../../packages/engine/src/test-fixtures/hosted-install-and-fort";
import {
  apply,
  applyChoice,
  applyChoices,
  setCardCounterForTest,
} from "../../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  runnerNegotiationFixture,
  wnsLicense,
} from "../../../../tests/cards/negotiated-exchange/fixture";
import { removeFromAllZones } from "../../../../packages/engine/src/game/state/zone-mutation";
import {
  fixture,
  play,
  addRunnerCard,
} from "../../../../tests/maintenance-window/through-the-sparks/fixture";

it("shows only the bound position and settled amounts for interrupted actions", () => {
  const { state, widow, targets } = daemonInstall();
  state.runner.clicks = 9;
  addRunnerCard(state, 388, "shell");
  let shell = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === "shell",
  );
  shell = apply(
    shell,
    "runner",
    (a) =>
      a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
      a.payload.targetCardId === widow,
  );
  setCardCounterForTest(shell, widow, "shell", 1);
  const target = apply(
    shell,
    "runner",
    (a) =>
      a.payload?.delayedInstallAbility === "remove_shell_counter" &&
      a.payload.targetCardId === widow,
  );
  const installed = applyChoice(
    target,
    "runner",
    target.pendingChoice!.options.find(
      (o) => o.value === "rig" && o.metadata?.targetIcePosition === 2,
    )!.id,
  );

  const start = fixture();
  const source = addRezzedCorpRootForTest(start, 129, "r1", "ray");
  const ice = addRezzedCorpIceForTest(start, 490, "r1", "wall");
  start.cardInstances[ice]!.advancementCounters = 2;
  const run = apply(
    start,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "r1",
  );
  run.timingPoint = "run.jack_out_window";
  const counters = apply(
    run,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
  const paid = applyChoices(counters, "corp", [
    counters.pendingChoice!.options[0]!.id,
  ]);
  const before = fixture();
  before.runner.credits = 10;
  addRunnerCard(before, 732, "pharmacy");
  const reward = play(
    apply(
      before,
      "runner",
      (a) => a.type === "install_card" && a.source === "pharmacy",
    ),
    "rd",
  );
  const resumed = applyChoice(reward, "runner", "draw");
  const wns = runnerNegotiationFixture(wnsLicense);
  wns.start.runner.credits = 12;
  removeFromAllZones(wns.start, wns.agenda);
  wns.start.corp.rd.unshift(wns.agenda);
  wns.start.cardInstances[wns.agenda]!.zone = { side: "corp", zone: "rd" };
  const dept = addRezzedCorpRootForTest(wns.start, 1014, "r4", "dept");
  const sysop = addRezzedCorpRootForTest(wns.start, 564, "r4", "sysop");
  const license = apply(
    wns.start,
    "runner",
    (a) => a.type === "install_card" && a.source === wns.source,
  );
  const started = apply(
    license,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === "rd",
  );
  const access = apply(started, "runner", (a) => a.type === "access_card");
  const stolen = apply(access, "runner", (a) => a.type === "steal_agenda");
  const prevented = applyChoice(
    stolen,
    "corp",
    "prevent:" + dept + ":" + sysop,
  );
  const accepted = applyChoice(stolen, "corp", "decline");
  const cards = listPublicCardViews();
  for (const locale of ["de", "en", "fr"] as const) {
    const byId = Object.fromEntries(
      cards.map((c) => [
        c.cardDefinitionId,
        { ...c, title: c.localizations?.[locale]?.title ?? c.title },
      ]),
    );
    for (const [s, actor] of [
      [target, "runner"],
      [counters, "corp"],
    ] as const) {
      const view = getPlayerView(s, actor);
      const choice = view.pendingChoice!;
      const labels = choice.options.map((o) =>
        choiceOptionPresentationLabel(choice, o, locale, byId, view),
      );
      expect(labels.length).toBe(s === target ? 4 : 2);
      if (s === target) {
        expect(JSON.stringify(choice)).not.toContain("installIceId");
        for (const secret of [byId[449]!.title, byId[457]!.title, ...targets])
          expect(labels.join(" ")).not.toContain(secret);
      }
      expect(new Set(labels).size).toBe(labels.length);
    }
    for (const side of ["corp", "runner"] as const) {
      const { render } = presentation(cards, locale, side);
      for (const stage of [
        target,
        installed,
        counters,
        paid,
        reward,
        resumed,
        stolen,
        prevented,
        accepted,
      ]) {
        const events = getPlayerView(stage, side).publicEvents.slice(-1);
        const line = render(events, "full");
        if (stage === prevented) {
          expect(line).toContain(byId[1014]!.title);
          expect(line).toContain(byId[564]!.title);
        }
        if (stage === accepted) expect(line).toContain(byId[wnsLicense]!.title);
        if (stage === stolen) expect(line).toContain("1");
        if (stage === target || stage === installed) {
          expect(line).toContain(byId[388]!.title);
          expect(line).toContain(byId[138]!.title);
        }
        if (stage === installed)
          expect(line).toContain(locale === "fr" ? "glace 2" : "ICE 2");
        if (stage === counters || stage === paid)
          expect(line).toContain(byId[129]!.title);
        if (stage === paid) expect(line).toMatch(/3 (?:[cC]redits|crédits)/);
        if (stage === reward || stage === resumed)
          expect(line).toContain(byId[732]!.title);
        if (stage === reward) expect(line).toContain(byId[731]!.title);
        if (stage === resumed) expect(line).toContain("3");
        for (const secret of [byId[449]!.title, byId[457]!.title, ...targets])
          expect(line).not.toContain(secret);
      }
    }
  }
});
