import { expect, it } from "vitest";
import { getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { listPublicCardViews } from "@netgrid/cards/server";
import { projectChronicleSequences, type PublicGameEvent } from "@netgrid/shared";
import { fixture, add, apply, offer, play, choose, installOption } from "../../../tests/maintenance-window/look-what-turned-up/fixture";
import { applyChoice } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chronicleSequencePresentation } from "../features/chronicle/model/sequence-presentation";
import { formatChronicleEvent } from "../features/chronicle/model/event";
import { presentation } from "../test-utils/chronicle-run-start";
import { markupAttributes } from "../test-utils/markup";

it("keeps a native parent and replacement distinct, and settles only continuous parent contributions", () => {
  let initial = fixture();
  initial.runner.clicks = 2;
  add(initial, 369, "crash");
  initial = apply(initial, offer(initial, "runner", a => a.type === "install_card" && a.source === "crash"));
  add(initial, "Corrosion", "program", "stack");
  const opening = play(initial);
  expect(opening.pendingChoice?.presentationKey).toBe("crash_draw");
  const selected = opening.pendingChoice!.options.find(o => o.id.startsWith("top_") && !String(o.value).startsWith("program:"))!;
  const offered = applyChoice(opening, "runner", selected.id);
  const completed = choose(offered, [installOption(offered, "program")]);
  const cards = listPublicCardViews();
  for (const side of ["runner", "corp"] as const) {
    const events = getPlayerView(completed, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
    const raw = structuredClone(events), [start, middle, end] = events;
    expect(events).toHaveLength(3);
    expect(start!.publicPayload.chronicleParts).toMatchObject([
      { startId: 1, step: 0, receipt: { kind: "drawInstall" } },
      { startId: 0, step: 0, receipt: { kind: "drawReplacementOpened" } },
    ]);
    const result = projectChronicleSequences(events);
    expect(result.diagnostics).toEqual([]);
    expect(result.sequences).toHaveLength(2);
    const parent = result.sequences.find(s => s.steps[0]!.part.receipt.kind === "drawInstall")!;
    expect(parent.steps.map(s => s.part.step)).toEqual([0, 1, 2]);
    for (const step of [opening, offered, completed]) {
      const replay = replayEvents(initial, step.eventLog.slice(initial.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(replay.actualFinalStateHash).toBe(hashState(step));
      const publicEvents = getPlayerView(step, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion);
      expect(getPlayerView(replay.state, side).publicEvents.filter(e => e.stateVersionAfter > initial.stateVersion)).toEqual(publicEvents);
      for (const event of publicEvents) {
        expect(event.publicPayload).not.toHaveProperty("drawInstallChronicle");
        for (const part of event.publicPayload.chronicleParts ?? [])
          expect(part).not.toHaveProperty("lastReportedStateVersion");
      }
    }
    const plan = chronicleSequencePresentation(events);
    expect(plan.present(start!).settledReceipts?.has("drawInstall")).toBe(true);
    expect(plan.present(middle!).settledReceipts?.has("drawInstall")).toBe(true);
    expect(plan.present(end!).settledReceipts?.has("drawInstall")).not.toBe(true);
    const undo = chronicleSequencePresentation(events.slice(0, -1));
    expect(undo.present(start!).settledReceipts?.has("drawInstall")).not.toBe(true);
    const variants: PublicGameEvent[][] = [events.slice(1), [start!, end!]];
    for (const mutation of ["origin", "step", "source"] as const) {
      const bad = structuredClone(events);
      const part = bad[2]!.publicPayload.chronicleParts!.find(p => p.receipt.kind === "drawInstall")!;
      if (mutation === "origin") part.originStateVersion++;
      if (mutation === "step") part.step = 1;
      if (mutation === "source") part.sourceDefinitionId = 720;
      variants.push(bad);
    }
    for (const variant of variants) {
      const projection = chronicleSequencePresentation(variant);
      expect(projection.diagnostics.length).toBeGreaterThan(0);
      for (const event of variant)
        expect(projection.present(event).settledReceipts?.has("drawInstall")).not.toBe(true);
    }
    const invalid = structuredClone(events);
    invalid[2]!.publicPayload.drawInstallDrawnCount = -1;
    const rejected = chronicleSequencePresentation(invalid);
    expect(rejected.diagnostics.map(d => d.code)).toContain("invalid_receipt");
    expect(rejected.present(invalid[2]!).publicPayload.drawInstallStatus).toBeUndefined();
    expect(invalid[2]!.publicPayload.drawInstallDrawnCount).toBe(-1);
    const revised = structuredClone(events);
    revised[2]!.historyRevision = 2;
    expect(chronicleSequencePresentation(revised).present(revised[0]!).settledReceipts?.has("drawInstall")).toBe(true);
    for (const locale of ["de", "en", "fr"] as const) {
      const view = presentation(cards, locale, side);
      for (const mode of ["simple", "medium", "full"] as const) {
        const html = view.renderMarkup(events, mode);
        const duplicateHtml = view.renderMarkup([start!, start!, middle!, end!], mode);
        expect(duplicateHtml).toBe(html);
        const labels = markupAttributes(html, "span", "aria-label");
        const originLabel = view.show(start!).actionUse!.title;
        expect(labels.filter(label => label === originLabel)).toHaveLength(1);
      }
    }
    const german = presentation(cards, "de", side);
    for (const event of events)
      expect(formatChronicleEvent(event, side, { cardPresentationsById: german.cardPresentationsById }).title).toBe(german.show(event).title);
    expect(events).toEqual(raw);
  }
});
