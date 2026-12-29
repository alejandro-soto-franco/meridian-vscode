const assert=require('node:assert/strict'), fs=require('node:fs'), http=require('node:http'), Module=require('node:module');
const {chromium}=require('playwright');
const old=Module._load;
const vscode={Uri:{joinPath:(...xs)=>xs.join('/')}};
Module._load=function(id,...args){return id==="vscode"?vscode:old.call(this,id,...args)};
const {renderDepGraph,renderSorryInventory}=require('../out/webview.js');
const {offlineHtml}=require('../out/offline.js');
const {GapsPanel}=require('../out/gapsView.js');
Module._load=old;
const mock={cspSource:"'self'",asWebviewUri:()=>'/vendor/graphviz.mjs'};
const pageHtml=offlineHtml(mock,'',renderDepGraph('digraph G {\n  A [id="n0", label="safe"]; B [id="n1", URL="https://example.invalid"]; A -> B [id="e0"];\n}',''));
const gaps=offlineHtml(mock,'',GapsPanel.prototype.render.call({},'digraph G { A [id="n0"]; B [id="n1"]; A -> B [id="e0"]; }',
 {A:{label:'A',file:'A.lean',line:1,kind:'root'},B:{label:'B',file:'B.lean',line:1,kind:'project'}},
 {A:{neighbours:['B'],edges:['e0']},B:{neighbours:['A'],edges:['e0']}},{A:'n0',B:'n1'},{e0:{from:'A',to:'B',count:1,uses:[]}},'default'));
const inventory=offlineHtml(mock,'',renderSorryInventory('name\tfile"<img src=x>\t3',''));
(async()=>{
 const server=http.createServer((req,res)=>{
   if(req.url==='/vendor/graphviz.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync('out/vendor/graphviz.mjs'))}
   else {res.setHeader('Content-Type','text/html');res.end(req.url==='/inventory'?inventory:req.url==='/gaps'?gaps:pageHtml)}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const origin='http://127.0.0.1:'+server.address().port;
 let browser;
 try{
  browser=await chromium.launch({executablePath:process.env.MERIDIAN_CHROMIUM_BIN || '/usr/bin/chromium',headless:true,args:['--no-sandbox']});
  const page=await browser.newPage();const errors=[],remote=[];
  await page.addInitScript(()=>{window.acquireVsCodeApi=()=>({postMessage:m=>{window.lastMessage=m}})});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',r=>{if(!r.request().url().startsWith(origin+'/')){remote.push(r.request().url());return r.abort()}return r.continue()});
  await page.goto(origin+'/');
  await page.locator('#graph svg #n0').waitFor({timeout:10000});
  assert.equal(await page.locator('#graph svg #e0').count(),1);
  assert.equal(await page.locator('#graph svg [href], #graph svg [*|href]').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  await page.goto(origin+'/gaps');
  await page.locator('#stage svg #n0').waitFor({timeout:10000});
  assert.equal(await page.locator('#stage svg #e0').count(),1);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  await page.goto(origin+'/inventory');
  const link=page.locator('a[data-file]');await link.click();
  assert.deepEqual(await page.evaluate(()=>window.lastMessage),{type:'openFile',file:'file"<img src=x>',line:3});
  assert.equal(await page.locator('img').count(),0);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  console.log('Chromium: offline Graphviz WASM, node and edge IDs, external URL stripping, escaped inventory link and zero off-origin requests passed.');
 }finally{await browser?.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
