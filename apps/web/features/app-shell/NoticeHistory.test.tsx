import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { NoticeHistory, NoticeSurface } from "./NoticeHistory";
import { emptyNoticeHistory, recordNotice, resolveNotices, type NoticeEntry } from "../match-session/notice-history";
const dictionaries = { de,en,fr };
describe("information history presentation", () => {
  it.each(["de","en","fr"] as const)("shows unresolved cases first and a resolved incident without an active remedy in %s", (locale) => {
    let history=recordNotice(emptyNoticeHistory(),{source:"decks",kind:"error",cause:"load",text:"Deck failure",area:"decks"},1000);
    history=resolveNotices(history,e=>e.source==="decks",2000);
    history=recordNotice(history,{source:"connection",kind:"critical",cause:"connection",text:"Disconnected",area:"game",matchId:"M",side:"corp"},3000);
    history=recordNotice(history,{source:"connection",kind:"critical",cause:"connection",text:"Disconnected",area:"game",matchId:"M",side:"corp"},4000);
    history=recordNotice(history,{source:"match",kind:"information",cause:"start",text:"Started",area:"game",matchId:"M"},5000);
    const remedy=vi.fn((_entry:NoticeEntry)=><button type="button">Retry now</button>);
    const html=renderToStaticMarkup(<IntlProvider messages={dictionaries[locale]} locale={locale} timeZone="UTC"><NoticeHistory entries={history.entries} matchId="M" onRead={vi.fn()} remedy={remedy} storageFailed={false}/></IntlProvider>);
    expect(html.indexOf("Disconnected")).toBeLessThan(html.indexOf("Started"));
    expect(html.indexOf("Started")).toBeLessThan(html.indexOf("Deck failure"));
    expect(html).toContain(dictionaries[locale].AppShell.information.filter.current);
    expect(remedy).toHaveBeenCalledTimes(1);
    expect(remedy.mock.calls[0]?.[0]).toMatchObject({source:"connection", count:2});
  });
  it("leaves all board space available when there is no notice", () => {
    const html=renderToStaticMarkup(<IntlProvider messages={de} locale="de"><NoticeSurface compact problems={[]} onDismiss={vi.fn()} onCollapse={vi.fn()} remedy={vi.fn()} openHistory={vi.fn()} storageFailed={false}/></IntlProvider>);
    expect(html).toBe("");
  });
  it("never offers a retry for an already restored connection", () => {
    const ok = recordNotice(emptyNoticeHistory(), {source:"connection", kind:"success", area:"game", cause:"reconnected", text:"Online"}, 10).entries[0]!;
    const retry = vi.fn(() => <button>Retry</button>);
    const html = renderToStaticMarkup(<IntlProvider messages={de} locale="de"><NoticeSurface compact problems={[]} success={ok} onDismiss={vi.fn()} onCollapse={vi.fn()} remedy={retry} openHistory={vi.fn()} storageFailed={false}/></IntlProvider>);
    expect(html).toContain("Online");
    expect(retry).not.toHaveBeenCalled();
  });
  it.each(["de", "en", "fr"] as const)("has a translated deck recovery confirmation in %s", locale => {
    expect(dictionaries[locale].Notices.personalDecksLoaded.trim()).not.toBe("");
  });
});
