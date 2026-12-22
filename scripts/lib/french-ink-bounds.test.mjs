import assert from "node:assert/strict";
import { test } from "node:test";
import { chromium } from "@playwright/test";
import { layoutCardFaces } from "./card-face-layout.mjs";
import { ruleTextGroups } from "./card-rule-symbols.mjs";
import { cardSvg, templateCard, geometry } from "../../docs/ui-designsets/maintenance-window/frames.mjs";

test("French bold terms keep their ink clear of adjacent apostrophes and punctuation", async () => {
  const browser = await chromium.launch({headless:true,args:["--mute-audio"],...(process.env.NETGRID_CARD_CHROMIUM ? {executablePath:process.env.NETGRID_CARD_CHROMIUM}:{})});
  try {
    const page=await browser.newPage();
    await page.setContent("<html><body></body></html>");
    for (const [i,text] of ["[1]: Neutralisez une routine de Mur.","Vous gagnez 1 point d’Agenda. Porte de code, brise-glace."].entries()){
      const card={...templateCard("upgrade"),id:"fr-ink-"+i,locale:"fr",title:"",frenchTypography:true,rulesText:text,ruleGroups:[ruleTextGroups(text,{frenchPrintedTerms:true,cardTypeReferences:true})],geometry:geometry("upgrade")};
      card.geometry.rules.fontFamily='"Arial Narrow",Arial,sans-serif';
      const layout=(await layoutCardFaces(page,[card]))[card.id];
      await page.setContent(cardSvg(card,layout,{illustration:"placeholder"}));
      const collisions=await page.evaluate(()=>{
        const rows=new Map();
        for(const node of document.querySelectorAll('g[id$="-field-rules"] > text')){const y=node.getAttribute("y");if(!rows.has(y))rows.set(y,[]);const b=node.getBBox();rows.get(y).push({text:node.textContent,x:b.x,right:b.x+b.width});}
        return [...rows.values()].flatMap(row=>{row.sort((a,b)=>a.x-b.x);return row.slice(1).flatMap((b,i)=>row[i].right>b.x+1?[[row[i],b]]:[]);});
      });
      assert.deepEqual(collisions,[],text);
    }
  }finally{await browser.close();}
});
