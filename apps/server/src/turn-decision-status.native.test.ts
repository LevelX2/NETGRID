import { expect, it } from "vitest";
import type { LegalAction, Side } from "@netgrid/shared";
import {
  InMemoryMatchStorage,
  MultiplayerService,
  type SidePayload,
} from "./multiplayer";

type Session = { side: Side; sessionToken: string };
async function bootstrap(
  service: MultiplayerService,
  matchId: string,
  seat: Session,
): Promise<SidePayload> {
  const view = await service.bootstrap(matchId, seat.side, seat.sessionToken);
  if ("error" in view) throw Error(view.error.message);
  expect("playerView" in view).toBe(true);
  return view as SidePayload;
}
async function submit(
  service: MultiplayerService,
  matchId: string,
  seat: Session,
  filter: (action: LegalAction) => boolean,
  key: string,
  optionId?: string,
) {
  const before = await bootstrap(service, matchId, seat);
  const action = before.playerView.legalActions.find(filter);
  expect(
    action,
    `${seat.side} ${before.playerView.timingPoint} ${before.playerView.legalActions.map((a) => a.type).join(",")}`,
  ).toBeDefined();
  const result = await service.submitAction({
    matchId,
    ...seat,
    actionId: action!.actionId,
    clientKnownStateVersion: before.playerView.stateVersion,
    clientKnownMatchVersion: before.matchVersion,
    idempotencyKey: key,
    ...(optionId === undefined
      ? {}
      : {
          selectedChoices: {
            choiceId: before.playerView.pendingChoice!.choiceId,
            selectedOptionIds: [optionId],
          },
        }),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.actorPayload;
}
async function submitChoice(
  service: MultiplayerService,
  matchId: string,
  seat: Session,
  optionId: string,
  key: string,
) {
  return submit(
    service,
    matchId,
    seat,
    (a) => a.type === "resolve_choice",
    key,
    optionId,
  );
}

it("reports the actual untimed decision owner through the no-ICE HQ start, fort pass and access", async () => {
  const service = new MultiplayerService(new InMemoryMatchStorage(), {
    now: () => "2026-12-28T10:00:00Z",
  });
  try {
    const created = await service.createMatch({
      hostSide: "corp",
      settings: { playerClock: { mode: "none" } },
    });
    const matchId = created.matchId;
    const joined = await service.joinMatch(matchId, {
      token: new URL(created.joinUrl!).searchParams.get("joinToken")!,
    });
    if ("error" in joined) throw Error(joined.error.message);
    const corp = {
        side: created.hostSide,
        sessionToken: created.hostSessionToken,
      },
      runner = { side: joined.side, sessionToken: joined.sessionToken };
    // Native setup choices, not forced gameState mutation.
    for (const seat of [runner, corp]) {
      const view = await bootstrap(service, matchId, seat);
      if (view.playerView.pendingChoice?.side === seat.side) {
        const keep =
          view.playerView.pendingChoice.options.find((o) => o.id === "keep") ??
          view.playerView.pendingChoice.options[0]!;
        await submitChoice(
          service,
          matchId,
          seat,
          keep.id,
          `setup-${seat.side}`,
        );
      }
    }
    await submit(
      service,
      matchId,
      corp,
      (a) => a.type === "mandatory_draw",
      "status-draw",
    );
    await submit(
      service,
      matchId,
      corp,
      (a) => a.type === "end_turn",
      "status-end",
    );
    const discard = await bootstrap(service, matchId, corp);
    if (discard.playerView.pendingChoice?.side === "corp")
      await submitChoice(
        service,
        matchId,
        corp,
        discard.playerView.pendingChoice.options[0]!.id,
        "status-discard",
      );
    await service.setWindowHoldMode({ matchId, ...corp }, "reinforced");
    await service.setWindowHoldMode({ matchId, ...runner }, "reinforced");
    const views = async (side: Side) => {
      const both = await Promise.all([
        bootstrap(service, matchId, corp),
        bootstrap(service, matchId, runner),
      ]);
      expect(both[0].matchVersion).toBe(both[1].matchVersion);
      expect(both[0].playerView.stateVersion).toBe(
        both[1].playerView.stateVersion,
      );
      for (const payload of both)
        expect(payload.playerClock).toMatchObject({
          mode: "none",
          decisionOwnerSide: side,
        });
      return both;
    };
    await submit(
      service,
      matchId,
      runner,
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      "status-run",
    );
    let [c, r] = await views("corp");
    expect(c.playerView.pendingChoice?.presentationKey).toBe(
      "start_run_redirect",
    );
    expect(c.playerView.run?.phase).toBe("approach_ice");
    expect(c.playerView.run?.position?.kind).toBe("server");
    expect(r.playerView.legalActions).toEqual([]);
    await submitChoice(service, matchId, corp, "pass", "status-redirect");
    [c, r] = await views("corp");
    expect(c.playerView.timingPoint).toBe("run.approach_ice");
    expect(c.playerView.legalActions.map((a) => a.type)).toEqual([
      "decline_rez",
    ]);
    expect(r.playerView.legalActions).toEqual([]);
    await submit(
      service,
      matchId,
      corp,
      (a) => a.type === "decline_rez",
      "status-close-start",
    );
    [c, r] = await views("corp");
    expect(c.playerView.activeSide).toBe("runner");
    expect(r.playerView.activeSide).toBe("runner");
    expect(c.playerView.timingPoint).toBe("run.jack_out_window");
    expect(
      c.playerView.legalActions.map((a) => [
        a.type,
        a.payload?.runFortPassPass,
      ]),
    ).toEqual([["decline_rez", true]]);
    expect(r.playerView.legalActions).toEqual([]);
    await submit(
      service,
      matchId,
      corp,
      (a) => a.type === "decline_rez" && a.payload?.runFortPassPass === true,
      "status-fort-pass",
    );
    [c, r] = await views("runner");
    expect(r.playerView.timingPoint).toBe("run.jack_out_window");
    expect(r.playerView.legalActions.map((a) => a.type).sort()).toEqual([
      "continue_run",
      "jack_out",
    ]);
    expect(c.playerView.legalActions).toEqual([]);
    await submit(
      service,
      matchId,
      runner,
      (a) => a.type === "continue_run",
      "status-continue",
    );
    [c, r] = await views("corp");
    expect(c.playerView.timingPoint).toBe("run.movement_rez_window");
    expect(
      c.playerView.legalActions.some(
        (a) => a.type === "decline_rez" && a.payload?.runRootRezPass === true,
      ),
    ).toBe(true);
    await submit(
      service,
      matchId,
      corp,
      (a) => a.type === "decline_rez" && a.payload?.runRootRezPass === true,
      "status-root-pass",
    );
    [c, r] = await views("runner");
    // Reinforced Runner access-start is a real additional checkpoint.
    expect(r.playerView.timingPoint).toBe("game.checkpoint");
    expect(
      r.playerView.legalActions.some(
        (a) =>
          a.type === "continue_run" &&
          a.payload?.hiddenRunnerResourceAccessStartContinue === true,
      ),
    ).toBe(true);
    expect(c.playerView.legalActions).toEqual([]);
    await submit(
      service,
      matchId,
      runner,
      (a) =>
        a.type === "continue_run" &&
        a.payload?.hiddenRunnerResourceAccessStartContinue === true,
      "status-access-start",
    );
    [c, r] = await views("runner");
    expect(r.playerView.timingPoint).toBe("access.resolve_card");
    expect(r.playerView.run?.phase).toBe("access");
    expect(c.playerView.run?.phase).toBe("access");
  } finally {
    service.closeStorage();
  }
});
