import { expect, it } from "vitest";
import { getPlayerView } from "../../index";
import { assertCorpDiscardReplay } from "../../test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  applyChoice,
  applyChoices,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  fundedReclamation,
  priorityWithScrapEater,
} from "../../test-fixtures/scored-agenda-continuations";

it.each([true, false])(
  "preserves the Scrap Eater choice after Priority Requisition (host %s)",
  (host) => {
    const { start, ice, target } = priorityWithScrapEater();
    const scored = apply(start, "corp", (a) => a.type === "score_agenda");
    const option = scored.pendingChoice!.options.find((o) =>
      o.id.startsWith("rez_" + ice + "_"),
    )!;
    const rezzed = applyChoice(scored, "corp", option.id);
    expect(rezzed.pendingChoice).toMatchObject({
      source: "corp.archives_ice_host_rez",
      sourceCardInstanceId: ice,
      side: "corp",
    });
    expect(rezzed.cardInstances[ice]?.rezzed).toBe(true);
    const event = rezzed.eventLog.at(-1)!.publicPayload;
    expect(event).toMatchObject({
      scoredAgendaFreeRezSourceDefinitionId: 424,
      scoredAgendaFreeRezPosition: 0,
      scoredAgendaFreeRezTargetDefinitionId: 1319,
      archivesIceHostChoiceOpened: true,
    });
    expect(event).not.toHaveProperty("scoredAgendaFreeRezTarget");
    expect(rezzed.corp.credits).toBe(scored.corp.credits);
    expect(
      getPlayerView(rezzed, "runner").pendingChoice?.options ?? [],
    ).toHaveLength(0);
    const done = applyChoices(rezzed, "corp", host ? ["card_" + target] : []);
    expect(done.pendingChoice).toBeUndefined();
    expect(done.cardInstances[target]?.hostedOn).toBe(host ? ice : undefined);
    expect(done.corp.archives.includes(target)).toBe(!host);
    expect(done.corp.credits).toBe(scored.corp.credits);
    assertCorpDiscardReplay(start, done);
  },
);

it.each([
  [439, false, 1],
  [441, true, 1],
  [441, false, 0],
] as const)(
  "uses the Government Contract remainder after Data Fort Reclamation (ICE %i, second install %s)",
  (first, second, paid) => {
    const { start, firstIce, next, funded } = fundedReclamation(first);
    expect(funded.corpTemporaryInstallRezCredits?.remaining).toBe(3);
    const scored = apply(funded, "corp", (a) => a.type === "score_agenda");
    const installed = applyChoices(
      scored,
      "corp",
      (second ? [firstIce, next] : [firstIce]).map((id) => "card_" + id),
    );
    const rezzed = applyChoice(
      installed,
      "corp",
      installed.pendingChoice!.options[0]!.id,
    );
    expect(rezzed.cardInstances[firstIce]?.rezzed).toBe(true);
    expect(rezzed.corp.credits).toBe(funded.corp.credits - paid);
    expect(rezzed.corpTemporaryInstallRezCredits?.remaining).toBe(3 - paid);
    expect(rezzed.eventLog.at(-1)?.publicPayload).toMatchObject({
      corpCreditsSpent: paid,
      temporaryCreditsSpent: 10,
    });
    const done = second ? applyChoices(rezzed, "corp", []) : rezzed;
    expect(done.pendingChoice).toBeUndefined();
    if (second) expect(done.cardInstances[next]?.rezzed).toBe(false);
    expect(done.corp.credits).toBe(funded.corp.credits - paid);
    const ended = apply(done, "corp", (a) => a.type === "end_turn");
    expect(ended.corpTemporaryInstallRezCredits).toBeUndefined();
    expect(ended.corp.credits).toBe(start.corp.credits);
    assertCorpDiscardReplay(start, ended);
  },
);
