// Exercise a local copy with synthetic typed tags. No clipboard read or user profile.
const assert=require('node:assert/strict');
const pw=require('playwright-core');
const serve=require('../web/serve.cjs');
const profiles=[
 ['chromium','Desktop Chrome'],['chromium','Pixel 5'],['chromium','Galaxy S9+'],
 ['webkit','iPhone SE'],['webkit','iPhone 15 Pro Max'],['webkit','iPad Mini'],['firefox','Desktop Firefox']
];
const samples=[
 ['Agent tasks','vendor quote, delivery by Friday','Write an email'],
 ['Companion','a walk, quiet picnic'],['Gaming','a castle, moonlit duel'],
 ['Role play','missing map, lighthouse'],['Romance','woods, garden, lover'],
 ['Business','new product, low budget'],['Technology','Windows, offline tests'],
 ['Everyday life','morning practice, weekly review'],['Creative','golden bridge, rain']
];
async function run(){
 const {server,url}=await serve();
 try{
  assert.equal((await fetch(url+'private')).status,404);
  assert.equal((await fetch(url,{method:'POST'})).status,404);
  assert.match((await fetch(url)).headers.get('cache-control'),/no-store/);
  for(const [name,profile] of profiles){
   const browser=await pw[name].launch({headless:true});
   try{
    const options=pw.devices[profile];assert(options,profile);
    const ctx=await browser.newContext({...options,locale:'en-US',serviceWorkers:'block'});
    const p=await ctx.newPage(),errors=[],outside=[];
    p.on('pageerror',err=>errors.push(err.message));
    p.on('dialog',async dialog=>{errors.push(dialog.type());await dialog.dismiss()});
    await ctx.route('**/*',r=>{
     if(r.request().url()===url)return r.continue();
     outside.push(r.request().resourceType());return r.abort();
    });
    p.setDefaultTimeout(4500);
    const q=id=>p.locator('#'+id);
    const touch=l=>options.hasTouch?l.tap():l.click();
    async function select(id,choice){
      await touch(q(id+'-pick'));
      const opts=p.getByRole('option');
      await touch(choice?p.getByRole('option',{name:choice,exact:true}):opts.nth(1));
    }
    const width=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width');
    await p.goto(url);
    assert(await q('studio').isVisible());
    assert.equal(await q('scenario-pick').innerText(),'');
    await ctx.setOffline(true);
    for(const [area,terms,job] of samples){
     await select('scenario',area);
     if(job)await select('job',job);
     if(['Business','Technology','Everyday life','Creative'].includes(area))await select('item');
     if(await q('me').isVisible()){await q('me').fill('Nora');await q('bot').fill('Eli')}
     for(const id of ['aud','form'])if(await q(id).isVisible())await q(id).fill(id==='aud'?'Team':'One page');
     for(const f of await p.locator('#slots input').all())await f.fill('Sample project');
     if(area==='Romance')await q('consent').check();
     const input=q('kw');
     await input.focus();
     await input.pressSequentially(terms);
     await input.press('Enter');
     assert.equal(await p.locator('#tags button').count(),terms.split(',').length);
     await width();
     await touch(q('generate'));
     const first=await q('out').inputValue();
     assert(first.includes('US English'),area+' '+await q('msg').innerText());
     await touch(q('regen'));
     const next=await q('out').inputValue();
     assert(next && next!==first && next.includes('US English'));
     for(const term of terms.split(', '))assert(next.toLowerCase().includes(term.toLowerCase()),area+' missing '+term);
     if(area==='Gaming'){
       const {width:w,height:h}=options.viewport;
       await p.setViewportSize({width:h,height:w});await width();
       const other=await ctx.newPage();await other.bringToFront();await p.bringToFront();await other.close();
       assert.equal(await q('out').inputValue(),next);
       await p.setViewportSize(options.viewport);
       await touch(q('back'));assert.equal(await q('out').inputValue(),first);
       await touch(q('next'));assert.equal(await q('out').inputValue(),next);
     }
     if(area==='Agent tasks' && name==='chromium'){
       await ctx.grantPermissions([],{origin:url});
       await touch(q('copy'));
       await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('selected'));
       assert(await q('out').evaluate(t=>t.selectionStart===0 && t.selectionEnd===t.value.length));
     }
     await touch(q('reset'));assert.equal(await q('out').inputValue(),'');
     assert.equal(await q('scenario-pick').innerText(),'');
    }
    await select('scenario','Gaming');await touch(q('example'));await touch(q('generate'));
    await ctx.setOffline(false);
    await p.goto('about:blank');await p.goBack();await q('studio').waitFor();
    assert.equal(await q('out').inputValue(),'');
    assert.equal(await q('scenario-pick').textContent(),'');
    await select('scenario','Companion');await touch(q('example'));await p.reload();
    assert.equal(await q('scenario-pick').textContent(),'');
    assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
    assert.deepEqual(await ctx.cookies(),[]);assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
    console.log(name,browser.version(),profile,'9 typed cases + variants, reset, rotate, reload, back, storage and network OK');
   }finally{await browser.close()}
  }
 }finally{server.closeAllConnections();server.close()}
}
run().catch(e=>{console.error(e.message.slice(0,320),e.stack.split('\n').filter(l=>l.includes('web.cjs')).slice(0,3));process.exitCode=1});
