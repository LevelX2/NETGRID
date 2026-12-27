import type { GameState } from "../../packages/shared/src/index";
import {
  addInstalledRunnerProgramForTest, addRezzedCorpIceForTest, addRezzedCorpRootForTest,
} from "../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, choose, main, offer, start } from "../maintenance-window/switchyard/fixture";

export function spendLimitSetup(
  options: {
    hidden?: boolean; copies?: number; ice?: number; move?: boolean;
    breaker?: boolean; credits?: number; siren?: boolean;
  } = {},
) {
  const f = start(main({ donors: options.move ? [622] : [] }), state => {
    state.runner.credits = options.credits ?? 8;
    for (let i = 0; i < (options.copies ?? 1); i++) {
      const id = addRezzedCorpRootForTest(state, 124, "r1", "limit" + i);
      if (options.hidden) {
        state.cardInstances[id]!.rezzed = false;
        state.cardInstances[id]!.faceup = false;
      }
    }
    if (options.siren) addRezzedCorpRootForTest(state, 132, "r2", "redirect");
    if (options.ice) addRezzedCorpIceForTest(state, options.ice, "r1", "outer");
    if (options.breaker) addInstalledRunnerProgramForTest(state, 629, "lattice");
  });
  return { initial: f.initial, opened: f.state };
}

export function selectRunOption(state: GameState, prefix: string) {
  const option = state.pendingChoice!.options.find(o => o.id.startsWith(prefix));
  if (!option) throw Error("Run option missing " + prefix);
  return choose(state, option.id);
}

export function runWithBreaker(announced: number) {
  const { initial, opened } = spendLimitSetup({ ice: 473, breaker: true });
  const declared = choose(opened, "spend_" + announced);
  let state = declared;
  for (const type of ["pump_breaker", "break_subroutine", "continue_run", "jack_out"] as const)
    state = apply(state, offer(state, "runner", a => a.type === type));
  return { initial, opened, declared, result: state };
}

export function runWithAccess(announced: number) {
  const { initial, opened } = spendLimitSetup();
  const declared = choose(opened, "spend_" + announced);
  let state = declared;
  for (const type of ["access_card", "decline_trash", "access_card", "trash_accessed_card"] as const)
    state = apply(state, offer(state, "runner", a => a.type === type));
  return { initial, opened, declared, result: state };
}
