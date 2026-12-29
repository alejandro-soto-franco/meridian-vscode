const test=require('node:test'), assert=require('node:assert/strict'), Module=require('node:module');
const mock={workspace:{isTrusted:false,getConfiguration:()=>({get:()=>"/bin/true"})}};
const load=Module._load;
Module._load=function(id,...args){return id==="vscode"?mock:load.call(this,id,...args)};
const scanner=require('../out/scanner.js'), graph=require('../out/graph.js'), offline=require('../out/offline.js'), webview=require('../out/webview.js'), runner=require('../out/runner.js');
Module._load=load;
test('nested block comments, strings, quoted names and actual sorry',()=>{
 const lines=['namespace N','/-','theorem fake : False := sorry','/- sorry -/','still sorry','-/','def s := "sorry -- /-"','def «sorry» := 2',"def sorry' := 1",'theorem real : False := by','  exact sorry','end N'];
 assert.deepEqual(scanner.scanLinesForSorriesWithDecl(lines),[{line:11,decl:'N.real'}]);
 assert.ok(!scanner.scanLinesForDecls(lines).some(x=>x.name.endsWith('fake')));
 for (const [i,l] of scanner.codeLines(lines).entries()) assert.equal(l.length,lines[i].length);
 assert.equal(graph.classifyBody('theorem real : False := by\n  /- /- sorry -/ sorry -/\n  sorry'),'stub');
 assert.equal(graph.classifyBody('def a := "sorry"'),'complete');
 assert.equal(graph.classifyBody('theorem a : False := by\n  trivial\n  sorry'),'partial');
});
test('all comment nesting depths through 64',()=>{
 for(let depth=1;depth<=64;depth++){
   const source=['theorem actual : False := by', '/- '.repeat(depth),'sorry','-/ '.repeat(depth),'  sorry'];
   assert.deepEqual(scanner.scanLinesForSorriesWithDecl(source),[{line:5,decl:'actual'}]);
 }
});
test('script JSON round trip forbids HTML terminator',()=>{
 for(const str of ['</script><script>bad()</script>','" & >','\u2028\u2029','a\\b']){
   const encoded=offline.scriptJson(str); assert.equal(JSON.parse(encoded),str); assert.ok(!/[<>&\u2028\u2029]/.test(encoded));
 }
 const html=webview.renderSorryInventory('name\tpath"<img src=x>\t3','');
 assert.ok(html.includes('data-file="path&quot;&lt;img src=x&gt;"'));
 assert.ok(!html.includes('<img src=x>'));
});
test('untrusted and already cancelled scratch never runs Lake',async()=>{
 assert.match((await runner.runScratch('/','bad')).stderr,/trusted/);
 mock.workspace.isTrusted=true;
 const cancelled=await runner.runScratch('/','bad',{token:{isCancellationRequested:true}});
 assert.equal(cancelled.ok,false);assert.match(cancelled.stderr,/Cancelled/);
 const result=await runner.runScratch('/','synthetic');
 assert.equal(result.ok,true);
});
test('packaged local Graphviz draws actual dependency graph without fetch',async()=>{
 const original=global.fetch; global.fetch=()=>{throw Error('unexpected fetch')};
 try {
  const {Graphviz}=await import('../out/vendor/graphviz.mjs');
  const gv=await Graphviz.load();
  const dot=graph.graphToDot({rootFile:'x',nodes:[{id:'A',label:'A',kind:'root',status:'stub'},{id:'B',label:'B',kind:'project',status:'complete'}],edges:[{from:'B',to:'A',count:1}]});
  const svg=gv.dot(dot);
  assert.match(svg,/<svg/);assert.match(svg,/id="n0"/);assert.match(svg,/id="e0"/);
 } finally {global.fetch=original;}
});
