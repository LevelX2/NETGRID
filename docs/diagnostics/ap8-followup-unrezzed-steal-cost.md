# AP8 follow-up: known, unrezzed agenda steal-cost protection

Status: open follow-up discovered on 2026-12-14 during the AP8d native
program-preservation review. This additional case was not among the recorded
CI failures. AP8 keeps the existing current-cost contracts and does not add a
prospective rez/steal-cost model.

## Reproduction and resource boundary

Use the native helpers in
`packages/ai/src/runtime/maintenance-window-final-two.native.test.ts`.
The Runner has 5 agenda points; remote `r1` contains the known 2-point
Corporate Boon (404), known but unrezzed Red Herrings (578), and Mongoose (645)
as its sole ICE. Clown (224) is the Runner's sole installed program.

| Resource or effect                                      | Value at the Mongoose decision    |
| ------------------------------------------------------- | --------------------------------- |
| Runner general credits                                  | 5; comparison case 7              |
| Run-only credits                                        | 0                                 |
| Mongoose program-retention payment                      | 2                                 |
| Red Herrings prospective rez price                      | 1 Corp credit; Corp can afford it |
| Red Herrings additional agenda steal price while rezzed | 5                                 |
| Remaining inner ICE                                     | None                              |

The Corp explicitly declines its **current** approach root-rez window through
the offered native action. The subsequent pass still leads to another root-rez
opportunity. This avoids accidentally testing a Corp decision instead of the
Runner's Mongoose decision.

Observed: at 5 credits, the Runner chooses the offered `continue_run` with
`payOrTrashProgramSubroutinePayment: 2`, preserving Clown and leaving 3 general
credits. If the Corp rezzes Red Herrings in the later window, the 5-credit steal
is no longer affordable. Declining the Mongoose payment loses Clown but leaves
the 5 credits required to preserve that winning continuation. At 7 credits,
paying 2 still leaves the required 5 credits, so retention remains compatible
with the same enemy response.

The following case can be inserted beside the existing Mongoose tests. It uses
their existing local helpers and deliberately asserts the desired future
response-aware behavior; the 5-credit variant currently fails with
`expected 2 to be +0`.

```ts
it.each([5, 7])(
  "follow-up: preserves the known goal against a later Red Herrings rez at %i credits",
  (credits) => {
    let state = fixture(`fixed-mongoose-${credits}-unrezzed`);
    const tax = state.corp.servers
      .find((server) => server.id === "r1")!
      .root.find((id) => state.cardInstances[id]!.definitionId === 578)!;
    state.cardInstances[tax]!.rezzed = false;
    installRunnerProgramForTest(state, 224);
    putCorpIceOnServer(state, "r1", 645);
    state.runner.credits = credits;
    state = encounterIce(state, "r1", 645);
    const decline = getLegalActions(state, "corp").find(
      (action) =>
        action.type === "decline_rez" &&
        action.payload?.runApproachRootRezPass === true,
    )!;
    const result = applyAction(state, {
      matchId: state.matchId,
      side: "corp",
      actionId: decline.actionId,
      clientKnownStateVersion: state.stateVersion,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    expect(state.activeSide).toBe("runner");
    expect(state.run?.phase).toBe("encounter_ice");
    expect(validateGameState(state).errors).toEqual([]);
    const decision = decide(state);
    expect(decision.a.payload?.payOrTrashProgramSubroutinePayment ?? 0).toBe(
      credits === 7 ? 2 : 0,
    );
  },
);
```

Run only that reproduction with:

```sh
corepack pnpm --filter @netgrid/ai exec vitest run src/runtime/maintenance-window-final-two.native.test.ts --maxWorkers=1 -t 'follow-up: preserves the known goal'
```

## Owner boundary and evidence

- `packages/ai/src/runner/run-window/program-preservation-assessment.ts`
  compares the actual native continuation boards through the shared remote
  payoff owner. The corrected quote provides the completed source pass, its
  actual Run pools, and `run.jack_out_window`.
- `packages/ai/src/known-remote-access-payoff.ts` uses that timing point and a
  server position to consider prospective access-effect rez opportunities.
  Agenda affordability separately calls `runnerAgendaStealCreditRequirement`.
- `packages/ai/src/run-analysis/runner-agenda-steal-cost.ts` deliberately reads
  current Engine facts: known agendas' `effectiveStealCostQuote`, otherwise
  `runnerAgendaStealCostQuote` plus known self-costs.
- `packages/engine/src/ability-engine/steal-cost-modifiers.ts` derives those
  costs from active modifiers and already persisted current-access snapshots.
  Unrezzed Red Herrings does not yet contribute its additional 5 credits.
- `packages/ai/src/runtime/known-corp-card-access-effect-projection.ts` projects
  prospective `accessEffects`; Red Herrings instead declares an
  `activeWhile: "rezzed"` `steal_cost` modifier in
  `packages/cards/src/specs/originalset-v1/onr_v1_366_red-herrings.card-spec.ts`.
  Its effect therefore does not enter that separate projection.

The 5-credit discrepancy was reproduced both before and after the AP8d
`runAfter.timingPoint` transport was added. The native Corp approach-pass setup
was the same in both runs. The later failed run included the corrected
`run.jack_out_window` consumer; timing transport alone therefore does not resolve
this separate case. This variation was not independently run on untouched
`106d07cc`; the relevant current-cost/prospective-access owners are unchanged by
AP8d. The existing rezzed Red Herrings cases at 5/7 credits remain unchanged and
pass, as do the native Rasmin, inner-ICE, Run-pool and Viral-15 regressions.

Follow-up acceptance should define how a known, affordable opposing rez response
affects the conditional continuation certificate, then bind its prospective
steal cost to the canonical Engine modifier/rez owners. Preserve exact current
quotes, distinguish affordable and unaffordable Corp responses, and verify
the 5/7-credit boundary through native rez, steal and replay. No future legal
action or hidden root identity should be invented by the AI.
