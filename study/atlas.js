const $=s=>document.querySelector(s),cv=$('canvas'),ctx=cv.getContext('2d'),W=1440,H=1211
let year=2019,summer=2020,hour=55,left=1,right=2,split=50,chapter=0,instant="",mode=0,day=6,photo=1,t=.02,timer,grid,images=[],lookup=new Int32Array(1600*1060),colors=['#748589','#53b8ef','#ffcd57','#d0a4ff','#df6045'],counts=[],chosen=0
function pixels(url){return new Promise(resolve=>{let i=new Image;i.onload=()=>{let a=document.createElement('canvas');a.width=W;a.height=H;let c=a.getContext('2d');c.drawImage(i,0,0);resolve(c.getImageData(0,0,W,H).data)};i.src=url})}
const id=p=>grid[p*4]+256*grid[p*4+1],height=p=>2.2*grid[p*4+2],date=s=>s.split('-').reverse().join(' / '),fmt=x=>x.toFixed(3)
let sensor='Suomi NPP',showError=false
const burnCols=['#384550','#ffffb2','#fecc5c','#fd8d3c','#e33a21','#8b1238','#90aab7'],errorCols=['#384550','#ffffcc','#a1dab4','#41b6c4','#225ea8','#90aab7']
const toRGB=c=>[1,3,5].map(j=>parseInt(c.slice(j,j+2),16))
const bpal=burnCols.map(toRGB),epal=errorCols.map(toRGB)
const background=new Image();background.src=D.bg
let plain=false
function inset(){
 ctx.save()
 ctx.fillStyle='#0a161de8';ctx.fillRect(1310,40,248,231)
 ctx.strokeStyle='#778992';ctx.strokeRect(1310,40,248,231)
 let pt=([lon,lat])=>[1324+(lon-111)*5.05,56+(-lat-9)*5.08]
 ctx.fillStyle='#869da0';ctx.beginPath()
 for(let poly of D.aus){for(let ring of poly){ctx.moveTo(...pt(ring[0]));for(let xy of ring)ctx.lineTo(...pt(xy));ctx.closePath()}}
 ctx.fill('evenodd');let [x,y]=pt([149.7569,-37.5603])
 ctx.beginPath();ctx.arc(x,y,8,0,7);ctx.fillStyle='#ffa53d';ctx.fill();ctx.strokeStyle='#1b120a';ctx.lineWidth=2;ctx.stroke()
 ctx.font='bold 20px Consolas';ctx.fillStyle='white';ctx.fillText('AUSTRALIA',1330,248)
 ctx.restore()
}
function paint(){
 if(plain){ctx.drawImage(background,0,0);inset();return}
 let a=+$('#tilt').value*Math.PI/180,scale=55560/W/50,sy=scale*Math.cos(a),sz=scale*Math.sin(a)*$('#ex').value/38.58,
 X=x=>Math.round(68.4+x*scale),Y=(y,p)=>Math.round(527+(y-605.5)*sy-height(p)*sz),
 rgb=images[0],frame=ctx.createImageData(1600,1060),buf=frame.data,base=new Int32Array(W),pal=colors.map(c=>[1,3,5].map(j=>parseInt(c.slice(j,j+2),16)))
 counts=[0,0,0,0,0]
 let classes=[0,...T.cells.map(([k,u,v])=>{let j=Math.min(Math.abs(u),Math.abs(v))<t?0:u>=0?v>=0?1:2:v>=0?3:4;counts[j]++;return j})]
 lookup.fill(-1)
 for(let y=0,p=0;y<H;y++)for(let x=0;x<W;x++,p++){
 let q=4*p;if(!images[0][q+3])continue
 rgb=mode===1?images[1+(x<W*split/100?left:right)]:mode===4?images[11]:images[0]
 let xx=X(x),yy=Y(y,p),b=Math.max(yy,base[x]+1),i=id(p),col=mode===2&&i?pal[classes[i]]:null,fac=1
 base[x]=yy
 if(!rgb[q+3]||mode===2&&!i){col=[37,53,64];fac=1}
 if(mode===6){let v=images[12][q],err=images[12][q+1];col=showError?epal[v===6?5:!v?0:err<=2?1:err<=4?2:err<=7?3:4]:bpal[v]}
 if(mode===2&&i&&focusClass>=0&&classes[i]!==focusClass)col=[58,75,83]
 for(let j=yy;j<=b;j++){let l=j*1600+xx;lookup[l]=p;for(let h=0;h<3;h++)buf[l*4+h]=(col?col[h]:rgb[q+h])*fac;buf[l*4+3]=255}
 }
 ctx.putImageData(frame,0,0)
 ctx.save();ctx.globalCompositeOperation='destination-over'
 let yc=527-527*Math.cos(a)
 ctx.drawImage(background,0,yc,1600,1060*Math.cos(a))
 ctx.restore()
 ctx.fillStyle='#061116ce';ctx.fillRect(40,933,249,80)
 ctx.shadowColor='#030606';ctx.shadowBlur=5
 ctx.font='600 24px Segoe UI';ctx.fillStyle='#bad6d3';ctx.fillText('↑  N',60,75);ctx.fillRect(60,990,259.18*scale,3);ctx.fillText('10 km   E–W',60,976)
 ctx.shadowBlur=0
 if(mode===0){
 let pts=(D.events[days[day]]||[]).filter(r=>!instant||r[3]===instant)
 if(chapter===3&&$('#prior')?.checked)for(let [x,y] of D.events[days[day-1]]||[]){
 let u=X(x),v=Y(y,Math.floor(y)*W+Math.floor(x))
 ctx.strokeStyle='#7ed6ff';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(u,v,4.7,0,7);ctx.stroke()
 }
 for(let r of [4])for(let [x,y,k] of pts){
 if(x<0||x>=W||y<0||y>=H)continue
 let p=Math.floor(y)*W+Math.floor(x);
 let u=X(x),v=Y(y,p)
 ctx.lineWidth=.85;ctx.strokeStyle='#46271c';ctx.fillStyle='#ffae49'
 ctx.beginPath();ctx.arc(u,v,r,0,7);ctx.fill();ctx.stroke()
 }
 }
 const project=([x,y])=>[X(x),Y(y,Math.floor(y)*W+Math.floor(x))]
 function label(x,y,msg,c='#fff'){
 ctx.font='600 25px Segoe UI';ctx.lineWidth=7;ctx.strokeStyle='#07181f';ctx.strokeText(msg,x,y);ctx.fillStyle=c;ctx.fillText(msg,x,y)
 }
 function marker(pos,name,c,dy=50){
 let [x,y]=project(pos);ctx.strokeStyle=c;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.moveTo(x,y);ctx.lineTo(x+65,y+dy);ctx.lineTo(x+100,y+dy);ctx.stroke();label(x+110,y+dy+8,name,c)
 }
 if(!a){
 ctx.beginPath();for(let point of D.zone[0][0])ctx.lineTo(...project(point));ctx.closePath();ctx.setLineDash([11,6]);ctx.strokeStyle='#faf9d8';ctx.lineWidth=2;ctx.stroke();ctx.setLineDash([])
 label(1180,868,'TASMAN SEA','#b9d1da')
 }
 if(chapter===0||chapter===2)marker(HIST.point,chapter===0?year+' · '+Math.round(HIST.era[year][0])+' mm':'ERA5 grid point','#fad29e',-84)
 if(chapter===2){
 let [x,y]=project(HIST.point),w=D.hours[hour],theta=w[4]*Math.PI/180
 ctx.save();ctx.translate(x,y);ctx.rotate(theta);ctx.lineWidth=9;ctx.strokeStyle='#ffae56';ctx.beginPath();let h=w[3]*4;ctx.moveTo(0,-h);ctx.lineTo(0,h);ctx.lineTo(-18,h-23);ctx.moveTo(0,h);ctx.lineTo(18,h-23);ctx.stroke();ctx.restore()
 }
 if(chapter===4){
 let u=X(split*14.4);ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(u,45);ctx.lineTo(u,999);ctx.stroke()
 if(split>10)label(115,120,D.dates[left]);if(split<90)label(1280,950,D.dates[right])
 }
 if(chapter===6){
 let v=HIST.mod[summer][4],nodes=HIST.geo.map(project)
 for(let j=0;j<625;j++){
 let n=j+Math.floor(j/25),z=v[j];ctx.fillStyle=z===null?'#52616a':ndcolor(z);ctx.beginPath()
 for(let p of [n,n+1,n+27,n+26])ctx.lineTo(...nodes[p])
 ctx.closePath();ctx.fill();ctx.strokeStyle='#13283850';ctx.lineWidth=.45;ctx.stroke()
 }
 let [x,y]=nodes[0];label(x-75,y-28,'MODIS  /  '+summer)
 }
 if(chapter===7&&chosen&&focusClass<0){
 let p=lookup.findIndex(k=>k>=0&&id(k)===chosen)
 if(p>=0){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p%1600+8,Math.floor(p/1600)+8,20,0,7);ctx.stroke()}
 }
 if(chapter===6){
 let corners=[0,25,675,650,0];ctx.beginPath();for(let j of corners)ctx.lineTo(...project(HIST.geo[j]));ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke()
 }
 marker([935.4,690.11],'Mallacoota','#fff',72);inset()
}
const days=Array.from({length:64},(_,i)=>new Date(Date.UTC(2019,11,29+i)).toISOString().slice(0,10))
const ndcolor=x=>x<.4?'#ffffcc':x<.6?'#c2e699':x<.75?'#78c679':x<.85?'#31a354':'#006837'
const sources=[
 ['Bureau of Meteorology · December 2019','https://www.bom.gov.au/climate/current/month/vic/archive/201912.summary.shtml'],
 ['ERA5 · Open-Meteo historical API','https://open-meteo.com/en/docs/historical-weather-api'],
 ['Country Fire Authority · Black Summer','https://www.cfa.vic.gov.au/about-us/who-we-are/history-and-major-fires/2019-2020-bushfires'],
 ['Meteorological drivers of the eastern Victorian Black Summer fires · §4.4','https://connectsci.au/es/article/72/2/139/73985/Meteorological-drivers-of-the-eastern-Victorian'],
 ['NASA FIRMS · VIIRS C2 S-NPP',D.refs[2]],['Copernicus Sentinel-2 processing',D.refs[0]],['Victoria · Major fire severity v1',D.refs[1]],
 ['NASA Terra MOD13Q1 v061','https://doi.org/10.5067/MODIS/MOD13Q1.061'],['ORNL DAAC subset service','https://modis.ornl.gov/data/modis_webservice.html'],
 ['Town locator · Mapcarta','https://mapcarta.com/Mallacoota'],['Vicmap Elevation','https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation']]
const chapters=[
 ['Dry year','1981–2025  /  The setting','The driest year in 45','In 2019 the ERA5 grid point north of Mallacoota received 36% less precipitation than its 1991–2020 mean. Across East Gippsland, December’s accumulated Forest Fire Danger Index set a record. Dry vegetation helped the fire spread after ignition.',
 'Annual precipitation sums from 16,436 complete local days at the returned ERA5 grid point (37.50° S, 149.75° E). The request was centred at 37.55° S, 149.65° E. The line marks the 30-year mean of 753.1 mm. This regional reanalysis cannot measure moisture in individual trees. The lowest total refers only to these 45 years.',[0,1]],
 ['Ignition','29 December 2019  /  AEDT','Lightning at Banana Track','Lightning ignited a fire north-west of Mallacoota. The fire ran towards the coast. Suomi NPP first detects heat here at 15:13. Terra recorded two anomalies within the study area at 11:26. Their position gives us a first glimpse of the fire, but cannot pinpoint the lightning strike.',
 'The ignition account comes from the CFA and the published event reconstruction. Orange dots are centres of Suomi NPP VIIRS thermal detections inside the study area, filtered to the first local Suomi NPP timestamp. No ignition coordinate is inferred. Other fires were already burning in East Gippsland.',[2,3,4]],
 ['Wind','30–31 December  /  AEDT','The wind turns','The CFA issued an emergency warning at 16:40 on 30 December. A dry cold front crossed eastern Victoria overnight. The surge of south-westerly wind behind it drove the fire into Mallacoota on the 31st. Compare 04:00 and 07:00 below.',
 'The arrow points downwind on a north-up map. Its length scales with hourly ERA5 wind speed at 10 m. Bearings below give the direction the wind came from, clockwise from north. Temperature and relative humidity are at 2 m. Use the top view for wind direction. The grid cannot resolve local gusts or the exact fire front. The explanation of spread comes from the meteorological reconstruction.',[1,2,3]],
 ['Spread','29 Dec 2019 – 1 Mar 2020  /  AEDT','Where heat was detected','The road was cut. People gathered on the waterfront before evacuation by sea and air. Select 31 Dec and switch from Suomi NPP to NOAA-20. The same day looks very different through another sensor.',
 'FIRMS, local GeoPackage. In-area type 0 records, nominal or high confidence. VIIRS C2 (375 m) on Suomi NPP and NOAA-20, MODIS C6.1 (1 km) on Terra and Aqua. Converted from UTC to AEDT (+11 h). Different pixel sizes and overpasses affect counts. Never sum across platforms to count fires. Several fires may appear. Daily totals include repeated detections. Equal circles represent detections of nominal or high confidence. Their diameter has no ground meaning. When enabled, blue rings show all detections on the previous local day. Northing is the median projected north coordinate of the selected points minus that of the town marker. It is not a distance travelled. Satellite timing, smoke and cloud leave gaps. The archive ends at 10:59 AEDT on 1 March. No spread rate or burned area can be derived from these counts alone.',[2,4,11]],
 ['Impact','Sentinel-2  /  10 acquisitions','A scar across the coast','Slide the dividing line to compare the coast before and after the fire. Start with November 2019 and January 2020. Then switch the right side to 2025 and follow the same ridges.',
 'Sentinel-2 L2A images in a common UTM frame. Natural colour is a display rendering. Greenness (NDVI) and moisture sensitivity (NDMI) use the formulas in chapter 9. The same colour scale applies to both sides of each index. Each date has its own cloud and quality mask. The slider changes the split, not the dates. November is the immediate pre-fire comparison. February 2019 is the summer baseline for index changes. Clouds remain visible in the photographs. Dark gaps indicate missing coverage, especially in January 2026. Compare like seasons before interpreting colour.',[5]],
 ['Severity','Victoria  /  2019–20','A patchwork of damage','Follow the red and orange patches through the western hills and compare them with the inlet. The state map separates different levels of vegetation damage within the fire footprint.',
 'Victoria’s major-fire severity map, version 1, clipped to the study area. Six discrete classes are displayed without interpolation of class values. Dark gaps are outside the classified layer. The map describes effects on vegetation. It does not show flame height, direction or time of arrival.',[6]],
 ['Regrowth','Terra MODIS  /  2001–2026','How green was green?','One summer is a fragile baseline. The coloured sample west of town lets us compare 2020 with 19 earlier summers. Move forward to see when the greenness signal returned to its earlier range.',
 'MOD13Q1 v061, 25 × 25 native pixels near 37.55° S, 149.65° E. For each pixel take the median of good observations (reliability 0, scale 0.0001) from three 16-day composites beginning on days 17, 33 and 49. Report the spatial median with at least 313 valid pixels. Grey means missing. Restricting all summers to the same 567 good pixels gives a pre-fire median of 0.840, then 0.386 in 2020 and 0.857 in 2022. The footprint follows the native sinusoidal grid transformed to UTM. This local sample cannot represent the whole district or be spliced into Sentinel-2.',[7,8]],
 ['Moisture','Sentinel-2  /  2019–2025','Green, but still drier?','Some cells gained greenness while their moisture-sensitive index fell. Try moving the threshold from zero to 0.020. How many gold cells remain? A green canopy alone cannot tell us whether the original habitat has returned.',
 'Each 1 km cell needs at least 50 ha of valid land shared across seven summers. The pixel mean uses the whole common support. The map counts eligible cells, giving each equal weight. Both absolute changes in cell means must meet the chosen threshold. NDVI uses (B08 − B04)/(B08 + B04), NDMI uses (B8A − B11)/(B8A + B11). L2A reflectance, SCL mask and a common 20 m grid. The two January 2023 observations are combined in the annual series and shown separately in the image viewer. Differences are 2025 minus 2019. The sample includes unburned land. The threshold is exploratory. NDMI is sensitive to moisture and canopy structure and cannot diagnose drought alone.',[5]]]
sources.push(['Schroeder et al. · VIIRS active fire algorithm','https://www.sciencedirect.com/science/article/abs/pii/S0034425713004483'],['Giglio et al. · MODIS burned area algorithm','https://www.sciencedirect.com/science/article/pii/S0034425718303705'],['MCD64A1 · band definitions and QA','https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MCD64A1'],['NASA · Terra and Aqua MCD64A1 v061','https://doi.org/10.5067/MODIS/MCD64A1.061'])
chapters.push(['Burn date','Dec 2019 – Feb 2020  /  Terra + Aqua','When did the ground burn?','The active-fire record samples moments. MODIS also looks for lasting changes on the ground. Switch to uncertainty to see why an exact daily perimeter would overstate what we know.','MCD64A1 v061, nominal 500 m sinusoidal grid. Three monthly products. Require land and sufficient data in all three months (QA bits 0 and 1). Use the earliest positive Burn Date, interpreted as day of year, and its reported uncertainty. These product dates are not AEDT overpass times. Statistics use native centres inside the display outline. Nearest-neighbour reprojection for display. The algorithm also uses active-fire inputs, so agreement is not independent validation. Estimates can predate the local ignition. No burn date means no burn mapped by this product.',[8,12,13,14]])
const route=[0,1,2,3,8,4,5,6,7]
const link=i=>'<a target="_blank" rel="noopener" href="'+sources[i][1]+'">'+sources[i][0]+' ↗</a>'
const panel=$('#panel'),num=n=>n.toLocaleString('en-AU'),nice=s=>new Date(s+'T00:00Z').toLocaleDateString('en-AU',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
function range(name,a,b,v){return '<input aria-label="'+name+'" type="range" min="'+a+'" max="'+b+'" value="'+v+'">'}
function keys(labels,c){return labels.map((x,j)=>'<div class="line"><i class="key" style="background:'+c[j]+'"></i>'+x+'</div>').join('')}
function bars(data,idx,max,mean=0){
 let w=360/data.length
 return '<div class="row note"><span>'+(chapter===0?'Annual total · mm':chapter===6?'Median NDVI':'Daily detections')+'</span><span>0 – '+num(max)+'</span></div><svg viewBox="0 0 360 94" id="plot" aria-label="Select a bar">'+data.map((v,i)=>'<rect x="'+(i*w)+'" y="'+(90-85*v/max)+'" width="'+(w-1.6)+'" height="'+Math.max(0,85*v/max)+'" fill="'+(i===idx?'#ffb36e':'#63999a')+'"/>').join('')+(mean?'<path stroke="#fff" stroke-dasharray="4 3" d="M0 '+(90-85*mean/max)+'h360"/>':'')+'</svg>'
}
function stop(){clearInterval(timer);timer=null;if($('#play'))$('#play').textContent='▶ Play'}
function line(a,b){return '<div class="row line"><span>'+a+'</span><b>'+b+'</b></div>'}
function controls(){
 let p=$('#readout')
 if(chapter===0){
 let [mm,c]=HIST.era[year]
 p.innerHTML='<strong>'+year+'　'+num(mm)+' mm</strong>'+bars(Object.values(HIST.era).map(x=>x[0]),year-1981,1300,753.1)+line('1991–2020 mean','753 mm')+line('Mean daily maximum',c.toFixed(1)+' °C')
 }
 if(chapter===2){
 let [s,temp,rh,speed,bearing]=D.hours[hour]
 p.innerHTML='<strong>'+s.slice(8,10)+' Dec　'+s.slice(11)+'</strong>'+line('Wind from '+bearing+'°',speed+' km/h')+line('Air temperature',temp+' °C')+line('Relative humidity',rh+'%')+'<p class="note">Arrow points downwind. One ERA5 grid point.</p>'
 }
 if(chapter===3){
 $('#cartokey span').innerHTML='<i class="key" style="border-radius:50%;background:#ffae49"></i>One '+(sensor==='Aqua'||sensor==='Terra'?'MODIS':'VIIRS')+' detection'
 let s=days[day],list=D.events[s]||[],n=list.filter(r=>!instant||r[3]===instant).length
 document.querySelectorAll('.satrow button').forEach(b=>{b.setAttribute('aria-pressed',sensor===b.dataset.s);b.querySelector('b').textContent=num(D.platforms[b.dataset.s][s]?.length||0)})
 p.innerHTML='<strong>'+nice(s)+'</strong>'+line(sensor+' detections',num(n))+bars(days.map(k=>D.events[k]?.length||0),day,2000)+(n?'':'<p class="note">'+(day===2?'The fire reached town today. ':'')+'No satellite points in this sample. Fire may still be present.</p>')
 if(n){
 let pos=list.filter(r=>!instant||r[3]===instant).map(a=>a[1]).sort((a,b)=>a-b),mid=(pos[Math.floor(n/2)]+pos[Math.floor((n-1)/2)])/2,d=(690.11-mid)*46.72/1211
 p.innerHTML+=line('Median northing relative to town',Math.abs(d).toFixed(1)+' km '+(d>=0?'N':'S'))
 }
 let guide=['The first local cluster appears west of the inlet.','More thermal points appear in the west. The emergency warning comes at 16:40.','','Choose 01:56 to see the overnight detections across a much wider area.','Look at the clusters north of the inlet.','Compare the inland ridges with the previous day.','The northern ridges stand out. Compare 5 January to see how quickly the pattern shifts.','Heat detections cluster north of the town.']
 if(sensor==="Suomi NPP"&&day<8&&day!==2)p.innerHTML+='<p class="note">'+guide[day]+'</p>'
 if(day===2)p.innerHTML+='<p class="note">Two platforms see heat. The gap belongs to the observing schedule and detection process.</p>'
 let select=$('#times')
 if(select.dataset.s!==s){select.dataset.s=s;select.innerHTML='<option value="">All times</option>'+[...new Set(list.map(r=>r[3]))].map(i=>'<option>'+i+'</option>').join('');select.disabled=!list.length}
 }
 if(chapter===6){
 let [v,n]=HIST.mod[summer];p.innerHTML='<strong>'+summer+'　'+(v===null?'No estimate':fmt(v))+'</strong>'+bars(Object.values(HIST.mod).map(x=>x[0]),summer-2001,1,HIST.stats[1])+line('2001–19 median NDVI',fmt(HIST.stats[1]))+line('Good pixels',n+' / 625')
 }
 if(chapter===7){
 p.innerHTML=line('Minimum absolute change',fmt(t))+[1,2,3,4,0].map(i=>'<button class="filter row" data-class="'+i+'" aria-pressed="'+(focusClass===i)+'"><span><i class="key" style="background:'+colors[i]+'"></i>'+['Below threshold','Both up','NDVI ↑　NDMI ↓','NDVI ↓　NDMI ↑','Both down'][i]+'</span><b>'+counts[i]+'</b></button>').join('')
 }
 document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{let k=+b.dataset.class;focusClass=focusClass===k?-1:k;refresh()})
 if($('#plot'))$('#plot').onclick=e=>{let input=$('#panel input');input.value=Math.floor(+input.min+e.offsetX/e.currentTarget.clientWidth*(input.max-input.min+1));input.oninput()}
}
function refresh(){paint();controls();$('#flat').textContent=+$('#tilt').value?'Top view':'3D view'}
function selectCell(i){
 chosen=i
 let [k,u,v,h]=T.cells[i-1],s=D.series[k]
 $('#detail').innerHTML=line('Cell '+k,h.toFixed(1)+' ha')+line('ΔNDVI / ΔNDMI',fmt(u)+' / '+fmt(v))+'<svg viewBox="0 0 340 112"><path stroke="#6e868c" stroke-dasharray="3 4" d="M0 77 H340"/>'+[1,2].map(j=>'<polyline fill="none" stroke="'+(j===1?'#8ee1b3':'#78b4ef')+'" stroke-width="2.5" points="'+s.map(([y,...r],i)=>(12+i*52)+','+(77-r[j-1]*70)).join(' ')+'"/>').join('')+s.map(([y],i)=>'<text fill="white" font-size="10" x="'+(i*52)+'" y="110">'+y+'</text>').join('')+'</svg><span style="color:#8ee1b3">NDVI</span>　<span style="color:#78b4ef">NDMI</span>　−0.3 to 1.0'
 paint()
}
let focusClass=-1
function view(c){
 focusClass=-1
 plain=false;$('#compareBg').setAttribute('aria-pressed',false);$('#compareBg').textContent='Satellite'
 stop();resetZoom();chapter=c;mode=[5,0,5,0,1,4,3,2,6][c];sensor='Suomi NPP';D.events=D.platforms[sensor];showError=false;let step=route.indexOf(c);instant='';if(c===1)day=0;if(c===3)day=1
 $('#tilt').value=[0,0,0,0,0,0,0,0,0][c]
 let fixed=[2,4,5,6,7,8].includes(c);cv.style.touchAction=c===4?'pan-y':'auto'
 for(let el of [$('#tilt').parentElement,$('#ex').parentElement,$('#flat')])el.hidden=fixed
 $('#cartokey').innerHTML=(c===8?'MODIS · 500 m':mapkey(c))+'<span>┄ Study limit · Sentinel-2 backdrop, 21 Nov 2019</span>';$('#tip').hidden=true;$('#method').open=false
 let [name,tag,title,lead,method,refs]=chapters[c]
 $('#tag').textContent=tag;$('#title').textContent=title;$('#lead').textContent=lead
 $('#notes').innerHTML='<p>'+method+'</p><p>The surrounding image is a muted Sentinel-2 true-colour scene from 21 November 2019 (T55HGU). It provides context only. The dashed boundary in top view encloses the analysis. All maps use WGS 84 / UTM zone 55S. North is up. The horizontal scale applies east to west. See the source panel for terrain processing.</p>'+refs.map(link).join('<br>')
 $('#bar').style.width=(step+1)*100/9+'%';$('#next').textContent=step<8?'Next · '+chapters[route[step+1]][0]+' →':'Return to start ↺';$('#back').disabled=!c
 document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-current',j===step))
 let content='',read='<div id="readout"></div>'
 if(c===0)content=read+range('Year',1981,2025,year)+'<div class="row"><small>1981</small><small>Annual precipitation</small><small>2025</small></div>'
 if(c===1)content='<strong>15:13</strong>'+line('First Suomi NPP detections','20 points')+'<p class="note">The orange points are satellite observations. The town sits on the southern shore of Mallacoota Inlet.</p>'
 if(c===2)content=read+range('Local hour',24,71,hour)+'<div class="row"><button id="early">31 Dec · 04:00</button><button id="late">31 Dec · 07:00</button></div>'
 if(c===3)content='<div class="satrow">'+Object.keys(D.platforms).map(s=>'<button data-s="'+s+'">'+s+'<b></b></button>').join('')+'</div>'+read+'<div class="row note"><span>29 Dec</span><span>Daily count</span><span>1 Mar</span></div>'+range('Local day',0,days.length-1,day)+'<div class="row"><button id="play">▶ Play</button><select aria-label="Overpass time" id="times"></select><button id="gap">31 Dec</button></div><p class="note"><label><input id="prior" style="width:auto" type="checkbox"> Show previous day as blue rings</label><br>Daily totals include all passes. No interpolation.</p>'
 if(c===4){
 let dates=(k,label)=>'<label>'+label+' <select aria-label="'+label+' date">'+D.dates.map((s,i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+nice(s)+'</option>').join('')+'</select></label>'
 content='<select id="layer" aria-label="Layer" style="width:100%;margin-bottom:10px"><option>Natural colour</option><option>NDVI · Greenness</option><option>NDMI · Moisture sensitivity</option></select><div class="row">'+dates(left,'Left')+dates(right,'Right')+'</div>'+range('Image divider',0,100,split)+'<div id="legend"></div>'+'<p class="note">Drag the slider or divider at 1×. Drag to pan when zoomed. January 2026 has partial coverage.</p>'
 }
 if(c===5)content=keys(['Unclassified','Unburned','Low','Moderate','High','Canopy burnt'],['#858993','#e3edf7','#fed976','#fd993e','#d74524','#831535'])
 if(c===6)content=read+range('Summer',2001,2026,summer)+'<div class="row"><small>2001</small><small>Summer NDVI</small><small>2026</small></div><div style="background:linear-gradient(to right,#ffffcc 20%,#c2e699 20% 40%,#78c679 40% 60%,#31a354 60% 80%,#006837 80%);height:8px;margin-top:16px"></div><div class="row note"><span>Low</span>0.4<span>0.6</span>0.75<span>0.85</span>High</div><p class="note">By 2022 this sample exceeded its pre-fire median. A return of greenness leaves an open question about moisture.</p>'
 if(c===7)content='<div class="note">Across 3,142,251 shared pixels, mean NDVI was 0.0048 below 2019 and NDMI was 0.0216 lower. The map shows where those averages conceal opposite changes.</div>'+read+range('Minimum change in thousandths',0,50,Math.round(t*1000))+'<p class="note">Tap a class to isolate it, then tap again to reset. Select a coloured cell to inspect it. The 1,308 cells each have ≥50 ha observed. Dark areas fall outside the sample.</p><div id="detail"></div>'
 if(c===8)content='<select id="when"><option>Estimated burn date</option><option>Uncertainty in days</option></select><div id="burnkey"></div><p>Of 6,780 pixel centres, 6,486 have valid land observations in all three months. MODIS assigned a burn date to 5,721. Median reported uncertainty is four days.</p>'
 panel.innerHTML=content
 if(c===8){
 let legend=()=>{$('#burnkey').innerHTML=showError?keys(['Excluded','0–2 days','3–4 days','5–7 days','8+ days','No burn date'],errorCols):keys(['Excluded · 294','December · 2,804','1–5 January · 1,356','6–15 January · 1,376','16–31 January · 37','February · 148','No burn date · 765'],burnCols)}
 legend();$('#when').onchange=e=>{showError=!!e.target.selectedIndex;legend();paint()}
 }
 if(c===3)document.querySelectorAll('.satrow button').forEach(b=>b.onclick=()=>{stop();sensor=b.dataset.s;instant='';D.events=D.platforms[sensor];$('#times').dataset.s='';refresh()})
 let input=$('#panel input')
 if(input)input.oninput=()=>{stop();let v=+input.value;if(c===0)year=v;if(c===2)hour=v;if(c===3){day=v;instant='';$('#times').value=''}if(c===4)split=v;if(c===6)summer=v;if(c===7)t=v/1000;refresh()}
 if(c===2){$('#early').onclick=()=>{input.value=52;input.oninput()};$('#late').onclick=()=>{input.value=55;input.oninput()}}
 if(c===3){
 $('#prior').onchange=refresh;$('#gap').insertAdjacentHTML('afterend','<button id="jan">1 Jan</button>');$('#jan').onclick=()=>{input.value=3;input.oninput()}
 $('#gap').onclick=()=>{input.value=2;input.oninput()}
 $('#times').onchange=e=>{stop();instant=e.target.value;refresh()}
 $('#play').onclick=()=>{if(timer)return stop();if(day===days.length-1)day=-1;instant='';$('#play').textContent='Ⅱ Pause';timer=setInterval(()=>{input.value=++day;refresh();if(day===days.length-1)stop()},950)}
 }
 if(c===4){let [l,a,b]=panel.querySelectorAll('select');l.selectedIndex=layer
 l.onchange=()=>{layer=l.selectedIndex;loadLayer()};a.onchange=()=>{left=+a.value;loadLayer()};b.onchange=()=>{right=+b.value;loadLayer()};loadLayer()}
 if(c===7)selectCell(chosen||T.cells.findIndex(r=>r[0]==='015-006')+1)
 refresh()
}
function probe(e){
 if(plain)return
 let r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*1600/r.width,y=(e.clientY-r.top)*1060/r.height,p=lookup[Math.floor(y)*1600+Math.floor(x)],tip=$('#tip')
 if(e.type==='click'&&chapter!==4){cx=x/16;cy=y/10.6}
 if(zoom===1&&chapter===4&&(e.buttons||e.type==='click')){let a=+$('#tilt').value*Math.PI/180,scale=Math.min(1,930/(H*Math.cos(a)+220*Math.sin(a)));let i=$('#panel input');i.value=(x-68.4)/.7716666667/14.4;i.oninput();return}
 if(!(p>=0)){tip.hidden=true;return}
 let cell=T.cells[id(p)-1]
 tip.hidden=false;tip.textContent='Elevation ≈ '+Math.round(height(p))+' m'+(chapter===7&&cell?'　 /　 '+cell[0]:'')
 if(chapter===8){let m=images[12],n=m[p*4];tip.textContent=!n?'Outside valid land':n===6?'No burn date':nice(new Date(Date.UTC(2020,0,m[p*4+2]-40)).toISOString().slice(0,10))+' · uncertainty '+m[p*4+1]+' days'}
 if(chapter===7&&cell&&e.type==='click'){focusClass=-1;selectCell(id(p));controls()}
}
function download(name,rows){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function mapkey(c){
 let sw=(color,name)=>'<span><i class="key" style="background:'+color+'"></i>'+name+'</span>'
 let point='<span><i class="key" style="border-radius:50%;background:#ffae49"></i>One VIIRS detection</span>'
 let elevation='<span>Elevation (m) · shaded</span><span>0　<i style="display:inline-block;width:94px;height:9px;background:linear-gradient(to right,#164151,#29575e,#3b7573,#73948c,#dfdcb7)"></i>　534</span>'
 return [elevation,point+' · 29 Dec 2019','<span style="color:#ffae49">➜　Downwind · arrow length scales with speed</span>',point+'<span><span style="color:#7ed6ff">○</span> Previous day when enabled</span>',sw('#253540','No observation or masked')+'<span>Sentinel-2 L2A</span>',sw('#253540','Outside severity layer')+'<span>Victoria · 2019–20</span>',sw('#52616a','No good observation')+'<span>White outline · MODIS subset</span>',sw('#253540','Excluded from sample')+'<span>1 km cells · 2025 minus 2019</span>'][c]
}
let zoom=1,cx=50,cy=50,layer=0,version=0
const originals=[],cache=new Map()
function applyZoom(){
 cv.style.transformOrigin=cx+'% '+cy+'%';cv.style.transform='scale('+zoom+')';cv.style.touchAction=zoom>1?'none':'auto'
 $('#zoom').textContent=zoom+'× '+(zoom===3?'↺':'＋')
}
function resetZoom(){zoom=1;cx=50;cy=50;applyZoom()}
$('#zoom').onclick=()=>{zoom=zoom===3?1:zoom+1;applyZoom()}
let drag
cv.addEventListener('pointerdown',e=>{if(chapter===4)cv.setPointerCapture(e.pointerId);if(zoom>1){drag=[e.clientX,e.clientY,cx,cy];cv.setPointerCapture(e.pointerId)}})
cv.addEventListener('pointermove',e=>{if(!drag)return
 cx=Math.max(0,Math.min(100,drag[2]-(e.clientX-drag[0])*100/((zoom-1)*cv.clientWidth)))
 cy=Math.max(0,Math.min(100,drag[3]-(e.clientY-drag[1])*100/((zoom-1)*cv.clientHeight)))
 applyZoom()
})
cv.onlostpointercapture=()=>drag=null
async function loadLayer(){
 let stamp=++version,sel=layer,dates=[left,right]
 $('#legend').textContent='Loading…'
 let ready=await Promise.all(dates.map(async j=>{
 if(!sel)return originals[j+1]
 let key=sel+'-'+j
 if(!cache.has(key)){if(cache.size>4)cache.delete(cache.keys().next().value);cache.set(key,pixels(D.indices[sel-1][j]))}
 return cache.get(key)
 }))
 if(stamp!==version||chapter!==4)return
 dates.forEach((j,k)=>images[j+1]=ready[k])
 $('#legend').innerHTML=!sel?'':'<div style="height:9px;background:linear-gradient(to right,'+(sel===1?'#ffffe5,#f7fcb9,#d9f0a3,#addd8e,#78c679,#31a354,#006837':'#f7fbff,#deebf7,#c6dbef,#9ecae1,#6baed6,#3182bd,#08306b')+')"></div><div class="row note">'+(sel===1?'−0.10<span>0.475</span>1.05':'−0.65<span>0</span>0.65')+'</div>'
 if(sel)$('#legend').innerHTML+=line('Valid study area · left / right',dates.map(j=>D.valid[sel-1][j].toFixed(2)+'%').join(' / '))
 refresh()
}
$('#bibliography').innerHTML='<p>Graphic design follows <a href="https://catalogue.bnf.fr/ark:/12148/cb43630956n" target="_blank" rel="noopener">Jacques Bertin, Sémiologie graphique</a> and the <a href="https://colorbrewer2.org/learnmore/schemes.html" target="_blank" rel="noopener">ColorBrewer guide</a>. Lightness orders severity and NDVI classes. Hue distinguishes combinations of change. Only the terrain view exaggerates height. Analytical maps open vertically.</p><p>Terrain from Vicmap Elevation, supplied as a 20 m project raster. The display averages the grid to about 39 m, quantises elevation in 2.2 m steps and uses orthographic projection. Vertical exaggeration is adjustable. Height is exaggerated only in tilted views. Choose 1× to restore the vertical scale. The shaded terrain is a visual aid. It is not a fire model. The town symbol is a locator. The Australia inset uses <a href="https://www.naturalearthdata.com/downloads/110m-cultural-vectors/" target="_blank" rel="noopener">Natural Earth 1:110m</a>. Switch to Satellite to see the unmasked context scene, then return to the analysis.</p>'+sources.map((s,i)=>link(i)).join('<br>')+'<p>Download the evidence used in the charts</p><div class="row"><button id="csv">Climate & NDVI</button><button id="wind">Hourly weather</button><button id="cells">Cell changes</button><button id="fires">Fire timeline</button><button id="burncsv">Burn dates</button></div>'
$('#csv').onclick=()=>download('history',[['year','precip_mm','mean_daily_max_C','median_NDVI','good_pixels','median_including_marginal','valid_including_marginal'],...Array.from({length:46},(_,i)=>[1981+i,...(HIST.era[1981+i]||['','']),...(HIST.mod[1981+i]?.slice(0,4)||['','','',''])])])
$('#wind').onclick=()=>download('weather',[['AEDT','temperature_C','RH_pct','wind_kmh','wind_from_deg'],...D.hours])
$('#cells').onclick=()=>download('cells',[['id','delta_NDVI','delta_NDMI','observed_ha','mapped_burned_pct'],...T.cells])
$('#burncsv').onclick=()=>download('burn_dates',[['category','native_centres'],...D.freq.map((n,j)=>[['excluded','2019-12','2020-01-01 to 05','2020-01-06 to 15','2020-01-16 to 31','2020-02','no_burn_date'][j],n])])
$('#fires').onclick=()=>download('fires',[['date_AEDT',...Object.keys(D.platforms)],...days.map(s=>[s,...Object.values(D.platforms).map(v=>v[s]?.length||0)])])
$('#compareBg').onclick=()=>{stop();plain=!plain;$('#tip').hidden=true;$('#compareBg').setAttribute('aria-pressed',plain);$('#compareBg').textContent=plain?'Return to map':'Satellite';paint()}
$('#sources').onclick=e=>{e.preventDefault();$('#data').open=true;$('#data').scrollIntoView()}
function go(c){history.replaceState(null,'','#'+(route.indexOf(c)+1));view(c);window.scrollTo(0,0)}
$('nav').innerHTML=route.map(j=>chapters[j]).map(([name],i)=>'<button disabled><b>0'+(i+1)+'</b>'+name+'</button>').join('')
$('#back').disabled=$('#next').disabled=true;$('#title').textContent='Loading terrain…'
Promise.all([T.grid,T.photos[0],...D.photos,D.severity,D.burn].map(pixels)).then(async ([g,...ims])=>{await background.decode();
 grid=g;images=ims;originals.push(...ims);cv.onpointermove=cv.onclick=probe;cv.onpointerleave=()=>$('#tip').hidden=true
 document.querySelectorAll('nav button').forEach((b,i)=>{b.disabled=false;b.onclick=()=>go(route[i])})
 $('#next').disabled=false;$('#next').onclick=()=>go(route[(route.indexOf(chapter)+1)%9]);$('#back').onclick=()=>go(route[route.indexOf(chapter)-1])
 $('#tilt').oninput=$('#ex').onchange=refresh;$('#flat').onclick=()=>{$('#tilt').value=+$('#tilt').value?0:50;refresh()}
 view(route[/^[1-9]$/.test(location.hash.slice(1))?Number(location.hash.slice(1))-1:0])
})

