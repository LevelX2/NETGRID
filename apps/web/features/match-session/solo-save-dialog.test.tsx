import type { ApiAccountMatchCapacity } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { createTranslator } from "use-intl/core";
import { IntlProvider } from "use-intl/react";
import { beforeEach, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import {
  ConfirmationDialog,
  type ConfirmationDialogRequest,
} from "../app-shell/ConfirmationDialog";
import { listSealed } from "../match-start/sealed-client";
import { openSoloSaveDialog } from "./solo-save-dialog";

vi.mock("../match-start/sealed-client", () => ({ listSealed: vi.fn() }));
beforeEach(() => {
  vi.mocked(listSealed).mockReset();
});

const free: ApiAccountMatchCapacity = {
  active: { used: 1, limit: 1 },
  storedAi: { used: 0, limit: 1 },
  storedHuman: { used: 0, limit: 5 },
  storedEncounters: { used: 1, limit: 5 },
  fullStorageReconnectGraceMs: 300000,
};
const sharedFull = { ...free, storedEncounters: { used: 5, limit: 5 } };

function dialog(locale: "de" | "en" | "fr" = "de") {
  const messages = { de, en, fr }[locale];
  const t = createTranslator({
    locale,
    messages,
    namespace: "MatchInterruption",
  });
  let current: ConfirmationDialogRequest | null = null;
  const onConfirm = vi.fn();
  const close = () => {
    current = null;
  };
  return {
    close,
    onConfirm,
    open: (capacity?: ApiAccountMatchCapacity) =>
      openSoloSaveDialog({
        matchId: "active",
        refreshCapacity: async () => capacity,
        setDialog: (next) => {
          current = typeof next === "function" ? next(current) : next;
        },
        t,
        onConfirm,
      }),
    render: () =>
      current &&
      renderToStaticMarkup(
        <IntlProvider locale={locale} messages={messages} timeZone="UTC">
          <ConfirmationDialog
            request={current}
            onCancel={close}
            onConfirm={onConfirm}
          />
        </IntlProvider>,
      ),
  };
}

function confirmDisabled(html: string | null, label: string) {
  type Node = DefaultTreeAdapterTypes.ChildNode;
  const text = (node: Node): string =>
    "value" in node
      ? node.value
      : "childNodes" in node
        ? node.childNodes.map(text).join("")
        : "";
  const buttons: DefaultTreeAdapterTypes.Element[] = [];
  function visit(node: Node) {
    if (
      "tagName" in node &&
      node.tagName === "button" &&
      text(node).trim() === label
    ) {
      buttons.push(node);
    }
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  if (html === null) throw new Error("Missing save dialog");
  parseFragment(html).childNodes.forEach(visit);
  expect(buttons).toHaveLength(1);
  return buttons[0]!.attrs.some(({ name }) => name === "disabled");
}

it.each([
  ["de", "eine Partie gegen den Computer"],
  ["en", "one match against the computer"],
  ["fr", "une partie contre l’ordinateur"],
] as const)(
  "explains a full solo slot before confirming in %s",
  async (locale, text) => {
    const ui = dialog(locale);
    const check = ui.open({ ...free, storedAi: { used: 1, limit: 1 } });
    expect(
      confirmDisabled(
        ui.render(),
        { de, en, fr }[locale].MatchInterruption.saveConscious,
      ),
    ).toBe(true);
    await check;
    const html = ui.render();
    expect(
      confirmDisabled(
        html,
        { de, en, fr }[locale].MatchInterruption.saveConscious,
      ),
    ).toBe(true);
    expect(html).toContain(text);
    expect(html).toContain("1/1");
    expect(html).not.toContain(
      { de, en, fr }[locale].MatchInterruption.saveConsciousConfirm,
    );
    expect(ui.onConfirm).not.toHaveBeenCalled();
    expect(listSealed).not.toHaveBeenCalled();
  },
);

it("checks the configured limit on each opening and prioritizes the solo limit", async () => {
  const ui = dialog();
  await ui.open({ ...sharedFull, storedAi: { used: 3, limit: 2 } });
  expect(ui.render()).toContain("3 Partien gegen den Computer");
  expect(confirmDisabled(ui.render(), de.MatchInterruption.saveConscious)).toBe(
    true,
  );
  expect(listSealed).not.toHaveBeenCalled();
  await ui.open({ ...free, storedAi: { used: 1, limit: 2 } });
  expect(ui.render()).toContain(de.MatchInterruption.saveConsciousConfirm);
  expect(confirmDisabled(ui.render(), de.MatchInterruption.saveConscious)).toBe(
    false,
  );
});

it("requires a free shared slot only for a match without its own reservation", async () => {
  const ui = dialog();
  const sealed = {
    sessionId: "sealed",
    initialSide: "corp",
    status: "registered",
    createdAt: "2026-12-27T00:00:00Z",
  } as const;
  vi.mocked(listSealed)
    .mockResolvedValueOnce({ sessions: [{ ...sealed, matchId: "other" }] })
    .mockResolvedValueOnce({ sessions: [{ ...sealed, matchId: "active" }] });
  await ui.open(sharedFull);
  expect(ui.render()).toContain(
    "Alle gemeinsamen Speicherplätze sind belegt (5/5)",
  );
  expect(confirmDisabled(ui.render(), de.MatchInterruption.saveConscious)).toBe(
    true,
  );
  await ui.open(sharedFull);
  expect(ui.render()).toContain(de.MatchInterruption.saveConsciousConfirm);
  expect(confirmDisabled(ui.render(), de.MatchInterruption.saveConscious)).toBe(
    false,
  );
});

it("keeps saving disabled when capacity or the reservation cannot be checked", async () => {
  const ui = dialog();
  vi.mocked(listSealed).mockRejectedValueOnce(new Error("offline"));
  for (const capacity of [undefined, sharedFull]) {
    await ui.open(capacity);
    expect(ui.render()).toContain(de.MatchInterruption.saveCheckFailed);
    expect(
      confirmDisabled(ui.render(), de.MatchInterruption.saveConscious),
    ).toBe(true);
  }
});

it("does not reopen a cancelled dialog or overwrite a newer check", async () => {
  const ui = dialog();
  const first = ui.open(free);
  ui.close();
  await first;
  expect(ui.render()).toBeNull();
  vi.mocked(listSealed).mockResolvedValueOnce({ sessions: [] });
  await Promise.all([ui.open(sharedFull), ui.open(free)]);
  expect(ui.render()).toContain(de.MatchInterruption.saveConsciousConfirm);
  expect(confirmDisabled(ui.render(), de.MatchInterruption.saveConscious)).toBe(
    false,
  );
});
