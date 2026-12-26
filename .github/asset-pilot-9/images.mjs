import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync} from "node:fs";
import {setTimeout as delay} from "node:timers/promises";
import {verifyWindowsCardImages} from "./verify-windows-card-images.mjs";
const [build,phase]=process.argv.slice(2);
const index=readFileSync("/pilot/assets-game-v1.index.json");
assert.equal(createHash("sha256").update(index).digest("hex"),"928eeef4fc28e1bd7655dc5a504ae8954425b0cad51af8e5f6e62af428ce30e9");
const rows=JSON.parse(index).bindings;
const images=rows.map(b=>[b.sourcePath,{...b,id:b.catalogCardId,language:b.language==="identity"?"en":b.language}]);
const api="http://127.0.0.1:19125", web="http://127.0.0.1:19124";
const origin=process.env.ORIGIN;
const loginName="testadmin";
const password=readFileSync("/root/pilot-password","utf8").trim();
assert.deepEqual(readFileSync("/proc/net/dev","utf8").trim().split("\n").slice(2).map(x=>x.split(":")[0].trim()),["lo"]);
let ready=false, seen;
const healthLimit=Date.now()+95000;
for(let i=0;Date.now()<healthLimit;i++){
 try {
   const r=await fetch(api+"/health");
   const h=await r.json();
   const page=await fetch(web,{signal:AbortSignal.timeout(6000)});
   const observation=JSON.stringify({health:r.status,storage:h.storage?.ok,build:h.build?.buildNumber,hold:h.updateHeld,web:page.status});
   await page.body?.cancel();
   if(seen!==observation)console.log("READINESS",seen=observation);
   if(h.ok && h.storage?.ok && String(h.build?.buildNumber)===build && !h.updateHeld && page.ok){ready=true;break;}
 }catch(e){if(e.cause?.code!=="ECONNREFUSED")throw e;if(seen!==e.cause.port)console.log("WAITING",seen=e.cause.port);}
 await delay(500);
}
assert(ready,phase);
const headers={"content-type":"application/json",origin};
const res=await fetch(origin+"/api/account/login",{method:"POST",headers,body:JSON.stringify({loginName,password})});
assert.equal(res.status,200);
assert.equal((await res.json()).account.role,"admin");
const cookie=res.headers.get("set-cookie").split(";")[0];
assert.equal((await fetch(origin+"/api/account/session",{headers:{cookie}})).status,200);
const start=Date.now();
const result=await verifyWindowsCardImages(web,images);
assert.equal(result.checked,2930);
assert(result.previews>0);
console.log("IMAGES_OK",JSON.stringify({build,phase,login:true,offline:true,...result,ms:Date.now()-start}));
