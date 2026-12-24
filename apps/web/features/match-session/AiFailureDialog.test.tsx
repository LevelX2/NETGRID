import type { ApiAiFailureReport } from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { AiFailureDialog } from "./AiFailureDialog";

describe.each(["de", "en", "fr"] as const)(
  "AI failure dialog in %s",
  (locale) => {
    const messages = { de, en, fr }[locale];
    const t = messages.AiFailure;
    const render = (report: ApiAiFailureReport, inSeries = false) =>
      renderToStaticMarkup(
        <IntlProvider messages={messages} locale={locale} timeZone="UTC">
          <AiFailureDialog
            report={report}
            inSeries={inSeries}
            busy={false}
            onRetry={() => {}}
            onReplay={() => {}}
            onEnd={() => {}}
          />
        </IntlProvider>,
      );

    it("links a created or known ticket and never claims one otherwise", () => {
      for (const status of ["published", "duplicate"] as const) {
        const html = render({ status, number: 1061 });
        expect(html).toContain(t.report[status].replace("{number}", "1061"));
        expect(html).toContain(
          "https://github.com/LevelX2/NETGRID/issues/1061",
        );
      }
      for (const status of ["sending", "failed", "unavailable"] as const) {
        const html = render({ status });
        expect(html).toContain(t.report[status]);
        expect(html).not.toContain("<a ");
      }
    });

    it("offers a replay only within a series", () => {
      const single = render({ status: "sending" });
      const series = render({ status: "sending" }, true);
      expect(single).toContain(t.end);
      expect(single).not.toContain(t.replay);
      expect(series).toContain(t.replay);
      expect(series).toContain(t.endSeries);
    });
  },
);
