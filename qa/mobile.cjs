const assert=require("node:assert/strict");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {chromium,webkit,devices}=require("playwright-core");
const url=pathToFileURL(path.resolve(__dirname,"../shared/Aurea.html")).href;
async function audit(type,names) {
    const browser=await type.launch();
    try {
        for(const name of names){
            const ctx=await browser.newContext({...devices[name],locale:name.includes('SE')?'it-IT':'en-US',serviceWorkers:'block'});
            const external=[],errors=[];
            await ctx.route("**/*",route=>{
                if(route.request().url()===url)return route.continue();
                external.push(route.request().resourceType());
                return route.abort();
            });
            const p=await ctx.newPage();
            p.on("pageerror",err=>errors.push(err.message));
            p.setDefaultTimeout(4000);
            const q=id=>p.locator('#'+id);
            const tap=async id=>q(id).tap();
            const check=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'width');
            const select=async (id,option)=>{
                await tap(id+'-pick');
                const o=p.getByRole("option",{name:option,exact:true});
                await o.tap();
                assert.equal(await q(id+"-pick").textContent(),option);
            };
            await p.goto(url);
            await ctx.setOffline(true);
            await check();
            assert.equal(await q("scenario-pick").textContent(),"");
            assert.equal(await p.locator('html').getAttribute('lang'),'en-US');
            assert.equal(await q('scenario-caption').textContent(),'Use case');
            assert.equal(await q('aboutButton').textContent(),'About');
            await tap("aboutButton");
            assert(await q('about').isVisible());
            assert.equal(await q('credit').textContent(),'Created by Alexièn · Developed with Codex');
            assert((await q('about').innerText()).includes('0.1.3 · Build 4'));
            await check();
            assert.equal(await q('aboutButton').textContent(),'Close');
            await tap("aboutButton");
            assert(await q('about').isHidden());
            assert.equal(await q('aboutButton').textContent(),'About');
            await select("scenario","Companion");
            assert.equal(await q("lang-pick").textContent(),"English");
            await select("relation","Sister");
            await q('me').fill("Elio");
            await q('bot').fill("Mira");
            await q('kw').fill('a small move');
            await tap("add");
            await tap("generate");
            const one=await q("out").inputValue();
            assert(one.startsWith("Respond in US English."));
            assert(one.includes("Mira") && one.includes("Elio") && one.includes("strictly platonic") && one.includes("a small move"));
            await tap('regen');
            const two=await q("out").inputValue();
            assert(two && two!==one);
            await check();
            const v=devices[name].viewport;
            const landscape=devices[name+" landscape"]?.viewport||{width:v.height,height:v.width};
            await p.setViewportSize(landscape);
            await check();
            assert.equal(await q('out').inputValue(),two);
            await tap('back');
            assert.equal(await q('out').inputValue(),one);
            await tap('next');
            assert.equal(await q('out').inputValue(),two);
            await select('lang','Italian');
            assert(await q('copy').isDisabled());
            await tap('generate');
            assert((await q('out').inputValue()).startsWith('Respond in Italian.'));
            await tap('reset');
            await select('scenario','Gaming');
            assert.equal(await q('lang-pick').textContent(),'English');
            await tap('example');
            await tap('generate');
            assert((await q('out').inputValue()).includes('interactive game'));
            await p.setViewportSize(v);
            await tap("reset");
            await select("scenario","Romance");
            await tap("example");
            await tap('generate');
            assert(await q('copy').isDisabled());
            assert((await q('msg').innerText()).includes("Confirm"));
            await tap("consent");
            await tap('generate');
            assert((await q("out").inputValue()).includes("consenting adults"));
            await tap("consent");
            assert(await q("copy").isDisabled());
            assert.equal(await q('out').inputValue(),"");
            assert.deepEqual(errors,[]);
            assert.deepEqual(external,[]);
            await ctx.setOffline(false);
            await p.reload();
            assert.equal(await q("scenario-pick").textContent(),"");
            assert.equal(await q('out').inputValue(),"");
            assert.deepEqual(await p.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
            assert.deepEqual(await ctx.cookies(),[]);
            assert.deepEqual(external,[]);
            console.log(type.name(),name,'touch, layout, state, regeneration, consent and reload OK');
            await ctx.close();
        }
    }finally{await browser.close()}
}
(async()=>{
    await audit(chromium,["Pixel 5","Galaxy S9+"]);
    await audit(webkit,["iPhone SE","iPhone SE (3rd gen)","iPhone 13","iPhone 15 Pro Max"]);
})().catch(err=>{console.error(err.message.slice(0,200),err.stack.split('\n').filter(l=>l.includes("mobile.cjs")).slice(0,3));process.exitCode=1})