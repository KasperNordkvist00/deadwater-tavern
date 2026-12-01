// shot.mjs: serve the project, open a page in headless Edge, wait for window.READY, save a screenshot.
// Usage: node tools/models/shot.mjs <path?query> <out.png> [width] [height]
// /dl/<file> serves from your Downloads folder, so raw models can be looked at before they are imported.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import os from 'node:os';import puppeteer from 'puppeteer-core';
const ROOT=path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/,'$1')),'../..');
const DL=path.join(os.homedir(),'Downloads');
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.css':'text/css'};
const [,,page,out,W='1600',H='1000']=process.argv;
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);const f=u.startsWith('/dl/')?path.join(DL,u.slice(4)):path.join(ROOT,u);
  if(!f.startsWith(ROOT)&&!f.startsWith(DL)){r.writeHead(403);return r.end()}
  fs.readFile(f,(e,b)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(b)})});
await new Promise(r=>srv.listen(0,r));const port=srv.address().port;
const exe=['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe','C:/Program Files/Google/Chrome/Application/chrome.exe'].find(p=>fs.existsSync(p));
const b=await puppeteer.launch({executablePath:exe,headless:'new',args:process.env.GPU?['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
try{const p=await b.newPage();await p.setViewport({width:+W,height:+H});
  p.on('console',m=>{if(['error','warning','warn'].includes(m.type())||/^\[log\]/.test(m.text()))console.log(`[${m.type()}]`,m.text())});p.on('pageerror',e=>console.log('[pageerror]',e.message));
  await p.goto(`http://localhost:${port}/${page}`,{waitUntil:'load',timeout:120000});
  // WAITFOR: an expression to wait for instead of window.READY; EVAL: run this in the page, then wait SETTLE ms
  await p.waitForFunction(process.env.WAITFOR||'window.READY===true',{timeout:+(process.env.WAIT||240000),polling:500});
  if(process.env.EVAL){const r=await p.evaluate(process.env.EVAL);if(r!=null)console.log('eval:',r);await new Promise(r=>setTimeout(r,+(process.env.SETTLE||3000)))}
  const info=await p.evaluate('window.INFO||""');if(info)console.log(info);
  await p.screenshot({path:out});console.log('saved',out)}
catch(e){console.log('FAILED',e.message)}
finally{await b.close();srv.close()}
