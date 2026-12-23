import { describe, expect, it } from "vitest";
import {
  CHOICE_BINDING_KEYS,
  bindChoiceSource,
  readChoiceBindings,
  readCompleteChoiceBindings,
  type ChoiceBindingKey,
  type ChoiceBindings,
} from "./choice-bindings";

/** Frozen notation. A changed text breaks stored matches and replays. */
const WIRE_FORMAT: {
  readonly [K in ChoiceBindingKey]: readonly [ChoiceBindings<K>, string];
} = {
  "classic.corporate_shuffle_hq_to_rd": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "classic.corporate_shuffle_hq_to_rd:card_1:7",
  ],
  "corp.installed_archives_recovery": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "corp.installed_archives_recovery:card_1:7",
  ],
  "corp_hand_archive.access_recovery": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.access_recovery:card_1",
  ],
  "corp_hand_archive.archives_bottom": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.archives_bottom:card_1",
  ],
  "corp_hand_archive.discard_gain_draw": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.discard_gain_draw:card_1",
  ],
  "corp_hand_archive.draw_bottom": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.draw_bottom:card_1",
  ],
  "corp_hand_archive.draw_discard": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.draw_discard:card_1",
  ],
  "corp_hand_archive.hq_before_access": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.hq_before_access:card_1",
  ],
  "corp_hand_archive.rd_reorder_draw": [
    { sourceCardId: "card_1" },
    "corp_hand_archive.rd_reorder_draw:card_1",
  ],
  "hidden_zone.conceal_and_reorder_installed_ice": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.conceal_and_reorder_installed_ice:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.guess:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.hide:card_1:7",
  ],
  "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "hidden_zone.secret_spend_guess_then_targeted_bypass_run.target:card_1:7",
  ],
  "hidden_zone.successful_run_fort_ice_reorder": [
    { sourceCardId: "card_1", serverId: "r2", stateVersion: 7 },
    "hidden_zone.successful_run_fort_ice_reorder:card_1:r2:7",
  ],
  "p3_36.show_hq_agendas_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      creditPerAgenda: 1,
      stateVersion: 7,
    },
    "p3_36.show_hq_agendas_for_credits:card_1:322:1:7",
  ],
  "p3_37.look_top_stack_order_remainder": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "p3_37.look_top_stack_order_remainder:card_1:7",
  ],
  "p3_37.look_top_stack_take_matching": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      count: 5,
      allowedTypes: ["program", "hardware"],
      costPerTaken: 0,
      reveal: "reveal",
      remainder: "bottom",
      stateVersion: 7,
    },
    "p3_37.look_top_stack_take_matching:card_1:322:5:program,hardware:0:reveal:bottom:7",
  ],
  "p3_37.runner_stack_top5_choose_one_arrange_rest": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "p3_37.runner_stack_top5_choose_one_arrange_rest:card_1:7",
  ],
  "p3_37.search_stack_to_grip": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "any_card",
      reveal: "private",
      shuffle: "shuffle",
      stateVersion: 7,
    },
    "p3_37.search_stack_to_grip:card_1:322:any_card:private:shuffle:7",
  ],
  "p3_37.search_trash_to_grip": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "resource",
      stateVersion: 7,
    },
    "p3_37.search_trash_to_grip:card_1:322:resource:7",
  ],
  "p3_38.look_top_stack_show_to_corp_then_install_matching": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      topCardIds: ["a", "b"],
      stateVersion: 7,
    },
    "p3_38.look_top_stack_show_to_corp_then_install_matching:card_1:322:a,b:7",
  ],
  "p3_38.revealed_stack_program_install_corp_review": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      topCardIds: [],
      stateVersion: 7,
    },
    "p3_38.revealed_stack_program_install_corp_review:card_1:322::7",
  ],
  "p3_38.search_stack_install": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      filter: "program",
      installCost: "free",
      shuffle: "shuffle",
      stateVersion: 7,
    },
    "p3_38.search_stack_install:card_1:322:program:free:shuffle:7",
  ],
  "p3_38.stack_or_trash_program_install": [
    { sourceDefinitionId: 322, sourceZone: "heap", stateVersion: 7 },
    "p3_38.stack_or_trash_program_install::322:heap:7",
  ],
  "p3_38.stack_or_trash_program_install_source": [
    { sourceCardId: "card_1", sourceDefinitionId: 322, stateVersion: 7 },
    "p3_38.stack_or_trash_program_install_source:card_1:322:7",
  ],
  "p3_47.runner_grip_trash_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      max: 5,
      gainPerTrashed: 2,
      stateVersion: 7,
    },
    "p3_47.runner_grip_trash_for_credits:card_1:322:5:2:7",
  ],
  "p3_47.runner_installed_trash_for_credits": [
    {
      sourceCardId: "card_1",
      sourceDefinitionId: 322,
      min: 0,
      gainPerTrashed: 2,
      stateVersion: 7,
    },
    "p3_47.runner_installed_trash_for_credits:card_1:322:0:2:7",
  ],
  "runner.installed_resource_trash_for_credits": [
    { sourceCardId: "card_1", creditGain: 2, stateVersion: 7 },
    "runner.installed_resource_trash_for_credits:card_1:2:7",
  ],
  "runner.program_free_memory": [
    { targetCardId: "card_2", sourceCardId: "card_1", stateVersion: 7 },
    "runner.program_free_memory:card_2:card_1:7",
  ],
  "runner.program_install_memory": [
    {
      kind: "nonsearch",
      targetCardId: "card_2",
      automaticFreedMemory: 1,
      originalChoiceId: "choice_7",
      originalChoiceSource: "v1911.aujourdoui_top5:card_1:6",
    },
    "runner.program_install_memory:nonsearch:card_2:1:choice_7:v1911.aujourdoui_top5%3Acard_1%3A6",
  ],
  "runner.stack_search_to_grip": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "runner.stack_search_to_grip:card_1:7",
  ],
  "runner.successful_hq_run_corp_pay_to_retain_hq": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "runner.successful_hq_run_corp_pay_to_retain_hq:card_1:7",
  ],
  "scored_agenda.hq_agenda_shuffle_credits": [
    { sourceCardId: "card_1", creditPerAgendaPoint: 3, stateVersion: 7 },
    "scored_agenda.hq_agenda_shuffle_credits:card_1:3:7",
  ],
  "v098.arrange_stack_top2": [{ stateVersion: 7 }, "v098.arrange_stack_top2:7"],
  "v098.search_stack": [{ stateVersion: 7 }, "v098.search_stack:7"],
  "v1911.arrange_stack_top2": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.arrange_stack_top2:card_1:7",
  ],
  "v1911.aujourdoui_top5": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.aujourdoui_top5:card_1:7",
  ],
  "v1911.corp_rd_arrange_top2": [
    { sourceIceId: "ice_1", subroutineIndex: 0, stateVersion: 7 },
    "v1911.corp_rd_arrange_top2:ice_1:0:7",
  ],
  "v1911.hidden_stack_program_install": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1911.hidden_stack_program_install:card_1:7",
  ],
  "v1911.search_stack": [{ stateVersion: 7 }, "v1911.search_stack:7"],
  "v1911.search_stack_card": [{ stateVersion: 7 }, "v1911.search_stack_card:7"],
  "v1911.temporary_program_install_heap_install": [
    { stateVersion: 7 },
    "v1911.temporary_program_install_heap_install:7",
  ],
  "v1911.temporary_program_install_stack_install": [
    { stateVersion: 7 },
    "v1911.temporary_program_install_stack_install:7",
  ],
  "v1912.search_stack": [{ stateVersion: 7 }, "v1912.search_stack:7"],
  "v1915.revealed_stack_program_install": [
    { sourceCardId: "card_1", topCardIds: ["a", "b"], stateVersion: 7 },
    "v1915.revealed_stack_program_install:card_1:a,b:7",
  ],
  "v1917.corp_hq_agenda_reveal": [
    { sourceCardIds: ["a", "b"], stateVersion: 7 },
    "v1917.corp_hq_agenda_reveal:a,b:7",
  ],
  "v1922.corp_archives_to_hq": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.corp_archives_to_hq:card_1:7",
  ],
  "v1922.corp_rd_arrange_top5": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.corp_rd_arrange_top5:card_1:7",
  ],
  "v1922.runner_grip_trash_gain_credits": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_grip_trash_gain_credits:card_1:7",
  ],
  "v1922.runner_installed_trash_gain_credits": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_installed_trash_gain_credits:card_1:7",
  ],
  "v1922.runner_stack_top5_choose_one_arrange_rest": [
    { sourceCardId: "card_1", stateVersion: 7 },
    "v1922.runner_stack_top5_choose_one_arrange_rest:card_1:7",
  ],
};

function check<K extends ChoiceBindingKey>(key: K): void {
  const [bindings, source] = WIRE_FORMAT[key];
  expect(bindChoiceSource(key, bindings)).toBe(source);
  expect(readCompleteChoiceBindings(source, key)).toEqual(bindings);
  expect(readChoiceBindings(source, key)).toEqual(bindings);
  expect(readCompleteChoiceBindings(`${source}:more`, key)).toBeUndefined();
}

describe("choice bindings", () => {
  it("writes and reads every layout in its stored notation", () => {
    for (const key of CHOICE_BINDING_KEYS) check(key);
  });

  it("reads only the requested kind", () => {
    const source = "p3_38.stack_or_trash_program_install_source:card_1:322:7";
    expect(
      readChoiceBindings(source, "p3_38.stack_or_trash_program_install"),
    ).toBeUndefined();
    expect(
      readChoiceBindings(
        source,
        "p3_38.stack_or_trash_program_install",
        "p3_38.stack_or_trash_program_install_source",
      )?.sourceDefinitionId,
    ).toBe(322);
    expect(readChoiceBindings(undefined, "v098.search_stack")).toBeUndefined();
  });

  it("reports missing and malformed bindings one by one", () => {
    const key = "p3_47.runner_grip_trash_for_credits";
    for (const token of ["1.5", "-1", "01", "1e3", "NaN", "", " 1"]) {
      const source = `${key}:card_1:322:${token}:2:7`;
      expect(readChoiceBindings(source, key)).toEqual({
        sourceCardId: "card_1",
        sourceDefinitionId: 322,
        max: undefined,
        gainPerTrashed: 2,
        stateVersion: 7,
      });
      expect(readCompleteChoiceBindings(source, key)).toBeUndefined();
    }
    expect(readChoiceBindings(key, key)?.sourceCardId).toBeUndefined();
    expect(readCompleteChoiceBindings(`${key}:card_1`, key)).toBeUndefined();
  });

  it("refuses to write bindings that could not be read back", () => {
    const write = (sourceCardId: string, stateVersion: number) => () =>
      bindChoiceSource("v1911.aujourdoui_top5", { sourceCardId, stateVersion });
    expect(write("card:1", 7)).toThrow("choice_binding_invalid");
    expect(write("", 7)).toThrow("choice_binding_invalid");
    expect(write("card_1", 1.5)).toThrow("choice_binding_invalid");
    expect(write("card_1", -1)).toThrow("choice_binding_invalid");
  });
});
