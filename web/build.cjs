// The same editor ships on all three platforms. Adapt only its host-specific surfaces.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
function page(){
 let source=fs.readFileSync(path.join(root,'shared','Aurea.html'),'utf8').replace(/\r\n/g,'\n');
 function once(from,to){
   if(source.split(from).length!==2)throw new Error('Review web integration point '+from.slice(0,40));
   source=source.replace(from,()=>to);
 }
 const start=source.indexOf("$('copy').onclick=e=>{"),end=source.indexOf('const menu=',start);
 if(start<0||end<=start||!source.slice(start,end).includes("window.prompt('aurea.copy'"))throw Error('Missing native copy contract');
 once(source.slice(start,end),fs.readFileSync(path.join(__dirname,'browser.js'),'utf8').replace(/\r\n/g,'\n')+'\n');
 once('Aurea · Prompt Studio Mobile','Aurea · Prompt Studio');
 once('<meta name="viewport"', '<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow"><meta name="viewport"');
 once('Offline · Temporary draft','On device · Temporary draft');
 once('Aurea Mobile</strong>','Aurea Web</strong>');
 once('Aurea Mobile · Prompts stay on your device. Drafts are held in memory and disappear when the app process ends.', 'Aurea Web · This page builds your prompt locally. Leaving or reloading the page clears your draft.');
 once('If the system closes the app, your draft is lost.', 'Leaving or reloading this page clears the draft. Your browser may keep previews.');
 once('Check for system updates and reopen the app.', 'Enable JavaScript in a current browser and reload this page.');
 once('Choose what you want to create. The options will change to match your choice.', 'Choose what you want to create. Options adapt to your choice. Your draft stays in this tab and clears when you leave or reload. Use fictional details.');
 const script=source.match(/<script>([\s\S]*?)<\/script>/)[1];
 const hash=crypto.createHash('sha256').update(script).digest('base64');
 once("script-src 'unsafe-inline'", "script-src 'sha256-"+hash+"'");
 if(/aurea\.copy|window\.prompt\(|Aurea Mobile|<script\s+src=/i.test(source))throw Error('Unexpected browser dependency');
 return source;
}
module.exports=page;
if(require.main===module){
 const out=path.join(__dirname,'build');
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'index.html'),page(),'utf8');
}
