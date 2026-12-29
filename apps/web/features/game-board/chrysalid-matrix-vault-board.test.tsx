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
    const runner = render("runner");
    expect(runner).not.toContain("Night Shift");
    expect(runner).not.toContain('data-testid="card-action-marker"');
    // A concealed title alone is insufficient if an inspectable image or
    // definition reference still resolves to the actual hosted Operation.
    const hiddenDefinition = sealed.cardInstances[f.archives]!.definitionId;
    expect(runner).not.toMatch(new RegExp(`/api/card-images/${hiddenDefinition}(?![0-9])`));
    expect(runner).not.toContain(`data-card-definition-id="${hiddenDefinition}"`);
  },
);
