import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { SessionStorageNotice } from "./SessionStorageNotice";

function elements(node: DefaultTreeAdapterTypes.Node): DefaultTreeAdapterTypes.Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
function visibleText(node: DefaultTreeAdapterTypes.Node): string {
  return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(visibleText).join("") : "";
}

describe("session storage notice", () => {
  it.each([
    ["de", de],
    ["en", en],
    ["fr", fr],
  ] as const)(
    "shows a translated recovery action without raw diagnostics in %s",
    (locale, messages) => {
      const markup = renderToStaticMarkup(
        <IntlProvider
          locale={locale}
          messages={messages}
          timeZone="Europe/Berlin"
        >
          <SessionStorageNotice
            issues={[
              {
                owner: "match-session-storage",
                target: "recovery-session",
                operation: "write",
                name: "sensitive_raw_diagnostic",
              },
            ]}
            hasActiveSession
            onRetry={() => {}}
          />
        </IntlProvider>,
      );
      const parsed = parseFragment(markup);
      const alert = elements(parsed).find((node) =>
        node.attrs.some((attr) => attr.name === "role" && attr.value === "alert"));
      expect(alert).toBeDefined();
      const text = visibleText(alert!);
      expect(text).toContain(messages.SessionStorage.title);
      expect(text).toContain(messages.SessionStorage.writeFailed.replace("{area}", messages.SessionStorage.areas["recovery-session"]));
      expect(text).toContain(messages.SessionStorage.activeSessionHint);
      const retry = elements(alert!).find((node) => node.tagName === "button" &&
        visibleText(node).trim() === messages.SessionStorage.retry);
      expect(retry).toBeDefined();
      expect(retry?.attrs.some((attr) => attr.name === "disabled")).toBe(false);
      expect(markup).not.toContain("sensitive_raw_diagnostic");
      expect(markup).not.toContain("match-session-storage");
    },
  );
  it("does not show a failure notice after successful persistence", () => {
    const markup = renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="Europe/Berlin">
        <SessionStorageNotice issues={[]} hasActiveSession onRetry={() => {}} />
      </IntlProvider>,
    );
    expect(markup).toBe("");
  });
});
