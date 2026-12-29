import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { expect, it } from "vitest";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  choiceOptionPresentationLabel,
  choicePromptPresentationLabel,
} from "../../../apps/web/app/action-board-ui";
import {
  apply,
  corpFixture,
  offer,
  runRemote,
  toRunner,
  fixture,
  encounter,
  fire,
  chooseValue,
} from "./fixture";
import { emptyRdToFaceupArchives } from "./ai-fixture";

it.each(["discard", "bottom", "hq", "recovery"] as const)(
  "presents the actual %s hand/archive choice in German and English",
  (mode) => {
    const f = corpFixture(
      mode === "recovery" ? [675, 674] : [mode === "bottom" ? 675 : mode === "discard" ? 1245 : 674],
    );
    let state = f.state;
    if (mode === "hq") {
      state = toRunner(state);
      state = apply(
        state,
        offer(
          state,
          "runner",
          (a) => a.type === "start_run" && a.payload?.serverId === "hq",
        ),
      );
    } else if (mode === "recovery") {
      state = runRemote(toRunner(state), f.installed[674]![0]!);
      state = apply(
        state,
        offer(state, "runner", (a) => a.type === "trash_accessed_card"),
      );
    } else {
      if (mode === "bottom") emptyRdToFaceupArchives(state);
      if (mode === "discard") moveCorpCardToHq(state, 635);
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) =>
            a.type === "activated_card_ability" &&
            a.source === f.installed[mode === "bottom" ? 675 : mode === "discard" ? 1245 : 674]![0],
        ),
      );
    }
    const choice = getPlayerView(state, "corp").pendingChoice!;
    expect(choice.presentationKey).toBe(`corp_hand_archive_${mode}`);
    const de = choicePromptPresentationLabel(choice, "de"),
      en = choicePromptPresentationLabel(choice, "en");
    expect(de).not.toEqual(en);
    expect(en).not.toMatch(/missing/);
    expect(de).not.toContain("\uFFFD");
    if (mode === "recovery") {
      const recover = choice.options.find((option) => option.id === "recover")!;
      const pass = choice.options.find((option) => option.id === "pass")!;
      expect(choiceOptionPresentationLabel(choice, recover, "de")).toContain(
        "2 Credits",
      );
      expect(choiceOptionPresentationLabel(choice, recover, "en")).toBe(
        "Overload: Pay 2 credits to return the trashed card to HQ",
      );
      expect(choiceOptionPresentationLabel(choice, pass, "en")).toBe("Pass");
    }
  },
);


it("shows the real prevention credit and overload cost, and the separate post-receipt removal in all locales", () => {
  const f = fixture([676]),
    source = f.installed[676]![0]!;
  const crash = getPlayerView(fire(encounter(f)), "runner").pendingChoice!;
  const ordinary = crash.options.find(
    (o) => o.metadata?.preventionSourceIndex === 0,
  )!;
  const strong = crash.options.find(
    (o) => o.metadata?.maintenanceSourceCardId === source,
  )!;
  expect(choiceOptionPresentationLabel(crash, ordinary, "en")).toContain(
    "2 credits",
  );
  expect(choiceOptionPresentationLabel(crash, strong, "en")).toContain(
    "Overload: pay 1 credit to prevent 1 damage",
  );
  expect(choiceOptionPresentationLabel(crash, strong, "de")).toContain(
    "Überlastung: 1 Credit zahlen, um 1 Schaden zu verhindern",
  );
  const g = fixture([678], 461);
  let state = fire(encounter(g));
  state = chooseValue(state, 0);
  state = chooseValue(state, 0);
  const receipt = getPlayerView(state, "runner").pendingChoice!;
  expect(receipt.presentationKey).toBe("run_tag_receipt_removal");
  const option = receipt.options.find((o) => o.value === 1)!;
  expect(choiceOptionPresentationLabel(receipt, option, "en")).toBe(
    "Trash and remove 1 tag",
  );
  expect(choiceOptionPresentationLabel(receipt, option, "de")).toBe(
    "Trashen und 1 Tag entfernen",
  );
  expect(choiceOptionPresentationLabel(receipt, option, "fr")).toBe(
    "Défausser et retirer 1 tag",
  );
});
