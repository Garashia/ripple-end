// Run with Node.js from the project root. No packages are required.
const fs=require('node:fs'),assert=require('node:assert/strict');
const load=p=>fs.readFileSync(p,'utf8');
let html=load('index.html').replace(/<link rel="stylesheet" href="style\.css[^"]*">/,()=>'<style>\n'+load('style.css')+'\n</style>');
html=html.replace(/<script src="(src\/[\w.-]+)(?:\?[^"]*)?"><\/script>/g,(_,path)=>'<script>\n'+load(path)+'\n</script>');
html=html.replace("'assets/august.webp'",()=>"'data:image/webp;base64,"+fs.readFileSync('assets/august.webp').toString('base64')+"'");
const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
assert.equal(scripts.length,6);new Function(scripts.join('\n'));
assert(!html.includes('assets/august.webp')&&!html.includes('<script src=')&&!html.includes('rel="stylesheet"'));
assert(html.includes('data:image/webp;base64,'));
const path=process.argv[2]||'ripple-end.html';fs.writeFileSync(path,html);
console.log(path,fs.statSync(path).size,'bytes');
