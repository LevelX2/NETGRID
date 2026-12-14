import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { SessionStorageNotice } from "./SessionStorageNotice";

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
      expect(markup).toContain('role="alert"');
      expect(markup).toContain(messages.SessionStorage.title);
      expect(markup).toContain(messages.SessionStorage.activeSessionHint);
      expect(markup).toContain(messages.SessionStorage.retry);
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
