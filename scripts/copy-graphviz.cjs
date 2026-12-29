const fs = require('node:fs');
const path = require('node:path');
const src = path.dirname(require.resolve('@hpcc-js/wasm/graphviz'));
const output = 'out/vendor';
fs.mkdirSync(output,{recursive:true});
fs.copyFileSync(path.join(src,'graphviz.js'),path.join(output,'graphviz.mjs'));
fs.copyFileSync(path.join(src,'..','LICENSE'),path.join(output,'HPCC-LICENSE'));
