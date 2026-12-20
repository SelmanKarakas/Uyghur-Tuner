function displayNotes(){
 $('preview').textContent=(raw&&!targets.length?rawNames:targets.map(nameOf)).join(' / ')+' · A4 = '+ref+' Hz'
 if(raw||gh||sat||tem||qal)return;for(let i=0;i<2;i++){$('dPitch'+i).textContent=$('duZoomNote'+i).textContent=nameOf(targets[i]);$('pluck'+i).textContent=stringNumber(i)+' · '+T(i?'Right':'Left')+' · '+nameOf(targets[i])}
}
displayNotes()
document.querySelectorAll('.wire').forEach((wire,i)=>{
 wire.onclick=$('pluck'+i).onclick=()=>{
  hearString(i)
  if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
   $('dPath'+i).querySelector('.dRun').animate?.([{transform:'translateX(0)'},{transform:'translateX(2px)'},{transform:'translateX(0)'}],{duration:95,iterations:4})
 }
 wire.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();wire.onclick()}}
})
$('drone').onclick=()=>{
 const on=!droneOn;stopTone();droneOn=on;$('drone').setAttribute('aria-pressed',droneOn)
 if(droneOn)tone(idx)
}
$('stage').onclick=async()=>{
 const on=document.body.classList.toggle('stage')
 $('stage').textContent=T(on?'Exit':'Full screen')
 try{if(on)await document.documentElement.requestFullscreen();else if(document.fullscreenElement)await document.exitFullscreen()}catch{}
 window.scrollTo(0,0)
}
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement){document.body.classList.remove('stage');$('stage').textContent=T('Full screen')}})
let presets=[]
try{presets=JSON.parse(localStorage[bass?bass+'Saved':dolan?'dolanSaved':br?'brSaved':chap?'chapSaved':qumul?'qumulSaved':chang?'changSaved':dilt?'diltarSaved-'+dilt:qal?'qalunSaved':tem?'temburSaved':sat?'satarSaved':raw?'rawapSaved':hus?'hushtarSaved':gh?'ghijekSaved':'dutarSaved']||'[]')}catch{}
function refresh(){
 if(sat)paintLibrary()
 $('saves').replaceChildren()
 presets.forEach(({title,notes,hz},i)=>$('saves').add(new Option(title+' · '+notes.map(nameOf).join('/')+' · '+hz+' Hz',i)))
 $('saves').hidden=$('recall').disabled=$('remove').disabled=!presets.length
}
refresh()
function persist(list){
 try{localStorage[bass?bass+'Saved':dolan?'dolanSaved':br?'brSaved':chap?'chapSaved':qumul?'qumulSaved':chang?'changSaved':dilt?'diltarSaved-'+dilt:qal?'qalunSaved':tem?'temburSaved':sat?'satarSaved':raw?'rawapSaved':hus?'hushtarSaved':gh?'ghijekSaved':'dutarSaved']=JSON.stringify(list);presets=list;refresh();$('notice').textContent=T('Saved');return true}
 catch{$('notice').textContent=T('Storage unavailable')}
}
$('remember').onclick=()=>{
 const title=$('nickname').value.trim()
 if(!title)return $('nickname').focus()
 persist([{title,notes:[...targets],hz:ref},...presets.filter(p=>!sat||!p.auto||!matchesSat(p))]);$('nickname').value=''
}
$('recall').onclick=()=>{const item=presets[$('saves').selectedIndex];ref=item.hz;applyNotes(...item.notes);goTab(false)}
$('remove').onclick=()=>{if(confirm(T('Delete')+'?'))persist(presets.filter((_,i)=>i!==$('saves').selectedIndex))}
for(let i=33;i<=88;i++)$('sourceNote').add(new Option(nameOf(i),i))
$('sourceNote').value=50
let proposal
$('sourceNote').onchange=()=>{$('use').disabled=true;$('result').textContent=''}
$('capture').onclick=()=>{
 $('use').disabled=true
 if(!stream||osc||performance.now()-last>300||historyHz.length<3||Math.max(...historyHz)/Math.min(...historyHz)>1.012)return $('result').textContent=T('Play a steady note with the microphone on.')
 const f=historyHz.slice().sort((a,b)=>a-b)[1]
 proposal=Math.round(f*10*2**((69-$('sourceNote').value)/12))/10
 $('use').disabled=proposal<400||proposal>480
 $('result').textContent=f.toFixed(2)+' Hz → A4 = '+proposal+' Hz'+($('use').disabled?' · '+T('Check string and octave')+' (400–480 Hz)':'')
}
function calibrate(v){ref=v;applyNotes(...targets);$('sourceNote').onchange()}
$('use').onclick=()=>calibrate(proposal)
$('normal').onclick=()=>calibrate(440)
function rawOrder(notes){
 return notes?.length===7 && notes.every((n,i)=>n%12===rawPitch[6-i]) ? notes.slice().reverse() : notes
}
const sessions={}
function instrument(next){
 const neck=next==='short'||next==='long'?next:''
 const low=['bassGh','bassHus'].includes(next)?next:''
 if(dolan===(next==='dolan')&&br===(next==='bassRawap')&&chap===(next==='chap')&&qumul===(next==='qumul')&&bass===low&&chang===(next==='chang')&&dilt===neck&&qal===(next==='dolan'||next==='bassRawap'||next==='chap'||!!neck||next==='qumul'||next==='qalun'||next==='chang')&&tem===(next==='tembur')&&sat===(next==='satar')&&hus===(next==='hushtar')&&gh===(!!low||next===true||next==='hushtar')&&raw===(next==='rawap'))return
 stopTone();stop()
 sessions[key()]={targets:[...targets],ref,presets}
 dolan=next==='dolan';br=next==='bassRawap';chap=next==='chap';qumul=next==='qumul';chang=next==="chang";dilt=neck;qal=dolan||br||chap||qumul||chang||!!neck||next==='qumul'||next==='qalun';tem=next==='tembur';sat=next==='satar';hus=next==='hushtar';bass=low;gh=!!bass||hus||next===true;loadPegs();raw=next==="rawap";idx=0;manual=false
 let state=sessions[key()]
 try{state=state||JSON.parse(localStorage[key()])}catch{}
 targets=dolan?(state?.targets?.length===10?[...state.targets]:[...dolNotes]):br?(state?.targets?.length===3?[...state.targets]:[...brNotes]):chap?(state?.targets?.length===5?[...state.targets]:[...cpNotes]):qumul?(state?.targets?.length===9?[...state.targets]:[...kuNotes]):bass?(state?.targets?.length===4?[...state.targets]:[...bassDefault]):chang?(state?.targets?.length===21?[...state.targets]:[...chNotes]):dilt?(state?.targets?.length===dSets[dilt].length?[...state.targets]:[...dSets[dilt]]):qal?(state?.targets?.length===17?[...state.targets]:[...qStandard]):tem?(state?.targets?.length===5?[...state.targets]:[...tmStandard]):state?.targets||((raw||sat)?[]:[...ghDefault]);ref=state?.ref||440
 presets=state?.presets||[]
 try{if(!state?.presets)presets=JSON.parse(localStorage[bass?bass+'Saved':dolan?'dolanSaved':br?'brSaved':chap?'chapSaved':qumul?'qumulSaved':chang?'changSaved':dilt?'diltarSaved-'+dilt:qal?'qalunSaved':tem?'temburSaved':sat?'satarSaved':raw?'rawapSaved':hus?'hushtarSaved':gh?'ghijekSaved':'dutarSaved']||'[]');if(dilt)localStorage.diNeck=dilt;localStorage.instrument=dolan?'dolan':br?'bassRawap':chap?'chap':qumul?'qumul':bass?bass:chang?'chang':dilt?dilt:qal?'qalun':tem?'tembur':sat?'satar':raw?'rawap':hus?'hushtar':gh?'ghijek':'dutar'}catch{}
 if(raw){
  targets=rawOrder(targets)
  if(String(targets)==="72,67,62,57,64,59,66"&&state?.rawVersion!==4)targets=[...rawStandard]
  if(String(targets)==="72,67,62,57,52,47,42"&&!state?.rawVersion)targets=[...rawStandard]
  if(String(targets)==="60,55,50,45,52,47,54"&&state?.rawVersion===2)targets=[...rawStandard]
  if(!Array.isArray(targets)||targets.length!==7||!targets.every((n,i)=>Number.isInteger(n)&&n>=33&&n<=81&&n%12===rawPitch[i]))targets=[...rawStandard]
  presets=presets.map(item=>({...item,notes:rawOrder(item.notes)}))
 }
 if(tem&&String(targets)==='55,55,62,57,57'&&state?.tmVersion!==2)targets=[...tmStandard]
 $('satStatus').textContent=''
 if(sat&&targets.length&&!state?.presets&&!satTunings.some(a=>String(a)===String(targets))){
  try{if(!localStorage.satarMigratedV2){if(archiveSat())localStorage.satarMigratedV2='1'}}catch{}
 }
 $('notice').textContent=$('nickname').value=''
 if(sat&&!targets.length)targets=[...satTunings[0]]
 $('sourceNote').value=bass?57:gh?69:50;$('sourceNote').onchange();refresh();render()
}
$('diMode').onclick=()=>{let n='long';try{if(localStorage.diNeck==='short')n='short'}catch{}instrument(n)}
$('dolMode').onclick=()=>instrument('dolan')
$('brMode').onclick=()=>instrument('bassRawap')
$('cpMode').onclick=()=>instrument('chap')
$('kuMode').onclick=()=>instrument('qumul')
$('chMode').onclick=()=>instrument('chang')
$('qMode').onclick=()=>instrument('qalun')
$('temMode').onclick=()=>instrument('tembur')
$('satMode').onclick=()=>instrument('satar')
$('rawMode').onclick=()=>instrument('rawap')
$('husMode').onclick=()=>instrument('hushtar')
$('bgMode').onclick=()=>instrument('bassGh')
$('bhMode').onclick=()=>instrument('bassHus')
$('ghMode').onclick=()=>instrument(true)
$('dutarMode').onclick=()=>instrument(false)
$('standard').onclick=()=>applyNotes(...(bass?bassDefault:ghDefault))
let initialGh=false
try{initialGh=['dolan','bassRawap','chap','qumul','bassGh','bassHus','long','short','chang'].includes(localStorage.instrument)?localStorage.instrument:localStorage.instrument==='qalun'?'qalun':localStorage.instrument==='hushtar'?'hushtar':localStorage.instrument==="tembur"?"tembur":localStorage.instrument==='satar'?'satar':localStorage.instrument==='rawap'?'rawap':localStorage.instrument==='ghijek'}catch{}
if(initialGh)instrument(initialGh)
try{
 const tab=sessionStorage.dutarTab;sessionStorage.removeItem('dutarTab')
 if(['prefsTab','metroTab'].includes(tab))$(tab).click()
}catch{}

function matchesSat(p){return +p.hz===+ref&&String(p.notes)===String(targets)}
function archiveSat(){
 const known=presets.some(matchesSat)
 const ok=known||persist([{title:'Satar · '+new Date().toLocaleString(language),auto:true,notes:targets.slice(),hz:ref},...presets])
 $('satStatus').textContent=T(ok?'Saved':'Storage unavailable')
 $('satHistory').open=true
 return ok
}
function paintLibrary(){
 $('satHistory').hidden=!presets.length
 const box=$('satLibrary')
 box.replaceChildren()
 presets.forEach((p,i)=>{
 const btn=document.createElement('button'),line=document.createElement('small')
 btn.textContent=p.title
 line.dir='ltr';line.textContent=p.notes.map(nameOf).join(' · ')+' / '+p.hz+' Hz'
 btn.append(line);btn.setAttribute('aria-pressed',matchesSat(p))
 btn.onclick=()=>{$('saves').selectedIndex=i;$('satStatus').textContent='';$('recall').click()}
 box.append(btn)
 })
}
