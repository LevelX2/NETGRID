import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { chromium } from "@playwright/test";
import { FAMILIES, WIDTH, HEIGHT, geometry, templateCard, cardSvg } from "./frames.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
const valueAfter = name => {
  const at = process.argv.indexOf(name);
  if (at < 0) return null;
  if (!process.argv[at+1] || process.argv[at+1].startsWith("--")) throw new Error(`Missing value for ${name}`);
  return process.argv[at+1];
};
const sourcePath = path.resolve(valueAfter("--pilot") ?? path.join(repoRoot,"docs/architecture/card-rules/wartungsfenster-pilot-card-designs.md"));
const notesPath = path.resolve(valueAfter("--notes") ?? path.join(here,"name-notes.json"));
const output = path.resolve(valueAfter("--output") ?? here);
const illustration = valueAfter("--illustrations") ?? "generated";
if (!["schematic", "placeholder", "generated"].includes(illustration)) throw new Error(`Unsupported illustration mode: ${illustration}`);
const artworkPath = path.resolve(valueAfter("--artwork") ?? path.join(here,"artwork/manifest.json"));
const source = await readFile(sourcePath,"utf8");
const notes = JSON.parse(await readFile(notesPath,"utf8"));
const version = source.match(/Fassung:\s*Entwurf\s+(\d+(?:\.\d+)+)\b/)?.[1];
if(!version || version !== notes.draft) throw new Error("Pilot and name-note draft versions differ.");
const blocks = [...source.matchAll(/^## ([KR]\d+) (.+)\r?\n([\s\S]*?)(?=^## |$(?![\s\S]))/gm)];
if(!blocks.length) throw new Error("No card sections in pilot source.");

const label = {agenda:"Agenda",ice:"ICE",node:"Node",upgrade:"Upgrade",operation:"Operation",program:"Program",icebreaker:"Program - Icebreaker",hardware:"Hardware",resource:"Resource",prep:"Prep"};
const optionalNumber = (text,re) => { const m=text.match(re); return m ? Number(m[1]) : null; };
const cards = blocks.map(([,id,title,section])=>{
  const meta=section.slice(0,section.indexOf("### Regeltext")).match(/\*\*(.+?)\*\*/)?.[1];
  if(!meta) throw new Error(`Missing values for ${id}`);
  let family;
  if(/^Agenda\./.test(meta))family="agenda";
  else if(/^ICE:/.test(meta))family="ice";
  else if(/^Node\./.test(meta))family="node";
  else if(/^Upgrade\./.test(meta))family="upgrade";
  else if(/^Operation\./.test(meta))family="operation";
  else if(/^Programm:\s*Icebreaker\./.test(meta))family="icebreaker";
  else if(/^Programm\./.test(meta))family="program";
  else if(/^Hardware\./.test(meta))family="hardware";
  else if(/^Ressource\./.test(meta))family="resource";
  else if(/^Prep\./.test(meta))family="prep";
  else throw new Error(`Unsupported card type for ${id}: ${meta}`);
  const ruleSection=section.split("### Regeltext")[1]?.split("### Vergleichskarten")[0];
  if(!ruleSection)throw new Error(`Missing rule section for ${id}`);
  const paragraphs=[];let current=[];
  const flush=()=>{if(current.length){paragraphs.push(current.join(" "));current=[];}};
  for(const line of ruleSection.split(/\r?\n/)){
    if(!line.startsWith(">"))continue;
    const text=line.replace(/^> ?/,"").trim();
    if(!text)flush();else current.push(text);
  }
  flush();
  if(!paragraphs.length)throw new Error(`Empty rules for ${id}`);
  const advance=optionalNumber(meta,/Entwicklungsbedarf\s+(\d+)/);
  const strength=optionalNumber(meta,/(?:Grundstärke|Stärke)\s+(\d+)/);
  const points=optionalNumber(meta,/Agendapunkte\s+(\d+)/);
  const trash=optionalNumber(meta,/Trashpreis\s+(\d+)/);
  const mu=optionalNumber(meta,/\bMU\s+(\d+)/);
  const memoryBonus=optionalNumber(meta,/\+(\d+)\s+MU/);
  const cost=family==="agenda" ? advance : optionalNumber(meta,/(?:Rezkosten|Installation|Spielkosten)\s+(\d+)/);
  const unique=/Einzigartig/.test(meta);
  if(cost===null || (family==="agenda"&&points===null) || (["ice","icebreaker"].includes(family)&&strength===null) || (["program","icebreaker"].includes(family)&&mu===null) || (["node","upgrade"].includes(family)&&trash===null))throw new Error(`Incomplete fields for ${id}`);
  const note=notes.cards.find(n=>n.id===id);
  if(!note||note.title!==title)throw new Error(`Name notes do not match ${id}: ${title}`);
  for(const key of ["literal","effect","world","motif"])if(typeof note[key]!=="string"||!note[key])throw new Error(`Missing ${key} note for ${id}`);
  let typeLabel=label[family];
  let iceKind;
  if(family==="ice"){
    const subtype=meta.match(/^ICE:\s*([^.]+)\./)?.[1];
    if(!subtype)throw new Error(`Missing ICE subtype for ${id}`);
    iceKind = {Wall:"wall", "Code Gate":"code_gate", Sentry:"sentry"}[subtype];
    if(!iceKind)throw new Error(`Unknown ICE subtype for ${id}: ${subtype}`);
    typeLabel = `Ice-${subtype}`;
  }
  if(["program","icebreaker"].includes(family))typeLabel += ` - ${mu} MU`;
  if(memoryBonus!==null)typeLabel += ` - +${memoryBonus} MU`;
  if(unique)typeLabel += " - Unique";
  return {id,title,family,...(family==="ice"?{iceKind}:{}),side:id.startsWith("K")?"corp":"runner",cost,costLabel:family==="agenda"?"ADV":["ice","node","upgrade"].includes(family)?"REZ":"COST",advancement:advance,strength,points,trash,mu,memoryBonus,unique,typeLabel,paragraphs,draft:version,note};
});
if(new Set(cards.map(c=>c.id)).size!==cards.length)throw new Error("Duplicate design ids.");
if(new Set(cards.map(c=>c.title.toLowerCase())).size!==cards.length)throw new Error("Duplicate design titles.");
const templates=FAMILIES.map(templateCard);
const artworkById=new Map();
if(illustration==='generated'){
  const artwork=JSON.parse(await readFile(artworkPath,'utf8'));
  if(artwork.draft!==version || artwork.cards.length!==cards.length)throw new Error('Illustration manifest does not match the pilot.');
  if(new Set(artwork.cards.map(a=>a.id)).size!==artwork.cards.length)throw new Error('Duplicate illustration bindings.');
  for(const card of cards){
    const art=artwork.cards.find(a=>a.id===card.id);
    if(!art || art.title!==card.title)throw new Error(`Missing or mismatched illustration: ${card.id}`);
    const file=path.resolve(path.dirname(artworkPath),art.file);
    const bytes=await readFile(file);
    if(createHash('sha256').update(bytes).digest('hex')!==art.sha256)throw new Error(`Illustration checksum mismatch: ${card.id}`);
    const extension=path.extname(file).toLowerCase();
    if(!['.jpg','.jpeg','.png'].includes(extension))throw new Error(`Unsupported illustration format: ${card.id}`);
    const mime=extension==='.png'?'image/png':'image/jpeg';
    artworkById.set(card.id,{...art,dataUrl:`data:${mime};base64,${bytes.toString('base64')}`});
    card.artwork={file:path.relative(output,file).replaceAll('\\','/'),width:art.width,height:art.height,sha256:art.sha256,fit:art.fit};
  }
}

for(const dir of ["frames","blueprints","cards","preview"])await mkdir(path.join(output,dir),{recursive:true});
const browser=await chromium.launch({headless:true});
try {
  const page=await browser.newPage({viewport:{width:WIDTH,height:HEIGHT},deviceScaleFactor:1});
  await page.route("**/*",route=>route.abort());
  await page.setContent('<html><head><meta charset="utf-8"></head><body></body></html>');
  const input=[...cards,...templates].map(c=>({...c,geometry:geometry(c.family,c.iceKind)}));
  const layouts=await page.evaluate(input=>{
    const ctx=document.createElement("canvas").getContext("2d");
    const fits=(text,size,family,width,bold=false)=>{ctx.font=`${bold?'bold ':''}${size}px ${family}`;return ctx.measureText(text).width<=width;};
    return Object.fromEntries(input.map(c=>{
      const g=c.geometry;
      let titleFont=g.title.max;
      while(!fits(c.title,titleFont,'Impact',g.title.width)&&titleFont>g.title.min)titleFont-=.5;
      if(!fits(c.title,titleFont,'Impact',g.title.width))throw new Error(`Title overflow: ${c.title}`);
      let typeFont=g.type.max;
      const typeFamily=c.family==='ice'?'Georgia':'Arial';
      while(!fits(c.typeLabel,typeFont,typeFamily,g.type.width,true)&&typeFont>23)typeFont-=.5;
      if(!fits(c.typeLabel,typeFont,typeFamily,g.type.width,true))throw new Error(`Type overflow: ${c.title}`);
      const wrap=(font)=>{
        ctx.font=`${font}px Arial`;
        let y=g.rules.y;const lines=[];
        for(let p=0;p<c.paragraphs.length;p++){
          let line="";
          for(const word of c.paragraphs[p].split(/\s+/)){
            if(ctx.measureText(word).width>g.rules.width)throw new Error(`Word overflow: ${word}`);
            const proposed=line?line+' '+word:word;
            if(line&&ctx.measureText(proposed).width>g.rules.width){lines.push({text:line,y});y+=font*1.23;line=word;}else line=proposed;
          }
          if(line){lines.push({text:line,y});y+=font*1.23;}
          if(p<c.paragraphs.length-1)y+=font*.46;
        }
        return {lines,bottom:lines.at(-1).y+font*.24};
      };
      let ruleFont=g.rules.max, measured=wrap(ruleFont);
      while(measured.bottom>g.rules.bottom&&ruleFont>g.rules.min){ruleFont-=.5;measured=wrap(ruleFont);}
      if(measured.bottom>g.rules.bottom)throw new Error(`Rules overflow: ${c.title}, ${measured.bottom} > ${g.rules.bottom}`);
      return [c.id,{titleFont,typeFont,ruleFont,lines:measured.lines,bottom:measured.bottom,limit:g.rules.bottom}];
    }));
  },input);

  const rendered=[];
  for(const card of cards){
    const art=artworkById.get(card.id);
    const svg=cardSvg(card,layouts[card.id],{illustration,artDataUrl:art?.dataUrl,artFit:art?.fit});
    const name=card.id.toLowerCase();
    await writeFile(path.join(output,"cards",name+".svg"),svg,"utf8");
    rendered.push({...card,svg,layout:layouts[card.id]});
  }
  for(const card of templates){
    for(const [dir,mode] of [["frames","background"],["blueprints","blueprint"]])await writeFile(path.join(output,dir,card.family+".svg"),cardSvg(card,layouts[card.id],{mode}),"utf8");
  }
  const renderPng=async(svg,filename)=>{
    await page.setViewportSize({width:WIDTH,height:HEIGHT});
    await page.setContent(`<html><head><meta charset="utf-8"><style>html,body{margin:0;width:${WIDTH}px;height:${HEIGHT}px;overflow:hidden;background:transparent}svg{display:block}</style></head><body>${svg.replace(/<\?xml[^>]+>/,'')}</body></html>`);
    await page.evaluate(()=>document.fonts.ready);
    await page.screenshot({path:filename,omitBackground:true});
  };
  for(const c of rendered){await renderPng(c.svg,path.join(output,"preview",c.id.toLowerCase()+".png"));process.stdout.write(`Rendered ${c.id} ${c.title}\n`);}
  for(const t of templates)await renderPng(cardSvg(t,layouts[t.id],{mode:"blueprint"}),path.join(output,"preview","template-"+t.family+".png"));

  const pngData=c=>`data:image/svg+xml;base64,${Buffer.from(c.svg).toString('base64')}`;
  async function sheet(filename,items,columns,heading){
    const w=columns*340+(columns-1)*22+48;
    const rows=Math.ceil(items.length/columns),h=rows*(475+32)+72;
    await page.setViewportSize({width:w,height:h});
    await page.setContent(`<html><head><meta charset="utf-8"><style>html,body{margin:0;background:#dbe0d5;font-family:Arial;color:#263d32}h1{font-size:22px;margin:20px 24px 14px}main{display:grid;grid-template-columns:repeat(${columns},340px);gap:14px 22px;padding:0 24px 24px}figure{margin:0}img{display:block;width:340px;height:475px;filter:drop-shadow(0 4px 5px #21322640)}figcaption{font-size:14px;font-weight:bold;margin:5px 0 8px;text-align:center}</style></head><body><h1>${heading}</h1><main>${items.map(c=>`<figure><img src="${pngData(c)}"><figcaption>${escapeHtml(c.title)}</figcaption></figure>`).join('')}</main></body></html>`);
    await page.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
    await page.screenshot({path:path.join(output,"preview",filename),fullPage:true});
  }
  await sheet("all-cards.png",rendered,4,"Maintenance Window / Pilot 0.2");
  await sheet("selected-frames.png",[rendered[1],rendered[2],rendered[9],rendered[10]],2,"Maintenance Window / Illustrationsentwurf");
  const templateRendered=templates.map(t=>({...t,title:label[t.family],svg:cardSvg(t,layouts[t.id],{mode:'blueprint'})}));
  await sheet("all-blueprints.png",templateRendered,5,"Maintenance Window / 10 wiederverwendbare Muster");

  const manifest={schemaVersion:1,setTitle:notes.setTitle,draft:version,illustrationMode:illustration,artworkManifest:illustration==='generated'?path.relative(output,artworkPath).replaceAll('\\','/'):null,sourceRelativePath:path.relative(output,sourcePath).replaceAll('\\','/'),sourceSha256:createHash('sha256').update(source).digest('hex'),width:WIDTH,height:HEIGHT,physicalWidthMm:63,physicalHeightMm:88,cards:cards.map(c=>({...c,layout:layouts[c.id]})),templates:templates.map(t=>({family:t.family,geometry:geometry(t.family),layout:layouts[t.id]}))};
  await writeFile(path.join(output,"render-manifest.json"),JSON.stringify(manifest,null,2)+"\n","utf8");
  await writeFile(path.join(output,"gallery.html"),gallery(rendered,templateRendered,notes),"utf8");
  await writeFile(path.join(output,"name-explanations.md"),nameMarkdown(notes),"utf8");
  process.stdout.write(`Built ${cards.length} cards and ${templates.length} reusable frame families.\n`);
} finally {
  await browser.close();
}

function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function nameMarkdown(data){
  return '# Maintenance Window Namen und Spielideen\n\nStand: 2026-11-27. Eigene Deutungen der neuen Namen, mit Bezügen zum bestehenden Kartenpool.\n\n'+data.cards.map(n=>`## ${n.title}\n\n**Name:** ${n.literal}\n\n**Effekt:** ${n.effect}\n\n**Einordnung:** ${n.world}\n\n**Bildidee:** ${n.motif}\n\n**Bekannte Bezüge:** ${n.references.join(', ')}.${n.sources.length?'\n\n**Quelle:** '+n.sources.map(s=>`[${s.label}](${s.url})`).join(', '):''}\n`).join('\n');
}

function gallery(cards,templates,notes){
  const toEntry=c=>({id:c.id,title:c.title,family:c.family,typeLabel:c.typeLabel,image:'data:image/svg+xml;base64,'+Buffer.from(c.svg).toString('base64'),note:c.note??null});
  const payload=JSON.stringify({cards:cards.map(toEntry),templates:templates.map(toEntry)}).replaceAll('<','\\u003c');
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Maintenance Window Kartenstudie</title>
<style>
:root{color-scheme:light;--ink:#1e352d;--muted:#607068;--line:#c8d0c5;--paper:#eef0e7;--accent:#3d624e}*{box-sizing:border-box}body{margin:0;background:#e0e5db;color:var(--ink);font-family:Arial,sans-serif}main{max-width:1100px;margin:auto;padding:28px 24px 42px}.mast{display:flex;align-items:end;justify-content:space-between;gap:20px;border-bottom:1px solid var(--line);padding-bottom:16px}h1{font-size:28px;margin:0 0 7px;letter-spacing:-.7px}.sub{font-size:14px;color:var(--muted)}nav{display:flex;gap:7px;flex-wrap:wrap;margin:18px 0}button,select{font:inherit}button{padding:9px 14px;border:1px solid #a9b8a6;border-radius:5px;color:var(--ink);background:#f0f2e9;cursor:pointer}button[aria-pressed=true]{background:var(--accent);color:#fff;border-color:var(--accent)}button:focus-visible,select:focus-visible{outline:3px solid #9ab28d;outline-offset:3px}.toolbar{display:flex;gap:8px;align-items:center;margin-bottom:20px}select{padding:10px 34px 10px 12px;max-width:100%;background:#f4f6ee;border:1px solid #a9b8a6;border-radius:5px;flex:1}.study{display:grid;grid-template-columns:minmax(265px,350px) minmax(300px,1fr);gap:36px;align-items:start}.card-image{display:block;width:100%;height:auto;filter:drop-shadow(0 8px 12px #22352938)}h2{font-size:27px;margin:0 0 6px;letter-spacing:-.5px}.kind{font-size:14px;color:var(--muted);margin-bottom:25px}h3{font-size:13px;text-transform:uppercase;letter-spacing:1.2px;margin:22px 0 8px;color:#3e6750}p{font-size:15.5px;line-height:1.55;margin:0}.refs{font-size:13px;color:var(--muted);line-height:1.5;margin-top:22px}a{color:#315e45}.strip{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:9px;margin-top:28px}.strip button{padding:8px 5px;font-size:12px;min-height:44px}.footer{font-size:12px;color:var(--muted);margin-top:25px;border-top:1px solid var(--line);padding-top:14px}@media(max-width:690px){main{padding:20px 16px}.mast{align-items:start;flex-direction:column}.study{grid-template-columns:1fr;gap:25px}.card-image{max-width:380px;margin:auto}.strip{grid-template-columns:repeat(3,minmax(0,1fr))}.kind{margin-bottom:16px}}@media print{nav,.toolbar,.strip{display:none}body{background:white}main{padding:0}.study{grid-template-columns:80mm 1fr;gap:12mm}.card-image{filter:none}h2{font-size:20pt}p{font-size:10pt}h3{font-size:9pt}}
select{min-width:0}
</style></head><body><main><header class="mast"><div><h1>Maintenance Window</h1><div class="sub">Kartenstudie 0.2 · englische Namen · deutsche Regeln</div></div><div class="sub">63 × 88 mm · eigene Rahmen</div></header>
<nav aria-label="Ansicht"><button type="button" data-mode="cards" aria-pressed="true">Pilotkarten</button><button type="button" data-mode="templates" aria-pressed="false">Blueprints</button></nav>
<div class="toolbar"><button id="previous" type="button" aria-label="Vorherige Karte">←</button><label for="selection">Auswahl</label><select id="selection"></select><button id="next" type="button" aria-label="Nächste Karte">→</button></div>
<section class="study"><img class="card-image" id="card-image" alt=""><article aria-live="polite"><h2 id="card-title"></h2><div class="kind" id="card-type"></div><div id="explanations"></div></article></section><div class="strip" id="card-strip" aria-label="Direktauswahl"></div><footer class="footer">Entwurfsansicht zur Beurteilung. Die Illustrationen und Rahmen sind eigene Entwürfe; die Karten sind noch nicht spielabgenommen.</footer></main>
<script id="study-data" type="application/json">${payload}</script><script>
const data=JSON.parse(document.getElementById('study-data').textContent);let mode='cards',index=0;const select=document.getElementById('selection');const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function render(){const list=data[mode],entry=list[index];document.getElementById('card-image').src=entry.image;document.getElementById('card-image').alt=entry.title+' - '+entry.typeLabel;document.getElementById('card-title').textContent=entry.title;document.getElementById('card-type').textContent=entry.typeLabel;select.value=String(index);const n=entry.note;document.getElementById('explanations').innerHTML=n?'<h3>Warum dieser Name?</h3><p>'+escape(n.literal)+'</p><h3>Wie passt er zum Effekt?</h3><p>'+escape(n.effect)+'</p><h3>Einordnung in Netrunner</h3><p>'+escape(n.world)+'</p><div class="refs">Bekannte Bezüge: '+escape(n.references.join(', '))+'.'+(n.sources.length?'<br>'+n.sources.map(s=>'<a target="_blank" rel="noopener" href="'+escape(s.url)+'">'+escape(s.label)+'</a>').join(' · '):'')+'</div>':'<h3>Wiederverwendbares Muster</h3><p>Die markierten Felder zeigen Titel, Kosten, Typzeile, Illustration, Regeltext und die für diesen Kartentyp benötigten Zusatzwerte. Dazu liegen leere Hintergründe ohne Beschriftung und einzelne ausgefüllte Karten vor.</p><h3>Gleiche Lesestruktur</h3><p>Neue Testkarten werden in dieselben Felder eingesetzt. ICE haben ihren Regelbereich links, Programme eine eigene Stärkeanzeige nur bei Bedarf. Die Zahlen auf diesem Blueprint sind Platzhalter.</p>';document.querySelectorAll('#card-strip button').forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));}
function switchMode(next){mode=next;index=0;document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));select.innerHTML=data[mode].map((c,i)=>'<option value="'+i+'">'+escape(c.title)+'</option>').join('');const strip=document.getElementById('card-strip');strip.innerHTML='';data[mode].forEach((c,i)=>{const b=document.createElement('button');b.type='button';b.textContent=c.title;b.addEventListener('click',()=>{index=i;render()});strip.appendChild(b)});render();}
select.addEventListener('change',()=>{index=Number(select.value);render()});document.getElementById('previous').addEventListener('click',()=>{index=(index+data[mode].length-1)%data[mode].length;render()});document.getElementById('next').addEventListener('click',()=>{index=(index+1)%data[mode].length;render()});document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>switchMode(b.dataset.mode)));switchMode('cards');
</script></body></html>`;
}
