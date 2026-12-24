import { getPlayerView } from "../../../../packages/engine/src/index";
import { apply, hostOperations, offer, playOffers, score, vaultPosition } from "../../../../tests/chrysalid-matrix/contingency-plans-storage-vault/fixture";
import { choiceOptionPresentationLabel } from "../../app/action-board/choice-option";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { accessibleCreditText } from "../../test-utils/markup";
import { ChroniclePanel } from "./ChroniclePanel";

const messages = { de,en,fr };
const cards = {
  1003: { title:"Contingency Plans Storage Vault",type:"agenda",localizations:{de:{title:"Tresor für Notfallpläne",rulesText:""}} },
  500: { title:"Day Shift",type:"operation",localizations:{de:{title:"Tagschicht",rulesText:""}} },
  507: { title:"Night Shift",type:"operation",localizations:{de:{title:"Nachtschicht",rulesText:""}} },
};
const f=vaultPosition(6,"chronicle");
f.state.specialZoneHarness={actor:"corp",cardInstanceId:f.vault,removedFromGame:{visibility:"public"}};
const started=score(f.state,f.vault);
const stored=hostOperations(started,[f.hq,f.archives]);
const passed=hostOperations(started,[]);
const played=apply(stored,playOffers(stored,f.hq)[0]!);
const retired=apply(played,offer(played,"corp",a=>a.type==="move_to_removed_from_game" && a.payload?.cardId===f.vault));

it.each((["de","en","fr"] as const).flatMap(locale=>(["corp","runner"] as const).map(side=>({locale,side})) ))(
  "shows a real score, committed reveal, voluntary decline, paid play and host departure to $side in $locale",
  ({locale,side})=>{
    expect(stored.cardInstances[f.hq]?.hostedOn).toBe(f.vault);
    expect(stored.cardInstances[f.archives]?.hostedOn).toBe(f.vault);
    expect(passed.corp.hq).toContain(f.hq);
    expect(passed.corp.archives).toContain(f.archives);
    expect(played.corp.clicks).toBe(stored.corp.clicks - 1);
    expect(played.corp.credits).toBe(stored.corp.credits + 1);
    expect(played.corp.archives).toContain(f.hq);
    expect(retired.corp.archives.filter(id => id === f.archives)).toHaveLength(1);
    expect(retired.cardInstances[f.archives]?.hostedOn).toBeUndefined();
    const variants=[started,stored,passed,played,retired].map(state=>getPlayerView(state,side).publicEvents.at(-1)!);
    expect(variants[0]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"offered",scoredAgendaHostedOperationMaximum:2});
    expect(JSON.stringify(variants[0])).not.toContain(f.hq);
    expect(variants[1]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"stored",scoredAgendaHostedOperationDefinitionIds:"500,507"});
    expect(variants[2]?.publicPayload).toMatchObject({scoredAgendaHostedOperationStage:"declined",scoredAgendaHostedOperationCount:0});
    expect(variants[3]?.publicPayload).toMatchObject({corpOperationHostDefinitionId:1003,corpOperationHostPlayCredits:0,corpOperationHostPlayActions:1});
    expect(variants[4]?.publicPayload.retiredAgendaHostedOperations).toMatchObject([{agendaDefinitionId:1003,operationDefinitionId:507}]);
    const html=variants.map(event=>renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <ChroniclePanel events={[event]} side={side} cardDetailsById={{}} cardPresentationsById={cards}
         cardLanguage={locale==="de" ? "de":"en"} displayMode="text-card" detailMode="simple" onFocusCard={()=>{}}/>
      </IntlProvider>)).join("\n");
    const visible = accessibleCreditText(html).replace(/\s+/gu, " ");
    expect(visible).toContain(locale==="de" ? "Tresor für Notfallpläne":"Contingency Plans Storage Vault");
    expect(visible).toContain({de:"verdeckt gehostet",en:"hosted them face down",fr:"hébergées face cachée"}[locale]);
    expect(visible).toContain({de:"keine Operation ab",en:"did not store any Operations",fr:"stocké aucune opération"}[locale]);
    expect(visible).toContain({de:"kamen offen ins Archiv",en:"went to Archives face up",fr:"ont rejoint les Archives face visible"}[locale]);
    expect(visible).toContain({de:"1 Aktion",en:"1 action",fr:"1 action"}[locale]);
  },
);
it.each(["de","en","fr"] as const)("distinguishes the native HQ and Archives options in %s",locale=>{
  const view=getPlayerView(started,"corp"), choice=view.pendingChoice!;
  const label=(id:string)=>choiceOptionPresentationLabel(choice,choice.options.find(o=>o.value===id)!,locale,cards,view);
  expect(label(f.hq)).toMatch(/HQ|QG/);
  expect(label(f.archives)).toMatch(/Archiv|Archives/);
});
