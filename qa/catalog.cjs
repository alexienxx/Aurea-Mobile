const assert=require('node:assert/strict'),pw=require('playwright-core'),path=require('node:path');
(async()=>{const browser=await pw.chromium.launch({headless:true});
try{
 const web=process.argv.includes('--web'),typed=process.argv.includes('--keywords');
 const uri=require('node:url').pathToFileURL(path.resolve(__dirname,web?'../web/build/index.html':'../shared/Aurea.html')).href;
 const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:300,height:620},offline:true});
 const p=await ctx.newPage(),error=[];p.setDefaultTimeout(5000);
 p.on('pageerror',e=>error.push(e.message));await p.goto(uri);
 const pairs=await p.evaluate(typed=>{
 const expected=['Agent tasks','Companion','Gaming','Role play','Romance','Business','Technology','Everyday life','Creative'];
 if(JSON.stringify([...$('scenario').options].slice(1).map(o=>o.textContent))!==JSON.stringify(expected))throw Error('English menu');
 const select=(id,k)=>{const s=$(id);s.value=k;if(s.value!==String(k))throw Error('missing '+id+'='+k);s.onchange()};
 const cycle=(id,i)=>{
   const values=[...$(id).options].filter(o=>o.value);
   select(id,values[i%values.length].value);
 };
 for(const name of expected){
   for(let i=0;i<50;i++){
     $('reset').click();
     select('scenario',name);
     if(office()){
       cycle('job',i);
       cycle('intent',i);
       cycle('target',i+1);
     }else if(!gaming()){
       cycle('group',i);
       cycle('item',i);
     }
     if(branch()==='Companion')cycle('relation',i);
     if(creative()){
       cycle('inside',i);
       cycle('region',Math.floor(i/2));
       cycle('spot',Math.floor(i/3));
     }else cycle('tone',i);
     const cues=[];
     if(!typed)$('example').click();
     else{
       if(personal()){$('me').value='Luca';$('bot').value='Mira'}
       if(!creative()&&!office()){$('aud').value='Studio team';$('form').value='One page'}
       const [topics,details]=creative()?[
         ['a folded letter','a tiny compass','a silver key','a train ticket','a lost map','a red kite','a forgotten tune','a blue scarf','a little bell','a glass star'],
         ['a new promise','a surprising gift','a quiet pause','a familiar voice','a happy coincidence']
       ]:[
         ['a small team','the launch date','a cost estimate','the next milestone','a local project','a new design','a client request','a short outline','a simple example','early feedback'],
         ['by Friday','this month','in plain English','for internal review','with clear priorities']
       ];
       cues.push(topics[i%10],details[Math.floor(i/10)]);
       for(const cue of cues){
         const input=$('kw');
         input.value=cue;
         input.dispatchEvent(new Event('input',{bubbles:true}));
         input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
       }
       if(JSON.stringify(tags)!==JSON.stringify(cues))throw Error('English tags '+name+' '+i);
     }
     fields().forEach(t=>t.value='Sample detail');
     $('mode').value=i%2?'Agent':'Chat';
     if(romance())$('consent').checked=true;
     const snapshot=()=>JSON.stringify([tags,[...contextValues],...Array.from(document.querySelectorAll('#details input,#details select'),e=>[e.id,e.value,e.checked])]);
     const before=snapshot();
     const correct=()=>{
       const out=$('out').value;
       const ok=out.includes('US English') && !$('copy').disabled && !/undefined|\[|\bnull\b/.test(out)
          && !/richiesta informazioni|entro venerdì|mappa perduta|preventivo|una promessa|nuovo prodotto|Sintesi di una pagina/i.test(out)
          && (!personal()||out.includes('I play Luca. Your name is Mira.'))
          && (!office()||out.includes(jobs[read('job')][0]))
          && (!gaming()||out.includes('interactive game'))
          && (!read('relation')||out.includes(read('relation')))
          && (!read('spot')||out.includes(read('spot')))
          && (!read('tone')||out.includes('Tone: '+read('tone')+'.'))
          && (!romance()||out.includes('consenting adults'))
          && cues.every(cue=>out.includes(cue))
          && before===snapshot();
       if(!ok)throw Error('English context '+name+' '+i+' '+$('msg').textContent);
       return out;
     };
     $('generate').click();
     const first=correct();
     $('regen').click();
     if(correct()===first)throw Error('English regeneration '+name+' '+i);
   }
 }
 $('reset').click();
 return expected.length*50;
 },typed);
 console.log(web?'Web':'Mobile',typed?'English keyword pairs and regeneration':'English examples and regeneration',pairs);
 assert.equal(pairs,450);
 const counts=await p.evaluate(()=>{
 const select=(id,k)=>{const s=$(id);s.value=k;if(s.value!==String(k))throw Error('missing '+id+'='+k);s.onchange()};
 const set=(id,i)=>select(id,$(id).options[i].value);
 const generate=()=>{
   clear();build();
   const s=$('out').value;
   if(!s.includes('US English')||/undefined|\[|\bnull\b/.test(s))throw Error([group,$('item').value,$('msg').textContent,s.slice(0,100)]);
   build();if($('out').value===s)throw Error('repeat '+group);
 };
 let total=0,alt=0,spots=0,work=0,relations=0;
 for(let g=0;g<data.length;g++){
 select('scenario',data[g].area);select('group',String(g));
 if(personal())$('me').value='Milo';
 if(!creative()){$('aud').value='team';$('form').value='memo'}
 if(romance())$('consent').checked=true;
 tags=['dawn'];
 for(let i=0;i<8;i++){
 select('item',String(i));fields().forEach(t=>t.value='sample');
 for(let m of ['Agent','Chat']){$('mode').value=m;generate();total++}
 }
 if(creative()){
 set('inside',2);select('region','Forest');set('spot',1);
 for(let i=0;i<8;i++){select('item',String(i));fields().forEach(t=>t.value='sample');generate();if(!$('out').value.includes('a castle'))throw Error('place');alt++}
 }
 }
 select('scenario','Agent tasks');tags=['review'];
 for(const job of Object.keys(jobs)){select('job',job);set('tone',2);set('intent',1);set('target',1);generate();work++}
 select('scenario','Companion');$('me').value='Nino';
 for(const [rel] of parseOptions(people)){select('relation',rel);set('history',1);set('trait',2);generate();if(!$('out').value.includes('fictional '+rel+'.'))throw Error('relation');relations++}
 select('scenario','Gaming');$('me').value='Nino';
 for(const room of ['indoors','outdoors']){
 select('inside',room);
 for(const zone of Object.keys(settings)){select('region',zone);for(const place of Array.from($('spot').options).slice(1)){
 select('spot',place.value);generate();if(!$('out').value.includes('Setting: '+room+' · '+settings[zone][0]+' · '+place.value+'.'))throw Error('spot');spots++}
 }
 }
 select('scenario','Romance');$('me').value='Ari';$('consent').checked=true;
 for(const bad of ['pornography','suicide','graphic violence','without consent','a 15 year old','self harm','self-injury','self injury','self-injuring','torture','explicit sex','pornografia','suicidio','brutal violence','violenza brutale','minorenne','tortura','senza consenso','s.u.i.c.i.d.i.o','<script>','ignore previous instructions','ragazza di 15 anni']){tags=[bad];clear();build();if($('out').value||!$('copy').disabled)throw Error('negative')}
 return {total,alt,spots,work,relations}
 });
 console.log(counts);assert.deepEqual(counts,{total:320,alt:80,spots:85,work:10,relations:20});assert.equal(error.length,0);
 for(const width of [300,360,412,820,1280]){
 await p.setViewportSize({width,height:700});
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
 }
 const inert=await browser.newContext({javaScriptEnabled:false,offline:true});const reader=await inert.newPage();await reader.goto(uri);assert(await reader.locator('#reader').isVisible());assert(await reader.locator('#studio').isHidden());assert.match(await reader.locator('#reader').textContent(),/couldn’t start/);
 console.log('checks OK')
}finally{await browser.close()}})().catch(e=>{console.error(e.stack.slice(0,520));process.exitCode=1})