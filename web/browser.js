// No clipboard reads. Only touch the system clipboard after an explicit user gesture.
let sending=false, generation=0;
$('copy').onclick=async e=>{
 const area=$('out'), text=area.value, status=$('status'), revision=generation;
 if(!e.isTrusted || sending || !text || $('copy').disabled)return;
 sending=true;
 const current=()=>revision===generation && area.value===text && !area.hidden;
 const select=()=>{
   area.focus({preventScroll:true});
   area.select();
   area.setSelectionRange(0,text.length);
 };
 try{
   let copied=false;
   if(window.isSecureContext && navigator.clipboard?.writeText){
     // A refusal is final. Offer manual copy instead of retrying another API.
     try{await navigator.clipboard.writeText(text);copied=true}catch{}
   }else if(typeof document.execCommand==='function'){
     select();
     try{copied=document.execCommand('copy')}catch{}
   }
   if(!current())return;
   if(copied)status.textContent='Copied. Paste it wherever you like.';
   else{
     select();
     status.textContent='Text selected. Choose Copy from the menu, or press Ctrl+C or ⌘C.';
   }
 }finally{sending=false}
};
// A restored page must never resurrect the previous user's draft.
function forgetDraft(){
 ++generation;
 closeList();
 $('reset').click();
 for(const id of ['aud','form','limit','goal','kw','me','bot'])$(id).value='';
 $('tags').replaceChildren();$('slots').replaceChildren();
 $('out').value='';$('status').textContent='';$('msg').textContent='';
 if(!$('about').hidden)$('aboutButton').click();
}
window.addEventListener('pagehide',forgetDraft);
window.addEventListener('pageshow',e=>{if(e.persisted)forgetDraft()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')window.aureaDismissPicker()});
