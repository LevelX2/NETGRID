import { getPlayerView } from "../../../../packages/engine/src/index";
import {
  hostOperations,
  score,
  vaultPosition,
} from "../../../../tests/chrysalid-matrix/contingency-plans-storage-vault/fixture";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import en from "../../messages/en.json";
import { SpecialZonesStrip } from "./SpecialZonesStrip";

it.each([false, true])(
  "offers actual card controls only to Corp on the scored Agenda board group (compact=%s)",
  (compact) => {
    const f = vaultPosition(5, "vault-board");
    const sealed = hostOperations(score(f.state, f.vault), [f.archives]);
    const render = (side: "runner" | "corp") =>
      renderToStaticMarkup(
        <IntlProvider locale="en" messages={en}>
          <SpecialZonesStrip
            view={getPlayerView(sealed, side)}
            displayMode="text-card"
            cardDetailsById={{}}
            compact={compact}
            onAction={() => {}}
          />
        </IntlProvider>,
      );
    for (const html of [render("corp"), render("runner")])
      expect(html).toContain("Operations on Contingency Plans Storage Vault");
    expect(render("corp")).toContain("Night Shift");
    expect(render("corp")).toContain('data-testid="card-action-marker"');
    expect(render("runner")).not.toContain("Night Shift");
    expect(render("runner")).not.toContain('data-testid="card-action-marker"');
  },
);
