import { assertSimulation } from "./rd-express.test-support";
import { describe, it } from "vitest";

describe("Superserum Control Grid selfplay runtime regressions", () => {
  it.each([
    {
      label: "preserves the Corp optional mandatory-draw choice origin",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-01",
      maxActions: 114,
    },
    {
      label: "preserves the Runner access choice origin",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-03",
      maxActions: 120,
    },
    {
      label: "plays exact tag cleanup while tags are active",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-08",
      maxActions: 45,
    },
    {
      label: "keeps the late Superserum Runner turn plan-covered",
      corpDeckId: "standard_classic_corp_superserum_control_grid_2026_07_01",
      seed: "rd-express-corp-panel-10",
      maxActions: 367,
    },
  ])("$label", assertSimulation, 360_000);
});
