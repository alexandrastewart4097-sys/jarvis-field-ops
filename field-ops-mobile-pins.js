const $=id=>document.getElementById(id),local=document.documentElement.dataset.mode==='local',tabs=[...document.querySelectorAll('nav button')];
const places={'Home Base':[26.37173366,-80.10434389],'Station 1':[26.37323317,-80.10054588],'Station 2':[26.37014762,-80.10606050]},names=Object.keys(places);
const map=L.map('map',{attributionControl:true}),tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'});
$('tiles').onclick=()=>{if(map.hasLayer(tiles))map.removeLayer(tiles);else tiles.addTo(map);$('tiles').textContent=map.hasLayer(tiles)?'Diagram':'Street map'}
function fit(){map.invalidateSize({pan:false});map.fitBounds(Object.values(places),{padding:[35,45],maxZoom:17})}
function show(i){
 tabs.forEach((t,j)=>t.classList.toggle('active',i===j));document.querySelectorAll('section').forEach((s,j)=>s.hidden=j!==i)
 if(i===0)fit()
 if(i===1)load()
 if(i===5&&local){const f=document.querySelector('iframe');if(!f.hasAttribute('src'))f.src='/'}
}
tabs.forEach((t,i)=>t.onclick=()=>show(i))
function add(parent,tag,msg,fn){const e=document.createElement(tag);e.textContent=msg;if(fn)e.onclick=fn;parent.append(e);return e}
function addStation(name){
 for(const key of ['origin','dest'])$(key).add(new Option(name,name))
 const go=()=>{$('dest').value=name;calc();show(0)}
 L.circleMarker(places[name],{color:'#ffe2ad',weight:2,fillColor:'#ffb445',fillOpacity:1,radius:8}).addTo(map).bindTooltip(name,{permanent:true,direction:'bottom'}).on('click',go)
 const a=add($('points'),'article','');add(a,'h2',name);add(a,'p',places[name].map(x=>x.toFixed(5)).join(', '));add(a,'button','Plan walk →',go)
}
names.forEach(addStation)
fit()
const leg=L.polyline([],{color:'#57efc0',weight:4,dashArray:'6 9'}).addTo(map).bringToBack()
$('dest').value='Station 1'
function estimate(end){
 const a=places[$('origin').value],b=places[end],r=Math.PI/180,x=a[0]*r,y=b[0]*r,d=(b[1]-a[1])*r
 const m=map.distance(a,b),deg=(Math.atan2(Math.sin(d)*Math.cos(y),Math.cos(x)*Math.sin(y)-Math.sin(x)*Math.cos(y)*Math.cos(d))/r+360)%360
 return {m,eta:(m*60/1609.344/$('pace').value).toFixed(1),dir:m?['N','NE','E','SE','S','SW','W','NW'][Math.round(deg/45)%8]+' · '+Math.round(deg)%360+'°':'Same station'}
}
function calc(){const e=estimate($('dest').value);$('metric').textContent=usDistance(e.m)+' · '+e.eta+' min';$('direction').textContent=e.dir;leg.setLatLngs([places[$('origin').value],places[$('dest').value]])}
document.querySelectorAll('select').forEach(s=>s.onchange=calc);calc()
let log=[]
try{log=JSON.parse(localStorage.getItem('jarvis-campus-v2')||'[]')}catch{}
const working=name=>log.find(r=>r.name===name)?.action==='in'
function change(name,on){
 if(working(name)===on)return on?'Already on shift':'Already off shift'
 log.unshift({name,action:on?'in':'out',ts:Date.now()/1000});save();return on?'Clocked in':'Clocked out'
}
function save(){try{localStorage.setItem('jarvis-campus-v2',JSON.stringify(log))}catch{$('note').textContent='Session only'}draw()}
function draw(){
 $('crew').replaceChildren();$('history').textContent=log.length?'':'No shifts recorded.'
 const seen=new Set()
 for(const r of log){
 const k=r.node||r.name
 if(!seen.has(k)){seen.add(k);card(r.name,r.action==='in')}
 add($('history'),'div',new Date(r.ts*1000).toLocaleString()+' · '+r.name+' · Clocked '+r.action)
 }
 if(!local)for(const name of ['Lily','Scout','Dispatch'])if(!seen.has(name))card(name,false)
}
function card(name,on){const a=add($('crew'),'article','');add(a,'h2',name);add(a,'p',on?'● On shift':'Off shift');if(!local)add(a,'button',on?'Clock out':'Clock in',()=>change(name,!on))}
async function load(){
 if(local)try{const res=await fetch('crew',{cache:'no-store'});if(!res.ok)throw Error();log=await res.json();$('note').textContent='Radio check-ins · DM Jarvis: clock in, shift, clock out or crew.'}catch{$('note').textContent='Disconnected · showing last received shifts'}
 draw()
}
$('reset').onclick=()=>{if(confirm('Clear demo shifts?')){log=[];save()}}
$('note').textContent='Sample callsigns · stored only in this browser.'
if(local){
 log=[];$('mode').textContent='LOCAL BASE · CAMPUS PLANNER';$('live').hidden=false;$('reset').hidden=true;tabs[2].textContent='Practice'
 setInterval(()=>{if(tabs[1].classList.contains('active'))load()},4000)
}else tabs[2].textContent='Practice messages'
function respond(q){
 q=q.toLowerCase().replace(/^jarvis[, ]+|[?!]+$/g,'').trim()
 if(['clock in','clock out','shift','crew'].includes(q)){
 if(local)return 'Live crew records require a radio message. DM Jarvis: '+q
 if(q==='crew')return 'On duty: '+(['Lily','Scout','Dispatch'].filter(working).join(', ')||'none')
 if(q==='shift')return working('Lily')?'On shift':'Off shift'
 return change('Lily',q==='clock in')
 }
 if(q==='stations')return names.join(' · ')
 if(q==='roll call')return 'Sample radio: Lily · SNR 6 dB'
 if(q==='signal')return 'Sample SNR: 6 dB'
 if(q==='gps age')return 'Demo uses saved points; no live GPS.'
 if(q==='where am i')return 'Demo start: '+$('origin').value
 if(q==='commands'||q==='help')return cmds.join(' | ')
 const end=q==='nearest'?names.slice().sort((a,b)=>estimate(a).m-estimate(b).m)[0]:names.find(n=>q.includes(n.toLowerCase()))
 if(end){const e=estimate(end);return end+': '+usDistance(e.m)+' · '+e.dir+' · '+e.eta+' min direct at '+$('pace').value+' mph'}
 return 'Try a command below. For real messages use the handheld.'
}
function send(q){add($('feed'),'div','Lily  /  '+q);add($('feed'),'div','Jarvis  /  '+respond(q));$('feed').scrollTop=$('feed').scrollHeight}
const cmds=['clock in','shift','crew','clock out','roll call','where am i','nearest','eta Station 1','bearing Station 2','signal','gps age','stations']
cmds.forEach(c=>add($('cmds'),'button',c,()=>send(c)))
document.querySelector('form').onsubmit=e=>{e.preventDefault();const input=document.querySelector('input');send(input.value);input.value=''}
add($('feed'),'div','Jarvis  /  Practice mode. Pick a quick command below.')
show(local?5:0)
if(!local){tiles.addTo(map);$('tiles').textContent='Diagram'}
requestAnimationFrame(()=>requestAnimationFrame(fit))
window.addEventListener('load',fit)
document.fonts?.ready.then(()=>{if(tabs[0].classList.contains('active'))fit()})
$('recenter').onclick=fit
tiles.on('tileerror',()=>{$('mapNote').textContent='Street tiles unavailable. Station pins and walking estimates still work. Use Diagram for the offline view.'})

window.addEventListener('resize',()=>{if(tabs[0].classList.contains('active'))fit()})


function usDistance(m){
 const feet=Math.round(m/0.3048), miles=m/1609.344
 const ft=feet.toLocaleString('en-US')+' ft',mi=miles.toFixed(2)+' mi'
 return feet<100?ft:miles<1?ft+' ('+mi+')':mi
}
let preview,dropping=false
function dropMode(on){
 dropping=on
 $('dropPin').setAttribute('aria-pressed',String(on))
 $('dropPin').textContent=on?'Cancel pin':'Drop a pin'
 map.getContainer().style.cursor=on?'crosshair':''
}
$('dropPin').onclick=()=>{
 dropMode(!dropping)
 $('pinNote').textContent=dropping?'Tap a spot on the map to preview your waypoint.':'Pin mode off.'
}
function placeMapPin(latlng){
 if(!dropping)return
 dropMode(false)
 showPreview(latlng.lat,latlng.lng,false)
}
map.on('click',e=>placeMapPin(e.latlng))
const mapSurface=map.getContainer()
let touchStart=null
mapSurface.addEventListener('touchstart',e=>{
 const t=e.touches[0]
 touchStart=dropping&&e.touches.length===1&&!e.target.closest('.leaflet-control,.leaflet-popup')
  ?{id:t.identifier,x:t.clientX,y:t.clientY}:null
},{passive:true})
mapSurface.addEventListener('touchmove',e=>{
 if(!touchStart)return
 const t=e.touches[0]
 if(e.touches.length!==1||Math.hypot(t.clientX-touchStart.x,t.clientY-touchStart.y)>10)touchStart=null
},{passive:true})
mapSurface.addEventListener('touchcancel',()=>{touchStart=null},{passive:true})
mapSurface.addEventListener('touchend',e=>{
 const start=touchStart;touchStart=null
 if(!dropping||!start||e.touches.length)return
 const t=Array.from(e.changedTouches).find(t=>t.identifier===start.id)
 if(!t||Math.hypot(t.clientX-start.x,t.clientY-start.y)>10)return
 if(e.cancelable)e.preventDefault()
 placeMapPin(map.mouseEventToLatLng(t))
},{passive:false,capture:true})

$('plot').onsubmit=e=>{
 e.preventDefault()
 const parts=$('pair').value.trim().split(/\s*,\s*|\s+/)
 const [lat,lon]=parts.map(Number)
 if(parts.length!==2||parts.some(x=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(x))||Math.abs(lat)>90||Math.abs(lon)>180){
 $('plotStatus').textContent='Enter decimal latitude and longitude within ±90 and ±180.';return
 }
 showPreview(lat,lon,true)
}
function showPreview(lat,lon,recenter){
 if(preview)preview.remove()
 if(recenter){show(0);map.setView([lat,lon],16)}
 $('pinNote').textContent='Preview only. Save it to use in the distance planner.'

 preview=L.circleMarker([lat,lon],{radius:10,color:'#68edcb'}).addTo(map)
 const content=document.createElement('div')
 add(content,'p',lat.toFixed(5)+', '+lon.toFixed(5))
 add(content,'button','Save demo waypoint',()=>{
  const name=(prompt('Name the waypoint','Demo Checkpoint')||'').trim().slice(0,40)
  if(!name||Object.hasOwn(places,name)||name==='__proto__')return
  places[name]=[lat,lon];names.push(name);addStation(name)
  preview.remove();preview=null;$('dest').value=name;calc();fit();$('pinNote').textContent=name+' saved as your destination for this session.'
 })
 add(content,'button','Clear preview',()=>{preview.remove();preview=null;fit();$('pinNote').textContent='Preview cleared.'})
 preview.bindPopup(content).openPopup()
}
const readings=[3,5,4,8,6,9,7,4,6,8,7,5]
$('signalDemo').innerHTML='<h2>Mean '+(readings.reduce((a,b)=>a+b)/readings.length).toFixed(1)+' dB</h2><svg viewBox="0 0 360 130" role="img" aria-label="Simulated SNR readings over time"><polyline fill="none" stroke="#65eac1" stroke-width="3" points="'+readings.map((v,i)=>(10+30*i)+','+(115-v*10)).join(' ')+'"/></svg><p>'+readings.length+' example packets · range '+Math.min(...readings)+'–'+Math.max(...readings)+' dB. No live radio connected.</p>'
function pay(){
 const h=$('demoHours'),w=$('demoWage')
 if(!h.checkValidity()||!w.checkValidity()||!h.value||!w.value){$('demoPay').textContent='Enter valid hours and wage.';$('demoBreakdown').textContent='';return}
 const regular=Math.min(40,+h.value),ot=Math.max(0,+h.value-40)
 const cash=x=>x.toLocaleString('en-US',{style:'currency',currency:'USD'})
 $('demoPay').textContent=cash((regular+1.5*ot)*w.value)+' gross'
 $('demoBreakdown').textContent=regular+' regular hours · '+ot+' overtime hours at '+cash(1.5*w.value)+'/hr'
}
$('demoHours').oninput=$('demoWage').oninput=pay;pay()

document.querySelectorAll('#coordinateExamples button').forEach(b=>b.onclick=()=>{
 $('pair').value=b.dataset.pair
 $('plotStatus').textContent=b.textContent+' loaded. Choose Preview on map.'
 $('pair').focus()
})
