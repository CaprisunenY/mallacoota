const $=s=>document.querySelector(s),cv=$('canvas'),ctx=cv.getContext('2d'),W=1440,H=1211
let year=2019,summer=2020,hour=55,left=1,right=2,split=50,chapter=0,instant="",mode=0,day=6,photo=1,t=.02,timer,grid,images=[],lookup=new Int32Array(1600*1060),colors=['#748589','#53b8ef','#ffcd57','#d0a4ff','#df6045'],counts=[],chosen=0
function pixels(url){return new Promise(resolve=>{let i=new Image;i.onload=()=>{let a=document.createElement('canvas');a.width=W;a.height=H;let c=a.getContext('2d');c.drawImage(i,0,0);resolve(c.getImageData(0,0,W,H).data)};i.src=url})}
const id=p=>grid[p*4]+256*grid[p*4+1],height=p=>2.2*grid[p*4+2],date=s=>s.split('-').reverse().join(' / '),fmt=x=>(Math.sign(x)*Math.round(Math.abs(x)*1000+1e-8)/1000).toFixed(3)
let grouped=true
const blocks=Array.from({length:1211},(_,y)=>Math.floor((y+.5)*46.72/1211)*56)
const block=(x,y)=>blocks[y]+Math.floor((x+.5)*55.56/1440)
const ndPalette=['#52616a','#ffffcc','#c2e699','#78c679','#31a354','#006837'].map(c=>[1,3,5].map(j=>parseInt(c.slice(j,j+2),16)))
let sensor='Suomi NPP',showError=false
const burnCols=['#384550','#ffffb2','#fecc5c','#fd8d3c','#e33a21','#8b1238','#90aab7'],errorCols=['#384550','#ffffcc','#a1dab4','#41b6c4','#225ea8','#90aab7']
const toRGB=c=>[1,3,5].map(j=>parseInt(c.slice(j,j+2),16))
const bpal=burnCols.map(toRGB),epal=errorCols.map(toRGB)
burnCols.push('#b3a5cc');bpal.push(toRGB('#b3a5cc'));const background=new Image();background.src=D.bg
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
 if(chapter>=12)return gridFire()
 if(chapter>=9)return fieldMap()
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
 if(chapter===6){let n=HIST.mod[summer][4][block(x,y)];col=ndPalette[n==null?0:n<4000?1:n<6000?2:n<7500?3:n<8500?4:5]}
 if(mode===6&&grouped){let g=HIST.burn[block(x,y)];col=bpal[g?g[0]:0]}
 else if(mode===6){let v=images[12][q],err=images[12][q+1];col=showError?epal[v===6?5:!v?0:err<=2?1:err<=4?2:err<=7?3:4]:bpal[v]}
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
 if(chapter===3&&!a){
 ctx.save();ctx.beginPath();ctx.arc(X(935.4),Y(690.11,0),100,0,Math.PI*2);ctx.strokeStyle='#09232c';ctx.lineWidth=5;ctx.stroke();ctx.setLineDash([12,8]);ctx.strokeStyle='#78f1ff';ctx.lineWidth=3;ctx.stroke();ctx.restore()
 }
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
 if(chapter===7&&chosen&&focusClass<0){
 let p=lookup.findIndex(k=>k>=0&&id(k)===chosen)
 if(p>=0){ctx.strokeStyle='white';ctx.lineWidth=3;ctx.beginPath();ctx.arc(p%1600+8,Math.floor(p/1600)+8,20,0,7);ctx.stroke()}
 }
 if(chapter===6)label(90,145,'NDVI  /  '+summer)
 if([1,2,3].includes(chapter)){
 let title=chapter===2?D.hours[hour][0].slice(8,10)+' Dec   '+D.hours[hour][0].slice(11)+' AEDT   /   ERA5':nice(days[day])+'   ·   '+(chapter===1?'15:13':instant||'All day')+'   /   '+sensor
 ctx.save();ctx.font='bold 30px Arial';ctx.fillStyle='#061820ee';ctx.fillRect(32,102,ctx.measureText(title).width+36,54);ctx.fillStyle='#fff';ctx.fillText(title,49,139);ctx.restore()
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
 ['NASA FIRMS · VIIRS C2 and MODIS C6.1',D.refs[2]],['Copernicus Sentinel-2 processing',D.refs[0]],['Victoria · Major fire severity v1',D.refs[1]],
 ['NASA Terra MOD13Q1 v061','https://doi.org/10.5067/MODIS/MOD13Q1.061'],['ORNL DAAC subset service','https://modis.ornl.gov/data/modis_webservice.html'],
 ['Town locator · Mapcarta','https://mapcarta.com/Mallacoota'],['Vicmap Elevation','https://www.land.vic.gov.au/maps-and-spatial/spatial-data/vicmap-catalogue/vicmap-elevation']]
const chapters=[
 ['Dry year','East Gippsland  /  1981–2025','Before the lightning','The dashed line encloses 1,455 km² around Mallacoota. At the marked ERA5 point, 2019 was the driest of 45 years, 36% below the 1991–2020 mean. That helps explain the fire conditions. What ignited the fire?',
 'December’s accumulated Forest Fire Danger Index set a record for East Gippsland. The calendar-year precipitation total includes days after ignition. Annual precipitation sums from 16,436 complete local days at the returned ERA5 grid point (37.50° S, 149.75° E). The request was centred at 37.55° S, 149.65° E. The line marks the 30-year mean of 753.1 mm. This regional reanalysis cannot measure moisture in individual trees. The lowest total refers only to these 45 years.',[0,1]],
 ['Ignition','29 December 2019  /  AEDT','Lightning at Banana Track','Investigators attribute the Banana Track ignition to lightning in the early afternoon of 29 December. The fire first ran towards the coast. The dots west of town show the first Suomi NPP detections in our study area. They cannot identify the strike or separate Banana Track from other fires.',
 'Terra’s two earlier anomalies are not attributed to the same fire. The ignition account comes from the CFA and the published event reconstruction. Orange dots are centres of Suomi NPP VIIRS thermal detections inside the study area, filtered to the first local Suomi NPP timestamp. No ignition coordinate is inferred. Other fires were already burning in East Gippsland.',[2,3,4]],
 ['Wind','30–31 December  /  AEDT','The wind turns','On 30 December, ERA5 gives 34.9 °C and 22% humidity at 13:00. The fire ran south-east. The CFA issued a warning at 16:40. Overnight, a cold front shifted the wind. The published reconstruction links the south-westerly surge to impacts in Mallacoota from about 08:00 on 31 December.',
 'The arrow points downwind on a north-up map. The fire sequence comes from the reconstruction in section 4.4.3. Its length scales with hourly ERA5 wind speed at 10 m. Bearings below give the direction the wind came from, clockwise from north. Temperature and relative humidity are at 2 m. Use the top view for wind direction. The grid cannot resolve local gusts or the exact fire front. The explanation of spread comes from the meteorological reconstruction.',[1,2,3]],
 ['Spread','29 Dec 2019 – 1 Mar 2020  /  AEDT','What did the satellites miss?','The fire reached Mallacoota around 08:00 on 31 December. None of the four sampled polar satellites covered that hour. Why did the later passes also yield zero centres within 5 km that day?',
 'FIRMS, local GeoPackage. In-area type 0 records, nominal or high confidence. VIIRS C2 (375 m) on Suomi NPP and NOAA-20, MODIS C6.1 (1 km) on Terra and Aqua. Converted from UTC to AEDT (+11 h). Different pixel sizes and overpasses affect counts. Never sum across platforms to count fires. Several fires may appear. Daily totals include repeated detections. Equal circles represent detections of nominal or high confidence. Their diameter has no ground meaning. When enabled, blue rings show all detections on the previous local day. Distances use UTM 55S from each detection centre to the town marker (149.7569° E, 37.5603° S). The 5 km and 10 km radii are illustrative, independent of the urban boundary. Only centres inside the study area count. The dashed cyan circle marks 5 km in plan view. A minimum distance is neither a front position nor a spread rate. The four shortcuts select individual observation times. Platform totals always cover the selected local day. The incident time comes from section 4.4.3 of the published reconstruction. Satellite timing, smoke and cloud leave gaps. The archive ends at 10:59 AEDT on 1 March. No spread rate or burned area can be derived from these counts alone.',[2,3,4,9,11]],
 ['Impact','Sentinel-2  /  10 acquisitions','A scar across the coast','Slide the dividing line to compare the coast before and after the fire. Start with November 2019 and January 2020. Then switch the right side to 2025 and follow the same ridges.',
 'Sentinel-2 L2A images in a common UTM frame. Natural colour is a display rendering. Greenness (NDVI) and moisture sensitivity (NDMI) use the formulas in Appendix C. The same colour scale applies to both sides of each index. Each date has its own cloud and quality mask. The slider changes the split, not the dates. November is the immediate pre-fire comparison. February 2019 is the summer baseline for index changes. Clouds remain visible in the photographs. Dark gaps indicate missing coverage, especially in January 2026. Compare like seasons before interpreting colour.',[5]],
 ['Severity','Victoria  /  2019–20','A patchwork of damage','Deep red marks canopy burn. The state map describes vegetation damage across several fires, including the Snowy Complex. Do the darkest patches follow elevation, slope or wind exposure?',
 'Victoria’s major-fire severity map, version 1, clipped to the study area. Six discrete classes are displayed without interpolation of class values. Dark gaps lack a severity estimate. Class 1 is unclassified non-woody land. Class 2 means more than 90% of canopy and understorey remained unburned. Class 3 includes a burned understorey. The other percentages describe canopy foliage. A scorched leaf is damaged by heat. Consumed foliage has burned away. The map describes effects on vegetation. It does not show flame height, direction or time of arrival.',[6]],
 ['Regrowth','Terra MODIS  /  2001–2026','How far did greenness fall?','Compare the 2020 drop with 19 earlier summers across the study area. Move to 2022 and 2025. The dashed chart line marks the pre-fire median.',
 'Terra MOD13Q1 v061, nominal 250 m. Across the study area, 27,100 native pixel centres are candidates. For each centre, take the median NDVI (greenness) of good observations (reliability 0, scale 0.0001) from three 16-day composites starting on days 17, 33 and 49. The 1 km UTM grid starts at 707420 E, 5866020 N. The chart takes the median across all good centres each summer. The map shows medians per 1 km square with at least five good centres. Counts can vary by year. The fixed-sample check retains '+HIST.support.toLocaleString('en-AU')+' centres with data in every summer. These observations include unburned land. MODIS and Sentinel-2 differ in resolution, timing and spatial support.',[7,8]],
 ['Moisture','Sentinel-2  /  2019–2025','Did both signals return?','Only 10 of 1,308 cells gained at least 0.020 in NDVI while losing at least 0.020 in NDMI. Set the threshold to zero and the count rises to 167.',
 'Each 1 km cell needs at least 50 ha of valid land shared across seven summers. The pixel mean uses the whole common support. The map counts eligible cells, giving each equal weight. Both absolute changes in cell means must meet the chosen threshold. NDVI uses (B08 − B04)/(B08 + B04), NDMI uses (B8A − B11)/(B8A + B11). L2A reflectance, SCL mask and a common 20 m grid. The two January 2023 observations are combined in the annual series and shown separately in the image viewer. Differences are 2025 minus 2019. The sample includes unburned land. The threshold is exploratory. NDMI is sensitive to moisture and canopy structure and cannot diagnose drought alone.',[5]]]
sources.push(['Schroeder et al. · VIIRS active fire algorithm','https://www.sciencedirect.com/science/article/abs/pii/S0034425713004483'],['Giglio et al. · MODIS burned area algorithm','https://www.sciencedirect.com/science/article/pii/S0034425718303705'],['MCD64A1 · band definitions and QA','https://developers.google.com/earth-engine/datasets/catalog/MODIS_061_MCD64A1'],['NASA · Terra and Aqua MCD64A1 v061','https://doi.org/10.5067/MODIS/MCD64A1.061'])
chapters.push(['Burn date','Dec 2019 – Feb 2020  /  Terra + Aqua','Beyond Banana Track','The scope now widens from Banana Track to all fires in the study area. December dominates in the south. Many northern cells fall in January. The median uncertainty is four days. The colours show periods of unequal length.','MCD64A1 v061, nominal 500 m sinusoidal grid. Three monthly products. Require land and sufficient data in all three months (QA bits 0 and 1). Use the earliest positive Burn Date, interpreted as day of year, and its reported uncertainty. These product dates are not AEDT overpass times. Statistics use native centres inside the display outline. The overview groups native centres by 1 km UTM squares, anchored at 707420 E, 5866020 N. A period or no-date class must have more than half of at least three eligible centres. Otherwise show mixed or insufficient support. Native layers use nearest-neighbour reprojection. Their slant follows the sinusoidal grid. No interpolation between dates. The algorithm also uses active-fire inputs, so agreement is not independent validation. Estimates can predate the local ignition. No burn date means no burn mapped by this product.',[8,12,13,14]])
const surveySource=sources.length
sources.push(['East Gippsland’s Range Restricted Flora · survey findings on SWIFFT','https://www.swifft.net.au/cb_pages/team_east_gippslands_range_restricted_flora.php'],['Shipwreck Creek campground · BOG Places','https://www.bushtrackerownersgroup.asn.au/places/78487/vic%2Bshipwreck-creek-campground'],['Bastion Point · Mapcarta','https://mapcarta.com/16757010'])
chapters.push(['Fieldwork','Botanical surveys  /  2021–22','What grew back?','A green pixel can hide two different stories. Botanists found new seedlings on the coast and surviving stems putting out fresh leaves at Shipwreck Creek.',
'These are landscape comparisons. We drew a straight segment from Shipwreck Creek campground (738103 E, 5830167 N) to Bastion Point (744135 E, 5837992 N), or used the campground alone. Select pixels within 1 or 2 km of that geometry. The segment cuts across water, narrowing the land sample. It does not trace the survey route. The sectors overlap. Turquoise shows the 20 m centres usable for both indices across all seven summers in Appendix C, including unburned land. Each pixel has equal weight. The 13 February 2022 image falls inside the local coastal survey and four months after the Banksia count. The surveys targeted species. Without matched plots and cover measurements, we cannot estimate map accuracy, infer species abundance from NDVI or attribute the 2025 dip to a cause.',[surveySource,surveySource+1,surveySource+2,5]])
let fieldMode=0
const masks=D.field.masks.concat(D.climate.layers,D.pairs.layer).map(src=>{let i=new Image();i.src=src;return i})
function fieldMap(){
 const g=ctx
 g.save()
 g.drawImage(background,560,560,384,254.4,0,0,1600,1060)
 if(!plain){
 g.imageSmoothingEnabled=false
 if(chapter!==11||!design)g.drawImage(masks[chapter===11?6:chapter===10?4+dropKey:fieldMode],0,0,1600,1060)
 const label=(x,y,s,size=38)=>{
 g.font='bold '+size+'px Arial';g.textAlign='left';g.fillStyle='#061820ed';g.fillRect(x-14,y-size-8,g.measureText(s).width+28,size+24);g.fillStyle='white';g.fillText(s,x,y)}
 if(chapter>=10){
 g.save();g.translate(6103/12,10833/12);g.rotate(Math.atan2(-7825,6032))
 g.beginPath();g.roundRect(-1000/12,-1000/12,(Math.hypot(6032,7825)+2000)/12,2000/12,1000/12)
 g.strokeStyle='#101822';g.lineWidth=7;g.stroke();g.setLineDash([15,12]);g.lineWidth=4;g.strokeStyle='white';g.stroke();g.restore()
 }
 D.field.points.forEach(([e,n],i)=>{
 let x=(e-732000)/12,y=(5841000-n)/12
 g.beginPath();g.arc(x,y,10,0,7);g.strokeStyle='#122227';g.lineWidth=7;g.stroke();g.fillStyle='white';g.fill()
 label(x+28,y+14,chapter>=10&&!i?'Camp':i?'Bastion Point':'Shipwreck Creek camp')})
 if(chapter===11)pairMap(label);else if(chapter===10)dipLegend(label);else{
 label(48,75,'Mallacoota coast   /   '+(fieldMode%2+1)+' km',42)
 label(48,147,'Turquoise   ·   shared pixels',34)}
 label(48,979,'2 km');g.fillRect(36,1008,2000/12,8)
 label(1460,82,'↑ N')
 }
 g.restore()
}
function fieldPanel(){
 let creek=fieldMode>=2,rows=D.field.rows.slice(7*fieldMode,7*fieldMode+7)
 panel.innerHTML='<div class="row"><select aria-label="Survey sector" id="sector"><option>Coast</option><option>Shipwreck Creek</option></select><select id="radius" aria-label="Buffer radius"><option>1 km</option><option>2 km</option></select></div><p>'+(creek?'<i>Banksia croajingolensis</i> · Oct 2021<br>158 stems counted. The plants resprouted. Surveyors saw no new seedlings.':'<i>Spyridium cinereum</i> · Jan–Apr 2022<br>Up to 10 plants per m² in dense patches. Plants apparently grew from seed and produced seed by March.')+' '+link(surveySource)+'</p><table style="width:100%;text-align:right;font-variant-numeric:tabular-nums"><tr><th>Summer</th><th>NDVI</th><th>NDMI</th></tr>'+rows.map(r=>'<tr'+(r[2].startsWith('2022')?' style="color:#67efda;font-weight:bold"':'')+'><td>'+r[2].slice(0,4)+'</td><td>'+r[5].toFixed(3)+'</td><td>'+r[6].toFixed(3)+'</td></tr>').join('')+'</table><p class="note">'+num(rows[0][3])+' pixels · '+rows[0][4]+' ha. The six months before the 2025 image were warmer and less rainy than in 2022 (Appendix B). The surveys document regrowth locally. They cannot identify what grew in each pixel.</p>'
 let a=$('#sector'),b=$('#radius')
 a.selectedIndex=+creek;b.selectedIndex=fieldMode%2
 a.onchange=b.onchange=()=>{fieldMode=2*a.selectedIndex+b.selectedIndex;plain=false;$('#compareBg').textContent='Satellite';$('#compareBg').setAttribute('aria-pressed',false);fieldPanel();paint()}
}

const climate=D.climate,climRef=sources.length
sources.push(['Collins · Banksia Study Group, issue 33 (2026), field visit','https://anpsa.org.au/wp-content/uploads/banksiaSG33.pdf#page=12'],['Fire–Moisture Interactions · Greater Blue Mountains study','https://doi.org/10.1111/gcb.71057'])
for(const [ym] of climate.bom)sources.push(['BoM · Mallacoota, '+ym.slice(0,4)+'–'+ym.slice(4),'https://www.bom.gov.au/climate/current/month/vic/archive/'+ym+'.summary.shtml'])
chapters.push(['Rainfall','2022–26  /  Testing an explanation','Why did both indices fall?','The coastal decline began in 2023. A wet 2022 and a warmer, less rainy lead-up to February 2025 help explain the contrast. Rainfall alone leaves part of the story open.',
'The dashed outline shows the 1 km buffer around the segment in the fieldwork chapter. Each map square averages 2025 minus 2022 across at least 8 of 16 shared 20 m pixels. Breaks at ±0.02 and ±0.08 aid reading. Statistics use every shared pixel, including unburned land. The rest of the study area is a comparison, not a matched control. Scenes are eleven calendar days apart within February. Vegetation mix, seasonal timing and atmospheric effects may also matter.</p><p>ERA5 at 37.50° S, 149.75° E. Sum precipitation and average daily maximum air temperatures over complete local days ending the day before each scene. Compare with identical windows in 1991–2020. In 2023 use 9 January before gap filling on 14 January. The station totals use six full calendar months, August through January. They differ in time and location from ERA5. The 2026 field visit was qualitative. We lack paired 2025 plot cover and soil moisture measurements.',[1,5,surveySource,...Array.from({length:14},(_,i)=>climRef+i)]])
let dropKey=0,daysBefore=180
const dipColours=['#8c3c08','#f0a956','#f5f5ec','#6dbec3','#005d71']
function dipLegend(label){
 label(48,75,['NDVI','NDMI'][dropKey]+'   /   Feb 2025 minus Feb 2022',38)
 label(48,143,'Dashed line   ·   1 km buffer',33)
 const g=ctx
 g.fillStyle='#061820ed';g.fillRect(780,775,800,255)
 dipColours.forEach((c,j)=>{g.fillStyle=c;g.fillRect(820+143*j,875,143,45)})
 g.fillStyle='white';g.font='bold 34px Arial';g.fillText('Decrease',820,845);g.fillText('Increase',1395,845)
 g.textAlign='center';['−0.08','−0.02','+0.02','+0.08'].forEach((s,j)=>g.fillText(s,963+j*143,972))
}
function dipPanel(){
 let [coast,rest]=climate.stats.slice(dropKey*3),[a,b]=climate.windows.filter(r=>r[1]===daysBefore&&['2022','2025'].includes(r[0].slice(0,4)))
 const row=(name,a,b)=>'<tr><td style="text-align:left">'+name+'</td><td>'+a+'</td><td>'+b+'</td></tr>'
 panel.innerHTML='<div class="row"><select aria-label="Index change" id="dipIndex"><option>NDVI</option><option>NDMI</option></select><select id="priorDays" aria-label="Days before image">'+[30,90,180,365].map(d=>'<option value="'+d+'">Prior '+d+' days</option>').join('')+'</select></div>'+line('Coast · mean change',coast[10].toFixed(3))+line('Rest of study area',rest[10].toFixed(3))+
 '<p class="note">'+coast[11]+'% of coastal pixels declined. The average drop was about three times larger here than elsewhere.</p><table style="width:100%;text-align:right;font-variant-numeric:tabular-nums">'+row('ERA5 · '+daysBefore+' days','13 Feb 22','2 Feb 25')+row('Rain (mm)',a[2].toFixed(1),b[2].toFixed(1))+row('1991–2020 mean',a[4].toFixed(1),b[4].toFixed(1))+row('Mean high (°C)',a[3].toFixed(1),b[3].toFixed(1))+'</table><p class="note">'+(daysBefore===30?'The last month was wetter in 2025. Try 180 days to see the reversal.':daysBefore===90?'Rain in 2025 was close to the seasonal average.':'Less rain over several months may have limited water available to plants. Try 30 days for a counterexample.')+'</p>'+
 '<details open><summary>Weather station · Mallacoota</summary><p>August–January rainfall fell from 712.0 to 313.6 mm. January alone was wetter in 2025 (96.8 vs 83.4 mm). Even after a wet lead-up in 2024, both indices stayed below 2022.</p></details>'+
 '<details><summary>Field evidence · January 2026</summary><p>Collins saw fresh Banksia leaves and buds at Shipwreck Creek on 10 January. On 28 January, NDMI rose from 0.283 to 0.328 relative to 2025, while NDVI fell from 0.723 to 0.703 on 14,551 comparable coastal pixels. This partial sample cannot establish mortality or full recovery. '+link(climRef)+'</p></details>'
 let k=$('#dipIndex'),w=$('#priorDays');k.selectedIndex=dropKey;w.value=daysBefore
 k.onchange=w.onchange=()=>{dropKey=k.selectedIndex;daysBefore=+w.value;if(plain)$('#compareBg').click();dipPanel();paint()}
}

sources.push(['Victoria · Modelled 2005 Ecological Vegetation Classes (EVC)','https://discover.data.vic.gov.au/dataset/native-vegetation-modelled-2005-ecological-vegetation-classes-with-bioregional-conservation-sta'])
chapters.push(['Controls','2022–25  /  Matched comparisons','Why a larger coastal drop?','Clay heathland covers 32.8% of the coastal sample but only 0.3% elsewhere. Its mean NDMI fell almost equally in both places (−0.125 and −0.119). Compare like vegetation before interpreting the threefold gap.',
'We assigned the modelled 2005 EVC at each shared 20 m centre. The map shows two dominant classes, other mapped classes and the satellite backdrop for missing data. The dashed line marks the 1 km coastal buffer. Multiply each outside class mean by its coastal share and sum, keeping unmapped land as a separate group. This standardises composition across all severity classes. It cannot separate weather from fire.</p><p>Pairs compare coastal burned pixels (Victoria severity 3–6) with mapped unburned pixels (2). Require 2019 NDVI ≥0.50, nonnegative elevation and slope, identical EVC, distance ≤3 km, elevation difference ≤20 m, slope difference ≤5° and 2019 NDVI and NDMI each within 0.05. Rank eligible pairs by the sum of squared differences scaled by those limits. Take the nearest available pair without replacement until none remain. Controls can be within 3 km of the segment or restricted to the same 1 km buffer.</p><p>The outside check uses class 0 beyond the Snowy Complex perimeter by at least 100 m on the grid, with 2019–20 NBR loss below 0.10 and NDVI loss ≤0.15. These are candidate controls only. All thresholds are exploratory. Changes use the same February scenes as Appendix B. Nearby sites share some weather and may differ in wind, salt exposure, soils and fire history. Neighbouring pixels are spatially correlated. Neither the common change nor the residual identifies a causal effect.',[sources.length-1,6,5,1]])
const designs=['Vegetation mix','Mapped unburned · 3 km','Coastal only · 1 km','Outside fire perimeter','Tighter index match','Stable NDVI controls']
const vegNames={0:'All matched classes',1:'Dune scrub / grassland',7:'Clay heathland',10:'Estuarine wetland',16:'Lowland forest'}
let design=0,veg=0
function pairMap(label){
 const g=ctx
 if(design){
 const rows=D.pairs.rows.filter(r=>r[0]===design-1&&(!veg||r[2]===veg))
 const xy=(r,i)=>[(r[i]-732000)/12,(5841000-r[i+1])/12]
 g.strokeStyle='#ffffff55';g.lineWidth=1.5
 for(let r of rows){g.beginPath();g.moveTo(...xy(r,3));g.lineTo(...xy(r,16));g.stroke()}
 for(let i of [3,16])for(let r of rows){
 let [x,y]=xy(r,i);g.beginPath();g.strokeStyle='#101820';g.lineWidth=2
 if(i===3){g.fillStyle='#ff9f43';g.arc(x,y,7,0,7)}else{g.fillStyle='#66dcff';g.rect(x-7,y-7,14,14)}
 g.fill();g.stroke()}
 label(48,76,rows.length+' pairs',41)
 label(48,144,'Lines link matches',32)
 }else{label(48,76,'Vegetation   /   2005',38)}
 g.fillStyle='#07161eee';g.fillRect(914,756,660,276)
 let labs=design?['Burned','Comparison','1 km coastal buffer']:['Clay heathland','Lowland forest','Other mapped classes']
 labs.forEach((s,j)=>{
 let y=813+j*81;g.fillStyle=(design?['#ff9f43','#66dcff','#ffffff']:['#f9ba50','#41b1a6','#b7b0b3'])[j]
 if(design&&j===0){g.beginPath();g.arc(975,y,16,0,7);g.fill()}
 else if(design&&j===2){for(let x=948;x<996;x+=18)g.fillRect(x,y,11,5)}
 else g.fillRect(958,y-16,34,34)
 g.fillStyle='#fff';g.font='bold 38px Arial';g.fillText(s,1025,y+13)})
}
function pairPanel(){
 const rows=D.pairs.summary[design-1],r=rows?.find(k=>k[0]===veg)
 const tr=(s,a,b)=>'<tr><td style="text-align:left">'+s+'</td><td>'+a+'</td><td>'+b+'</td></tr>'
 let html='<select id="design" aria-label="Comparison" style="width:100%">'+designs.map(n=>'<option>'+n+'</option>').join('')+'</select>'
 if(design)html+='<select id="veg" aria-label="Vegetation class" style="width:100%;margin-top:8px">'+rows.map(k=>'<option value="'+k[0]+'">'+vegNames[k[0]]+' · '+k[1]+' pairs</option>').join('')+'</select>'
 html+='<table style="width:100%;text-align:right;font-variant-numeric:tabular-nums;margin:14px 0">'+tr('Change since 2022','NDVI','NDMI')+(design?['Burned','Comparison','Difference'].map((s,i)=>tr(s,r[i*2+2].toFixed(4),r[i*2+3].toFixed(4))).join(''):tr('Coast','−0.0564','−0.0803')+tr('Rest of area','−0.0187','−0.0268')+tr('Rest, coastal mix','−0.0382','−0.0601'))+'</table>'
 let notes=['Giving the rest of the study area the same vegetation mix reduces the gap by 52% for NDVI and 62% for NDMI. Lowland forest still differs. Coastal NDVI fell by 0.053 versus 0.017 elsewhere. Select mapped unburned sites above to compare pairs.','268 of 297 pairs are lowland forest. The comparison pixels also lost greenness. Their 2020 NDVI averaged 0.418 below 2019, so the fire map alone cannot guarantee an unaffected comparison.','Only 46 pairs remain. The average NDVI contrast reverses direction when both members must be on the coast.','Only five lowland forest pairs pass the external checks. The NDMI contrast changes sign. These few pixels cannot represent the coast.','Narrowing both 2019 index tolerances from 0.05 to 0.03 leaves 262 pairs. The average differences shrink.','Restricting mapped controls to NDVI losses of at most 0.15 in 2019–20 leaves five pairs. Their results are sensitive to individual sites.']
 panel.innerHTML=html+'<p>'+notes[design]+'</p><p class="note">Weather may contribute to shared changes. No comparison here can isolate its share or prove lasting fire damage.</p>'
 let a=$('#design');a.selectedIndex=design
 const update=()=>{if(plain)$('#compareBg').click();pairPanel();paint()}
 a.onchange=()=>{design=a.selectedIndex;veg=0;update()}
 if(design){let b=$('#veg');b.value=veg;b.onchange=()=>{veg=+b.value;update()}}
}

const fire=D.firestudy
sources.push(['Wildfire refugia in forests · southeast Australia, Global Change Biology','https://doi.org/10.1111/gcb.14735'])
const terrainNote='Terrain and patch totals use the full Victorian severity raster inside the study boundary. Only recovery requires the seven-summer mask. High damage combines classes 5 and 6. Vegetation comparisons use the modelled 2005 map (EVC 21 for shrubby dry forest and 16 for lowland forest). Its denominator is burned land (3–6). The unburned share uses all classified land (2–6). We exclude class 1 and areas without a severity estimate. Tables pool eligible 20 m centres. The maps show 1 km squares with at least 250 qualifying centres (10 ha), anchored at 707420 E and 5866020 N. The satellite image remains visible elsewhere. Select a square to read its value. '
chapters.push(['Terrain','Severity  /  Relief and wind','Where was damage most severe?','Across the season, 2,054,127 of 3,004,918 burned pixels showed high damage or canopy burn (68.36%). The share rose with elevation. Compare the slopes, then check vegetation three days before ignition.',
terrainNote+'Terrain comes from the Vicmap elevation grid. Aspect is the downslope bearing from centred height differences. We omit slopes below 5° and missing gradients from the aspect test. Facing means within 45° of the incoming wind bearing. Opposite means within 45° of its reverse. The arrows point downwind. ERA5 gives a regional direction at two local hours. The damage map spans the event, so these are orientation tests. Neither the local wind nor the burn hour of each slope is known. Lowland forest uses modelled 2005 EVC 16.',[6,1,3,sources.length-2]],
['Unburned','Fire mosaic  /  Unburned patches','Did the green patches escape?','Victoria mapped 81,796 of 3,086,714 classified pixels as unburned (2.65%). Even here, greenness fell sharply on 30 January. Change the layer to test that image against nearby dates.',
terrainNote+'Distance uses the project raster of distance to mapped watercourses. A channel can be dry. Modelled vegetation in 2005 is a proxy for vegetation before the fire. Patches join class 2 pixels along shared edges across the full map. For NDVI change only, squares require 25 shared class 2 centres (1 ha). Gaps can split them. One hectare requires 25 pixels. Classification errors and mixed pixels are possible. No field census verifies survival inside these patches.',[6,sources.length-2,sources.length-1]],
['Six years','28 January 2026  /  Partial coverage','What remained six years later?','The largest immediate loss of greenness occurred where the canopy burned. In the portion still visible in 2026, that class remained below its 2019 mean. Does the difference hold within the same neighbourhoods?',
terrainNote+'We require valid NDVI and NDMI on 28 January 2026 as well as the seven earlier summers. Changes subtract 13 February 2019 from each date. Class means include all retained pixels, even in sparse squares. Negative values mean lower reflectance indices. The 0.05 threshold is descriptive. For a local check, compare canopy burn and low severity in each square with at least 50 pixels per class, then weight squares equally. Repeat at 125 and 250. Weather, acquisition dates and selective coverage prevent causal attribution. Spectral change alone cannot establish canopy height, tree mortality or species recovery. A separate two-date test uses all pixels valid for both indices in 2019 and 2026. We resampled eligible squares 4,000 times at each grid size. The percentile ranges in endpoints.csv describe spatial sensitivity and do not account for missing areas or all spatial dependence.',[5,6,surveySource]])
const severityNames=['Non-woody · unclassified','Unburned · >90% unaffected','Low · <20% scorched','Moderate · 20–80% scorched','High · >80% scorched','Canopy burn · >20% consumed']
const severityPalette=['#858993','#e3edf7','#fed976','#fd993e','#d74524','#831535']
sources.push(['Victoria · forest fire severity definitions, section 2.2','https://www.delwp.vic.gov.au/__data/assets/pdf_file/0023/542156/Summary_Report_May_2021_-_Accessible_Version_002.pdf#page=15'])
chapters[5][5].push(sources.length-1)
const route=[0,1,2,3,8,4,5,12,13,6,9,14],extras=[11,10,7]
const hashes=['1','2','3','4','6','7','8','9','5','10','11','12','terrain','patches','six-years']
const fireTitles=['High damage / burned land','Mapped unburned share','Slopes facing 353°','Slopes facing 220°']
const fireSets=[['High + canopy burn','Canopy burn','Low severity'],['NDVI','NDMI']]
let fireLayer=0
const fireKey=()=>fireLayer===10?[[.1,.2,.3,.4],['#fff7bc','#c2e699','#78c679','#31a354','#006837']]:fireLayer===11?[[-.4,-.2,0,.2],['#843c0c','#d8843b','#f4e3bf','#8fd3ca','#006963']]:fireLayer>=4?[[-.05,-.01,.01,.05],['#993e08','#efa45a','#f7f5ed','#69babc','#056071']]:fireLayer===1?[[.001,2,5,10],['#e8e8e4','#c6e9ce','#76c5b2','#25869a','#183769']]:fireLayer===0?[[20,40,60,80],['#fff4c2','#fdd47a','#f99c42','#de4d26','#90213d']]:[[10,20,30,40],['#eff3ff','#bdd7e7','#6baed6','#3182bd','#08519c']]
function gridFire(){
 const g=ctx,k=fireLayer,[bins,pal]=fireKey(),late=k>=4&&k<10
 g.save();g.drawImage(background,0,0)
 if(plain){g.restore();return}
 ;(k===10?D.audit.fuelM:k===11?D.audit.change:fire.layers[k]).forEach((val,j)=>{
  if(val==null)return
  g.fillStyle=pal[bins.filter(b=>val>=b).length]
  g.fillRect(68+20*(j%56),60+20*Math.floor(j/56),20,20)
 })
 const label=(x,y,s,size=32)=>{g.font='bold '+size+'px Arial';g.textAlign='left';g.fillStyle='#061820ef';g.fillRect(x-9,y-size-6,g.measureText(s).width+18,size+16);g.fillStyle='white';g.fillText(s,x,y)}
 g.strokeStyle='#ffffff';g.setLineDash([9,7]);g.lineWidth=2;g.beginPath()
 for(let [x,y] of D.zone[0][0])g.lineTo(68.4+x*55560/W/50,59.6+y*46720/H/50)
 g.closePath();g.stroke();g.setLineDash([])
 inset();label(48,68,'↑ N',33);label(46,970,'10 km');g.fillRect(40,991,200,7)
 g.beginPath();g.arc(790,592,9,0,7);g.strokeStyle='#172230';g.lineWidth=5;g.stroke();g.fillStyle='white';g.fill();label(814,617,'Mallacoota',30)
 if(k===2||k===3){
 g.save();g.translate(1340,440);g.rotate((k===2?353:220)*Math.PI/180);g.strokeStyle='#ffc15b';g.lineWidth=12;g.beginPath();g.moveTo(0,-95);g.lineTo(0,95);g.lineTo(-30,56);g.moveTo(0,95);g.lineTo(30,56);g.stroke();g.restore()
 label(1200,599,k===2?'04:00 · 21.4 km/h':'07:00 · 30.4 km/h')
 }
 g.fillStyle='#061820f2';g.fillRect(902,709,670,309)
 label(940,769,k===10?'26 Dec 2019 · NDMI':k===11?'Class 2 · NDVI change':late?fireSets[0][Math.floor((k-4)/2)]+' · '+fireSets[1][k%2]:fireTitles[k],37)
 label(940,818,k===10?'Mean · 1 km squares':k===11?'30 Jan minus 26 Dec':late?'2026 minus 2019  /  mean':'Per cent  /  1 km squares',29)
 pal.forEach((c,j)=>{g.fillStyle=c;g.fillRect(944+j*116,860,116,44)})
 g.textAlign='center';g.fillStyle='white';g.font='bold 30px Arial'
 bins.forEach((b,j)=>g.fillText(k===1&&j===0?'>0':String(b),1060+j*116,952))
 g.restore()
}
function firePanel(){
 let k=fireLayer,late=k>=4&&k<10
 const select=(id,desc,options,value)=>'<select style="max-width:100%" id="'+id+'" aria-label="'+desc+'">'+options.map((s,i)=>'<option '+(value===i?'selected':'')+'>'+s+'</option>').join('')+'</select>'
 const table=rows=>'<table style="width:100%;margin:12px 0;text-align:right;font-variant-numeric:tabular-nums">'+rows.map((r,j)=>'<tr style="'+(j?'':'color:#ffbe7b')+'">'+r.map((v,i)=>'<td style="'+(i?'':'text-align:left')+'">'+v+'</td>').join('')+'</tr>').join('')+'</table>'
 let html=''
 if(chapter===12){
 html=select('terrainLayer','Terrain test',['Damage share','04:00 · wind from 353°','07:00 · wind from 220°','Before ignition · 26 Dec NDMI'],k===10?3:k?k-1:0)
 html+=k===10?table([['Later severity','26 Dec NDMI'],['Low','0.237'],['Moderate','0.269'],['High','0.306'],['Canopy burn','0.269']])+'Lower NDMI did not consistently coincide with greater damage. NDMI responds to foliage and background reflectance. It cannot measure fuel load or dead litter moisture.':k?table([['High damage','Facing wind','Opposite'],['04:00 · N','70.5%','64.4%'],['07:00 · SW','65.6%','69.2%']])+'These are two orientations of the same seasonal map. Burn times on individual slopes are unknown.':table([['High damage','All','Lowland forest'],['0 to <50 m','56.5%','60.0%'],['50 to <150 m','67.2%','72.5%'],['150 m or more','75.5%','77.1%'],['Slope <5°','70.3%','72.8%'],['Slope ≥15°','60.7%','69.3%']])+'In lowland forest, high damage was more frequent on steep than gentle slopes above 150 m. The order reversed at 50 to <150 m. Missing elevation excludes 241 burned pixels and missing slope excludes 2,169.'
 }else if(chapter===13){
 html=select('patchLayer','Patch comparison',['Mapped unburned share','Class 2 · NDVI change'],k===11?1:0)
 html+=k===11?table([['NDVI · five dates','Class 2','Burned'],...['26 Dec','25 Jan','30 Jan','04 Feb','20 Mar'].map((a,i)=>[a,D.audit.bracket[1][i+2].toFixed(3),D.audit.bracket[3][i+2].toFixed(3)])])+'The table follows 17,992 class 2 and 319,903 burned pixels. Both dip on 30 Jan. The map uses the wider three-date sample (76,362 class 2 pixels). Burned land lost more NDVI in 315 of 340 shared squares with ≥25 pixels per group. The same pattern held in 40 of 45 blocks at 5 km.<details><summary>Why a dip?</summary>Mean red reflectance rose from 0.051 to 0.106 while near infrared stayed close to 0.23 on class 2 land. The dip persisted more than 100 m inside mapped patches. Atmospheric effects are possible. We cannot identify smoke or prove burning from this scene.</details>':table([['Mapped unburned','Share'],['Warm temperate rainforest','12.43%'],['Riparian forest','8.45%'],['Lowland forest','2.01%']])+table([['Stream distance','All','Lowland forest'],['Up to 100 m','2.99%','1.99%'],['Over 100 to 500 m','2.15%','2.04%']])+'Only 364 of 9,819 patches reached one hectare. The near-stream advantage disappears within lowland forest. Class 2 is a map label, not a confirmed refuge.'
 $('#cartokey').textContent='1 km squares · '+(k===11?'≥1 ha of class 2':'≥10 ha classified')+' | Dashed study limit · Sentinel-2 backdrop, 21 Nov 2019'
 }else{
 let j=k%2,cls=Math.floor((k-4)/2)
 html='<div class="row">'+select('burnlevel','Severity',fireSets[0],cls)+select('metric','Index',fireSets[1],j)+'</div>'
 html+=table([['vs 2019','2020','2025','2026'],...fire.legacy.filter(r=>r[0]==='All'&&r[1]>=3).map(r=>[['Low','Moderate','High','Canopy burn'][r[1]-3],...[4,6,8].map(i=>r[i+j].toFixed(3))])])
 html+='Of 760,557 canopy-burn pixels, 599,096 enter the seven-summer sample. Only 91,806 remain in 2026 (15.3% of that sample, 12.1% of the original class). In '+(j?'70':'52')+' of 123 squares with at least 50 pixels per class, canopy burn had a lower change than low severity. The local contrast varies with coverage.'
 html+='<p class="note">The full fire footprint remains uncertain.</p><details><summary>Test with just 2019 and 2026</summary><p>Dropping the intermediate summers raises coverage to 149,750 canopy-burn pixels. In 160 shared 1 km squares, the canopy group averaged 0.0040 lower change in NDVI and 0.0138 lower in NDMI than low severity. The NDMI contrast also stayed negative at 2 and 5 km. The NDVI contrast was less consistent across resampled squares.</p></details><button id="extraLink">Appendices ↓</button>'
 }
 panel.innerHTML=html+'<p class="note" id="fireValue">Select a coloured square for its value.</p>'
 if($('#patchLayer'))$('#patchLayer').onchange=e=>{fireLayer=e.target.selectedIndex?11:1;update()}
 if($('#terrainLayer'))$('#terrainLayer').onchange=e=>{let i=e.target.selectedIndex;fireLayer=i===3?10:i?i+1:0;update()}
 if(late){$('#burnlevel').onchange=$('#metric').onchange=()=>{fireLayer=4+2*$('#burnlevel').selectedIndex+$('#metric').selectedIndex;update()};$('#extraLink').onclick=()=>$('#appendices').scrollIntoView()}
 function update(){if(plain)$('#compareBg').click();firePanel();paint()}
}
function readFire(e){
 let r=cv.getBoundingClientRect(),x=Math.floor(((e.clientX-r.left)*1600/r.width-68)/20),y=Math.floor(((e.clientY-r.top)*1060/r.height-60)/20),i=x+56*y,k=fireLayer
 let val=(k===10?D.audit.fuelM:k===11?D.audit.change:fire.layers[k])[i],n=k===10?D.audit.fuelN[i]:k===11?D.audit.patchgrid.find(r=>r[0]===707420+1000*x&&r[1]===5866020-1000*y)?.[2]:fire.counts[k<2?k:k<4?2:3+Math.floor((k-4)/2)][i]
 $('#fireValue').textContent=x<0||x>=56||y<0||y>=47||val==null?'No displayed estimate here.':(707420+1000*x)+' E · '+(5866020-1000*y)+' N  /  '+val+(k<4?'%':'')+' · '+n+' pixels'
}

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
 p.innerHTML='<strong>'+s.slice(8,10)+' Dec　'+s.slice(11)+'</strong>'+line('Wind from '+bearing+'°',speed+' km/h')+line('Air temperature',temp+' °C')+line('Relative humidity',rh+'%')+'<p class="note">The arrow shows where the wind blew, not where the flames travelled.</p>'
 }
 if(chapter===3){
 $('#cartokey span').innerHTML='<i class="key" style="border-radius:50%;background:#ffae49"></i>One '+(sensor==='Aqua'||sensor==='Terra'?'MODIS':'VIIRS')+' detection'
 let s=days[day],list=D.events[s]||[],n=list.filter(r=>!instant||r[3]===instant).length
 document.querySelectorAll('button[data-s]').forEach(b=>{b.setAttribute('aria-pressed',sensor===b.dataset.s);b.querySelector('b').textContent=num(D.platforms[b.dataset.s][s]?.length||0)})
 p.innerHTML='<strong>'+nice(s)+'</strong>'+line(sensor+' · '+(instant||'all day'),num(n))+bars(days.map(k=>D.events[k]?.length||0),day,2000)+(n?'':'<p class="note">'+(day===2?'The fire reached town today. ':'')+'No satellite points in this sample. Fire may still be present.</p>')
 if(n){
 let selected=D.passes.filter(r=>r[0]===s&&r[2]===sensor&&(!instant||r[1]===instant))
 let nearby=k=>selected.reduce((sum,r)=>sum+r[k],0)
 p.innerHTML+=line('Closest centre to town',Math.min(...selected.map(r=>r[4])).toFixed(1)+' km')
 p.innerHTML+=line('Within 5 km / 10 km',nearby(5)+' / '+nearby(6))
 }
 let guide=['The first local cluster appears west of the inlet.','More thermal points appear in the west. The emergency warning comes at 16:40.','','Choose 01:56 to see the overnight detections across a much wider area.','Look at the clusters north of the inlet.','Compare the inland ridges with the previous day.','The northern ridges stand out. Compare 5 January to see how quickly the pattern shifts.','Heat detections cluster north of the town.']
 if(sensor==="Suomi NPP"&&day<8&&day!==2)p.innerHTML+='<p class="note">'+guide[day]+'</p>'
 if(day===2&&n)p.innerHTML+='<p class="note">31 Dec · All four platforms combined show 0 centres within 5 km and 5 within 10 km. Earlier and later views cannot establish arrival time.</p>'
 let select=$('#times')
 if(select.dataset.s!==s){select.dataset.s=s;select.innerHTML='<option value="">All times</option>'+[...new Set(list.map(r=>r[3]))].map(i=>'<option>'+i+'</option>').join('');select.disabled=!list.length}
 select.value=instant
 document.querySelectorAll('[data-pass]').forEach((el,i)=>el.setAttribute('aria-pressed',String(day===passSteps[i][0]&&sensor===passSteps[i][1]&&instant===passSteps[i][2])))
 }
 if(chapter===6){
 document.querySelectorAll('[data-year]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.year===summer))
 let [v,n]=HIST.mod[summer];p.innerHTML='<strong>'+summer+'　'+(v===null?'No estimate':fmt(v))+'</strong>'+bars(Object.values(HIST.mod).map(x=>x[0]),summer-2001,1,HIST.stats[1])+line('2001–19 median NDVI',fmt(HIST.stats[1]))+line('Good centres',num(n)+' / 27,100')+line('Fixed sample · '+num(HIST.support)+' centres',fmt(HIST.mod[summer][5]))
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



const passSteps=[[1,'Suomi NPP','14:54'],[2,'NOAA-20','01:25'],[2,'Terra','23:15'],[3,'Suomi NPP','01:56']]
let focusClass=-1
function view(c){
 focusClass=-1
 plain=false;$('#compareBg').setAttribute('aria-pressed',false);$('#compareBg').textContent='Satellite'
 stop();resetZoom();chapter=c;mode=[5,0,5,0,1,4,3,2,6,5,5,5,5,5,5][c];sensor=c===3?'NOAA-20':'Suomi NPP';D.events=D.platforms[sensor];showError=false;let step=route.indexOf(c);instant='';if(c===1)day=0;if(c===2)hour=52;if(c===3)day=2;grouped=true
 $('#tilt').value=[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0][c]
 let fixed=[2,3,4,5,6,7,8,9,10,11,12,13,14].includes(c);cv.style.touchAction=c===4?'pan-y':'auto'
 for(let el of [$('#tilt').parentElement,$('#ex').parentElement,$('#flat')])el.hidden=fixed
 $('#cartokey').innerHTML=c>=12?'1 km squares · ≥10 ha per estimate | Dashed study limit · Sentinel-2 backdrop, 21 Nov 2019':c===11?'Dashed line · 1 km buffer | Sentinel-2 backdrop · 21 Nov 2019':c===10?'80 m means · Satellite backdrop where coverage is insufficient · 21 Nov 2019':c===9?'Shared pixels · 2019–25 | Sentinel-2 backdrop · 21 Nov 2019':(c===8?'MODIS · 500 m':mapkey(c))+'<span>┄ Study limit · Sentinel-2 backdrop, 21 Nov 2019</span>';$('#tip').hidden=true;$('#method').open=false
 let [name,tag,title,lead,method,refs]=chapters[c]
 if(c===12||c===13)method+=' Sentinel-2 L2A, T55HGU via Earth Search. Use SCL 4 or 5 and positive reflectances. Average 10 m red and NIR to 20 m before NDVI. NDMI uses B8A and B11. The December layer uses 26 Dec alone, classes 2–6. For the patch test require 26 Dec, 30 Jan and 20 Mar at each centre. For the five-date check also require 25 Jan and 4 Feb. The two samples differ. See the downloadable data guide.'
 if(c===12||c===13)method+=' <a href="https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a" target="_blank" rel="noopener">Earth Search / Sentinel-2</a>'
 $('#tag').textContent=step<0?'APPENDIX '+['A','B','C'][extras.indexOf(c)]+'　'+tag:String(step+1).padStart(2,'0')+' / 12　'+tag;$('#title').textContent=title;$('#lead').textContent=lead
 $('#notes').innerHTML='<p>'+method+'</p><p>The surrounding image is a muted Sentinel-2 true-colour scene from 21 November 2019 (T55HGU). It provides context only. '+(c>=9&&c<12?'White dots mark public landmarks.':'The dashed line encloses the 1,455 km² study area.')+' All maps use WGS 84 / UTM zone 55S. North is up. The horizontal scale applies east to west. See the source panel for terrain processing.</p>'+refs.map(link).join('<br>')
 $('#bar').style.width=(step<0?100:(step+1)*100/12)+'%';$('#next').textContent=step<0?'Back to findings':step<11?'Next · '+chapters[route[step+1]][0]+' →':'Return to start ↺';$('#back').disabled=!c
 document.querySelectorAll('nav button').forEach((b,j)=>b.setAttribute('aria-current',j===step))
 let content='',read='<div id="readout"></div>'
 if(c===0)content=read+range('Year',1981,2025,year)+'<div class="row"><small>1981</small><small>Annual precipitation</small><small>2025</small></div>'
 if(c===1)content='<strong>15:13</strong>'+line('First Suomi NPP detections','20 points')+'<p class="note">The nearest of these 20 centres lies 28.9 km from town. Terra recorded two anomalies at 11:26, before the reported ignition period. We cannot assign them to Banana Track.</p>'
 if(c===2)content=read+range('Local hour',24,71,hour)+'<div class="row"><button id="early">31 Dec · 04:00</button><button id="late">31 Dec · 07:00</button><button id="impactHour">≈08:00</button></div>'
 if(c===3)content='<button id="openSky">Why the gap? · 22 Himawari images ↗</button><button id="openMask">Check MODIS pixel flags ↗</button><small>Four observations · AEDT</small><div class="satrow">'+passSteps.map(([d,s,t],i)=>'<button data-pass="'+i+'" title="'+s+'">'+['30 Dec','31 Dec','31 Dec','1 Jan'][i]+'<b>'+t+'</b></button>').join('')+'</div><small>Daily totals by platform · AEDT</small><div class="satrow">'+Object.keys(D.platforms).map(s=>'<button data-s="'+s+'">'+s+'<b></b></button>').join('')+'</div>'+read+'<div class="row note"><span>29 Dec</span><span>Daily count</span><span>1 Mar</span></div>'+range('Local day',0,days.length-1,day)+'<div class="row"><button id="play">▶ Play</button><select aria-label="Overpass time" id="times"></select><button id="gap">31 Dec</button></div><p class="note"><label><input id="prior" style="width:auto" type="checkbox"> Show previous day as blue rings</label><br>VIIRS samples at 375 m and MODIS at 1 km nominally. Timing, smoke and cloud can change what each pass sees. A zero is not an all-clear.</p>'
 if(c===4){
 let dates=(k,label)=>'<label>'+label+' <select aria-label="'+label+' date">'+D.dates.map((s,i)=>'<option value="'+i+'" '+(i===k?'selected':'')+'>'+nice(s)+'</option>').join('')+'</select></label>'
 content='<select id="layer" aria-label="Layer" style="width:100%;margin-bottom:10px"><option>Natural colour</option><option>NDVI · Greenness</option><option>NDMI · Moisture sensitivity</option></select><div class="row">'+dates(left,'Left')+dates(right,'Right')+'</div>'+range('Image divider',0,100,split)+'<div id="legend"></div>'+'<p class="note">Drag the slider or divider at 1×. Drag to pan when zoomed. January 2026 has partial coverage.</p>'
 }
 if(c===5)content=keys(severityNames,severityPalette)+'<p class="note">Scorch measures heat damage to foliage. Consumption measures foliage lost to burning. These categories cannot establish whether a tree died.</p>'
 if(c===6)content=read+range('Summer',2001,2026,summer)+'<div class="row">'+[2019,2020,2022,2025,2026].map(y=>'<button data-year="'+y+'">'+y+'</button>').join('')+'</div>'+'<div class="row"><small>2001</small><small>Summer NDVI</small><small>2026</small></div><div style="background:linear-gradient(to right,#ffffcc 20%,#c2e699 20% 40%,#78c679 40% 60%,#31a354 60% 80%,#006837 80%);height:8px;margin-top:16px"></div><div class="row note"><span>Low</span>0.4<span>0.6</span>0.75<span>0.85</span>High</div><p class="note">The regional drop stands out against 19 earlier summers. What did botanists find among the new leaves?</p>'
 if(c===7)content='<div class="note">Across 3,142,251 shared pixels, mean NDVI was 0.0048 below 2019 and NDMI was 0.0216 lower. The map shows where those averages conceal opposite changes.</div>'+read+range('Minimum change in thousandths',0,50,Math.round(t*1000))+'<p class="note">Tap a class to isolate it, then tap again to reset. Select a coloured cell to inspect it. The 1,308 cells each have ≥50 ha observed. Dark areas fall outside the sample.</p><div id="detail"></div>'
 if(c===8)content='<select id="when" aria-label="Burn date display" style="width:100%"><option>1 km overview · majority period</option><option>Source grid · burn date</option><option>Source grid · uncertainty</option></select><div id="burnkey"></div><p class="note" id="explain"></p>'
 panel.innerHTML=content
 if(c===3){$('#openSky').onclick=openSky;$('#openMask').onclick=openMask}
 if(c>=12){fireLayer=c===12?0:c===13?1:6;firePanel()}
 if(c===11){design=veg=0;pairPanel()}
 if(c===10){dropKey=0;daysBefore=180;dipPanel()}
 if(c===9){fieldMode=0;fieldPanel()}
 if(c===6)document.querySelectorAll('[data-year]').forEach(b=>b.onclick=()=>{let el=$('#panel input');el.value=b.dataset.year;el.oninput()})
 if(c===8){
 let legend=()=>{
 let labels=['Insufficient data','December','1–5 January','6–15 January','16–31 January','February','No burn date','Mixed periods']
 let cnt=grouped?HIST.freq:D.freq
 $('#burnkey').innerHTML=showError?keys(['Excluded','0–2 days','3–4 days','5–7 days','8+ days','No burn date'],errorCols):[1,2,3,4,5,6,...(grouped?[7]:[]),0].map(i=>line('<i class="key" style="background:'+burnCols[i]+'"></i>'+labels[i],num(cnt[i]))).join('')
 $('#explain').textContent=grouped?'Counts are 1 km squares. Each square needs ≥3 valid centres and one class above 50%. Mixed squares have no majority. The median date uncertainty is 4 days.':'The oblique shape comes from projecting the MODIS grid into UTM. Of 6,780 centres, 5,721 have a burn date. Median uncertainty is four days.'
 $('#cartokey').innerHTML='<span>'+(grouped?'1 km squares · majority':showError?'MODIS · date uncertainty':'MODIS · nominal 500 m')+'</span><span>┄ Study limit · Sentinel-2 backdrop, 21 Nov 2019</span>'}
 legend();$('#when').onchange=e=>{grouped=e.target.selectedIndex===0;showError=e.target.selectedIndex===2;legend();paint()}
 }
 if(c===3)document.querySelectorAll('button[data-s]').forEach(b=>b.onclick=()=>{stop();sensor=b.dataset.s;instant='';D.events=D.platforms[sensor];$('#times').dataset.s='';refresh()})
 let input=$('#panel input')
 if(input)input.oninput=()=>{stop();let v=+input.value;if(c===0)year=v;if(c===2)hour=v;if(c===3){day=v;instant='';$('#times').value=''}if(c===4)split=v;if(c===6)summer=v;if(c===7)t=v/1000;refresh()}
 if(c===2){$('#early').onclick=()=>{input.value=52;input.oninput()};$('#late').onclick=()=>{input.value=55;input.oninput()};$('#impactHour').onclick=()=>{input.value=56;input.oninput()}}
 if(c===3){
 document.querySelectorAll('[data-pass]').forEach((b,j)=>b.onclick=()=>{
 stop();[day,sensor,instant]=passSteps[j];input.value=day;D.events=D.platforms[sensor];$('#times').dataset.s='';$('#prior').checked=false;$('#tilt').value=0;refresh()
 })
 $('#prior').onchange=refresh;$('#gap').insertAdjacentHTML('afterend','<button id="jan">1 Jan</button>');$('#jan').onclick=()=>{input.value=3;input.oninput()}
 $('#gap').onclick=()=>{input.value=2;input.oninput()}
 $('#times').onchange=e=>{stop();instant=e.target.value;refresh()}
 $('#play').onclick=()=>{if(timer)return stop();if(day===days.length-1)day=-1;instant='';$('#play').textContent='Ⅱ Pause';timer=setInterval(()=>{input.value=++day;refresh();if(day===days.length-1)stop()},950)}
 }
 if(c===4){let [l,a,b]=panel.querySelectorAll('select');l.selectedIndex=layer
 l.onchange=()=>{layer=l.selectedIndex;loadLayer()};a.onchange=()=>{left=+a.value;loadLayer()};b.onchange=()=>{right=+b.value;loadLayer()};loadLayer()}
 if(c===7)panel.insertAdjacentHTML('beforeend','<p class="note"><b>What can we conclude?</b> Greenness came close to its 2019 level by 2025. The moisture-sensitive signal lagged. See Fieldwork for two botanical surveys.</p>')
 if(c===7)selectCell(chosen||T.cells.findIndex(r=>r[0]==='015-006')+1)
 refresh()
}
function probe(e){
 if(chapter>=12&&!plain&&e.type==='click')return readFire(e)
 if(plain||chapter>=9)return
 let r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*1600/r.width,y=(e.clientY-r.top)*1060/r.height,p=lookup[Math.floor(y)*1600+Math.floor(x)],tip=$('#tip')
 if(e.type==='click'&&chapter!==4){cx=x/16;cy=y/10.6}
 if(zoom===1&&chapter===4&&(e.buttons||e.type==='click')){let a=+$('#tilt').value*Math.PI/180,scale=Math.min(1,930/(H*Math.cos(a)+220*Math.sin(a)));let i=$('#panel input');i.value=(x-68.4)/.7716666667/14.4;i.oninput();return}
 if(!(p>=0)){tip.hidden=true;return}
 let cell=T.cells[id(p)-1]
 tip.hidden=false;tip.textContent='Elevation ≈ '+Math.round(height(p))+' m'+(chapter===7&&cell?'　 /　 '+cell[0]:'')
 if(chapter===5){
 let r=images[11],v=p*4,index=severityPalette.findIndex(hex=>parseInt(hex.slice(1),16)===r[v]*65536+r[v+1]*256+r[v+2])
 tip.textContent=index<0?'No severity estimate':severityNames[index]
 }
 let gid=block(p%W,Math.floor(p/W))
 if(chapter===6){let n=HIST.mod[summer][4][gid];tip.textContent=n==null?'Insufficient observations':summer+' · median NDVI '+fmt(n/10000)}
 if(chapter===8&&grouped){let g=HIST.burn[gid];tip.textContent=!g||!g[0]?'Fewer than 3 eligible centres':['','December','1–5 January','6–15 January','16–31 January','February','No date','Mixed'][g[0]]+' · largest group '+g[2]+' / '+g[1]}
 else if(chapter===8){let m=images[12],n=m[p*4];tip.textContent=!n?'Outside valid land':n===6?'No burn date':nice(new Date(Date.UTC(2020,0,m[p*4+2]-40)).toISOString().slice(0,10))+' · uncertainty '+m[p*4+1]+' days'}
 if(chapter===7&&cell&&e.type==='click'){focusClass=-1;selectCell(id(p));controls()}
}
function download(name,rows){
 let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.map(r=>r.join(',')).join('\n')],{type:'text/csv'}));a.download=name+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function mapkey(c){
 let sw=(color,name)=>'<span><i class="key" style="background:'+color+'"></i>'+name+'</span>'
 let point='<span><i class="key" style="border-radius:50%;background:#ffae49"></i>One VIIRS detection</span>'
 let elevation='<span>Elevation (m) · shaded</span><span>0　<i style="display:inline-block;width:94px;height:9px;background:linear-gradient(to right,#164151,#29575e,#3b7573,#73948c,#dfdcb7)"></i>　534</span>'
 return [elevation,point+' · 29 Dec 2019','<span style="color:#ffae49">➜　Downwind · arrow length scales with speed</span>',point+'<span>◯ 5 km in plan view</span><span><span style="color:#7ed6ff">○</span> Previous day when enabled</span>',sw('#253540','No observation or masked')+'<span>Sentinel-2 L2A</span>',sw('#253540','Outside severity layer')+'<span>Victoria · 2019–20</span>',sw('#52616a','Fewer than 5 good centres')+'<span>1 km median NDVI</span>',sw('#253540','Excluded from sample')+'<span>1 km cells · 2025 minus 2019</span>'][c]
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
$('#bibliography').innerHTML='<p>Graphic design follows <a href="https://catalogue.bnf.fr/ark:/12148/cb43630956n" target="_blank" rel="noopener">Jacques Bertin, Sémiologie graphique</a> and the <a href="https://colorbrewer2.org/learnmore/schemes.html" target="_blank" rel="noopener">ColorBrewer guide</a>. Lightness orders severity and NDVI classes. Hue distinguishes combinations of change. Only the terrain view exaggerates height. Analytical maps open vertically.</p><p>Terrain from Vicmap Elevation, supplied as a 20 m project raster. The display averages the grid to about 39 m, quantises elevation in 2.2 m steps and uses orthographic projection. Vertical exaggeration is adjustable. Height is exaggerated only in tilted views. Choose 1× to restore the vertical scale. The shaded terrain is a visual aid. It is not a fire model. The town symbol is a locator. The Australia inset uses <a href="https://www.naturalearthdata.com/downloads/110m-cultural-vectors/" target="_blank" rel="noopener">Natural Earth 1:110m</a>. Switch to Satellite to see the unmasked context scene, then return to the analysis.</p>'+sources.map((s,i)=>link(i)).join('<br>')+'<p>Download the evidence used in the charts</p><div class="row"><button id="csv">Climate & NDVI</button><button id="wind">Hourly weather</button><button id="cells">Cell changes</button><button id="passes">Overpass distances</button><button id="fires">Fire timeline</button><button id="burncsv">Burn dates</button><button id="downloadGrid">1 km burn grid</button><button id="pairs">Matched pixels</button><button id="mix">Vegetation mix</button><button id="endpoints">Two-date test</button><button id="fstats">Fire & terrain</button><button id="residual">Six years</button><button id="within">Local contrasts</button><button id="firegrid">Fire grids</button><button id="windows">Prior weather</button><button id="station">Station rain</button><button id="contrast">Coast vs region</button><button id="fieldcsv">Survey sectors</button><button id="greencsv">1 km NDVI grid</button></div>'
$('#bibliography').insertAdjacentHTML('beforeend','<p>Pre-fire conditions and the January check</p>'+['fuel','pregrid','scenes','patchgrid','spectra','bracket'].map(n=>'<button data-c20="'+n+'">'+n+'.csv ↓</button>').join(' '))
document.querySelectorAll('[data-c20]').forEach(b=>b.onclick=()=>download(b.dataset.c20,D.audit[b.dataset.c20]))
$('#csv').onclick=()=>download('history',[['year','precip_mm','mean_daily_max_C','median_NDVI','good_pixels','median_including_marginal','valid_including_marginal','fixed_median','fixed_centres'],...Array.from({length:46},(_,i)=>[1981+i,...(HIST.era[1981+i]||['','']),...(HIST.mod[1981+i]?.slice(0,4)||['','','','']),HIST.mod[1981+i]?.[5]??'',HIST.mod[1981+i]?HIST.support:''])])
$('#wind').onclick=()=>download('weather',[['AEDT','temperature_C','RH_pct','wind_kmh','wind_from_deg'],...D.hours])
$('#cells').onclick=()=>download('cells',[['id','delta_NDVI','delta_NDMI','observed_ha','mapped_burned_pct'],...T.cells])
$('#pairs').onclick=()=>download('pairs',[['design','pair','EVC',...['burned','control'].flatMap(a=>['east','north','severity','elevation','slope',...[2019,2020,2022,2025].flatMap(y=>['ndvi_'+y,'ndmi_'+y])].map(k=>a+'_'+k))],...D.pairs.rows])
$('#mix').onclick=()=>download('mix',[['EVC','coast_n','rest_n','coast_delta_NDVI','coast_delta_NDMI','rest_delta_NDVI','rest_delta_NDMI'],...D.pairs.composition])
$('#endpoints').onclick=()=>download('endpoints',D.endpoints)
$('#fstats').onclick=()=>download('terrain',[['stratum','classified_n','unburned_n','burned_n','high_or_canopy_n'],...fire.groups])
$('#residual').onclick=()=>download('legacy',[['sample','severity','original_n','observed_n','NDVI_20','NDMI_20','NDVI_25','NDMI_25','NDVI_26','NDMI_26','NDVI_below_minus005_fraction','NDMI_below_minus005_fraction'],...fire.legacy])
$('#within').onclick=()=>download('within',[['sample','minimum_pixels','index','squares','lower_canopy_change','mean_difference'],...fire.local])
$('#firegrid').onclick=()=>download('firegrid',[['west','north','severe_pct','unburned_pct','facing353_pct','facing220_pct','severe_NDVI','severe_NDMI','canopy_NDVI','canopy_NDMI','low_NDVI','low_NDMI','burn_n','classified_n','aspect_n','severe26_n','canopy26_n','low26_n'],...fire.layers[0].map((_,i)=>[707420+i%56*1000,5866020-Math.floor(i/56)*1000,...fire.layers.map(a=>a[i]),...fire.counts.map(a=>a[i])])])
$('#windows').onclick=()=>download('windows',[['scene','days','rain_mm','mean_Tmax_C','normal_rain_mm','normal_Tmax_C'],...climate.windows])
$('#station').onclick=()=>download('station',[['year_month','Mallacoota_rain_mm'],...climate.bom])
$('#contrast').onclick=()=>download('contrast',[['index','sample','pixels',2019,2020,2021,2022,2023,2024,2025,'change_2025_minus_2022','pct_lower'],...climate.stats])
$('#fieldcsv').onclick=()=>download('field',[['sector','radius_m','date','pixels','area_ha','mean_NDVI','mean_NDMI'],...D.field.rows])
$('#greencsv').onclick=()=>{
 let rows=[['west_m','north_m',...Object.keys(HIST.mod)]]
 for(let i=0;i<56*47;i++){
 let vals=Object.values(HIST.mod).map(v=>v[4][i]==null?'':v[4][i]/10000)
 if(vals.some(v=>v!==''))rows.push([707420+1000*(i%56),5866020-1000*Math.floor(i/56),...vals])
 }
 download('grid_ndvi',rows)
}
$('#downloadGrid').onclick=()=>download('grid_burn',HIST.gridCsv)
$('#burncsv').onclick=()=>download('burn_dates',[['category','native_centres'],...D.freq.map((n,j)=>[['excluded','2019-12','2020-01-01 to 05','2020-01-06 to 15','2020-01-16 to 31','2020-02','no_burn_date'][j],n])])
$('#passes').onclick=()=>download('passes',[['date_AEDT','time_AEDT','platform','centres','minimum_km','within5','within10'],...D.passes])
$('#fires').onclick=()=>download('fires',[['date_AEDT',...Object.keys(D.platforms)],...days.map(s=>[s,...Object.values(D.platforms).map(v=>v[s]?.length||0)])])
$('#compareBg').onclick=()=>{stop();plain=!plain;$('#tip').hidden=true;$('#compareBg').setAttribute('aria-pressed',plain);$('#compareBg').textContent=plain?'Return to map':'Satellite';paint()}
$('#methods').onclick=()=>{let m=$('#method');m.open=!m.open;if(m.open)m.scrollIntoView({block:'center'})}
 $('#sources').onclick=e=>{e.preventDefault();$('#data').open=true;$('#data').scrollIntoView()}
function go(c){if(location.hash!=='#'+hashes[c])history.pushState(null,'','#'+hashes[c]);view(c);window.scrollTo(0,0)}
$('nav').innerHTML=route.map(j=>chapters[j]).map(([name],i)=>'<button disabled><b>'+String(i+1).padStart(2,'0')+'</b>'+name+'</button>').join('')
$('#back').disabled=$('#next').disabled=true;$('#title').textContent='Loading terrain…'
Promise.all([T.grid,T.photos[0],...D.photos,D.severity,D.burn].map(pixels)).then(async ([g,...ims])=>{await background.decode();await Promise.all(masks.map(i=>i.decode()));
 grid=g;images=ims;originals.push(...ims);cv.onpointermove=cv.onclick=probe;cv.onpointerleave=()=>$('#tip').hidden=true
 document.querySelectorAll('nav button').forEach((b,i)=>{b.disabled=false;b.onclick=()=>go(route[i])})
 $('#next').disabled=false;$('#next').onclick=()=>go(extras.includes(chapter)?14:route[(route.indexOf(chapter)+1)%12]);$('#back').onclick=()=>go(extras.includes(chapter)?14:route[route.indexOf(chapter)-1])
 $('#tilt').oninput=$('#ex').onchange=refresh;$('#flat').onclick=()=>{$('#tilt').value=+$('#tilt').value?0:50;refresh()}
 document.querySelectorAll('#appendices button').forEach((b,j)=>{b.disabled=false;b.onclick=()=>go(extras[j])})
 const restore=()=>{if($('#sky'))$('#sky').close();if(location.hash==='#masks'){view(3);openMask()}else if(location.hash==='#himawari'){view(3);openSky()}else view(Math.max(0,hashes.indexOf(location.hash.slice(1))))}
 window.addEventListener('popstate',restore)
 restore()
})




function openSky(){
 stop()
 const [images,bt,slots]=D.sky,dlg=document.createElement('dialog')
 dlg.id='sky';dlg.setAttribute('aria-label','Himawari-8 and polar acquisition times')
 dlg.innerHTML=`<header><strong>31 DEC 2019　 /　 MALLACOOTA　 ·　 AEDT</strong><button id="leaveSky">Close ×</button></header>
 <section><div><div class="skytime" aria-live="polite"></div><img alt="Himawari-8 infrared brightness temperature around Mallacoota" id="skyimg">
 <div class="ramp"></div><div class="skyscale"><span>≤ −60</span><span>−40</span><span>−20</span><span>0</span><span>≥ 20 °C</span></div>
 <div>Orange circle · 5 km radius　 /　 Bar · 10 km<br>Gold · coast　 /　 Grid north up　 /　 UTM 55S</div>
 <input id="skySlide" aria-label="Selected Himawari image" type="range" min="0" max="21" value="7" step="1">
 <div class="skyscale"><button id="prevSky">← Earlier</button><span id="skyNum"></span><button id="nextSky">Later →</button></div></div>
 <div><h2>Why no detections within 5 km?</h2>
 The four polar satellites in this study left an eight-hour gap between 03:06 and 11:10. The fire reached town around 08:00. Himawari-8 viewed the area from above the equator. Each reading is the infrared brightness temperature at the town marker.
 <div id="skySteps">${[7,11,18,20,21].map((j,i)=>'<button data-sky="'+j+'">'+['Impact','Terra AM','Afternoon','Terra PM','1 Jan'][i]+'</button>').join('')}</div>
 <p id="skyRead" aria-live="polite"></p>
 <strong>What the colours mean</strong><br>
 Pale areas are cold in the infrared. High cloud can hide heat below. Witnesses described smoke and darkness. This band alone cannot distinguish smoke from cloud or measure a fire’s temperature.
 <button id="toMask">Check daily MODIS flags →</button><details><summary>11 acquisition windows · four satellites</summary><table>${slots.slice(1).map(([a,b,s])=>'<tr><td>'+a+' – '+b+'</td><td>'+s+'</td></tr>').join('')}</table>NASA catalogue footprints include the marker. Times cover whole granules. They do not guarantee a usable pixel.</details>
 <details><summary>Method, sources &amp; downloads</summary>
 JMA Himawari-8 AHI band 13, 10.4 µm. Selected scans at unequal intervals. Brightness temperature from header calibration, nearest pixel to the town marker, nominally 2 km at nadir. Approximate scan-line time rounded to a minute. Cloud height can shift apparent position. No parallax correction. Chapter 4 includes daily MODIS flags. Individual overpass masks were unavailable. Adding low-confidence records in the local archive still gives zero centres within 5 km on 31 December.
 <p><a id="rawSky">Original scan (.bz2)</a> · <a href="https://www.data.jma.go.jp/mscweb/en/himawari89/space_segment/hsd_sample/HS_D_users_guide_en_v13.pdf">JMA guide</a> · <a href="https://cmr.earthdata.nasa.gov/search/granules.json?short_name=MOD14&point=149.7569,-37.5603&temporal=2019-12-30T13:00:00Z,2019-12-31T12:59:59Z">NASA CMR example</a> · <a href="https://www.earthdata.nasa.gov/faq/firms-faq">FIRMS</a> · <a href="https://www.abc.net.au/news/2019-12-31/victoria-bushfire-mallacoota-residents-emergency/11833912">ABC eyewitnesses</a> · <a href="https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-coastline/">Natural Earth coast</a></p>
 <button id="btCSV">Himawari CSV</button> <button id="slotsCSV">Acquisitions CSV</button></details></div></section>`
 document.body.append(dlg)
 dlg.querySelectorAll('a').forEach(a=>{a.target='_blank';a.rel='noopener'})
 const slider=$('#skySlide')
 function show(j){
  slider.value=j
  const [day,time,val,,,src]=bt[j+1]
  $('#skyimg').src=images[j];$('#rawSky').href=src
  $('.skytime').textContent=(j===21?'01 JAN':'31 DEC')+'　'+time+'　 /　 '+val+' °C'
  $('#skyNum').textContent=(j+1)+' / 22'
  $('#prevSky').disabled=j===0;$('#nextSky').disabled=j===21
  dlg.querySelectorAll('[data-sky]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.sky===j))
  $('#skyRead').textContent=j<6?'Before impact, several polar windows crossed the study area. The last ended at 03:06, nearly five hours before the fire reached town.':j<10?'At 07:59 and 08:09, the town pixel measured −40.7 and −38.4 °C. These cold values suggest high cloud. No polar acquisition coincided with impact.':j<13?'Terra recorded three centres across the study area at 11:14. Himawari measured about −55 °C just before and after. High cloud is plausible. The daily Terra mask mixes two daytime passes and cannot isolate this one.':j<19?'At 15:19 the pixel measured −30.0 °C. Ten minutes later it reached −3.9 °C. The scene changed rapidly around the NOAA-20 and Aqua acquisitions.':j<21?'At 23:15 Terra recorded five centres within 10 km, the closest 8.7 km away. The warmer signal around this pass weakens a high-cloud explanation. Smaller hot areas can escape a 1 km pixel test.':'At 01:56 on 1 January, Suomi NPP recorded 111 centres inside 5 km. The earlier Terra scene was similarly warm. Sensor resolution and changing fire activity could both matter.'
 }
 slider.oninput=()=>show(+slider.value)
 $('#prevSky').onclick=()=>show(+slider.value-1);$('#nextSky').onclick=()=>show(+slider.value+1)
 dlg.querySelectorAll('[data-sky]').forEach(b=>b.onclick=()=>show(+b.dataset.sky))
 $('#btCSV').onclick=()=>download('himawari',bt);$('#slotsCSV').onclick=()=>download('granules',slots)
 $('#toMask').onclick=()=>{dlg.onclose=null;dlg.close();dlg.remove();history.replaceState(null,'','#masks');openMask()}
 $('#leaveSky').onclick=()=>dlg.close();dlg.onclose=()=>{dlg.remove();if(location.hash==='#himawari')history.replaceState(null,'','#4')};show(7);dlg.showModal()
}

function openMask(){
 stop()
 const [images,table]=D.masks
 const dlg=document.createElement('dialog')
 dlg.id='sky';dlg.setAttribute('aria-label','MODIS daily fire masks')
 dlg.innerHTML=`<header><strong>MALLACOOTA　 /　 MODIS QUALITY FLAGS</strong><button id="leaveMask">Close ×</button></header>
 <section><div><div class="skytime" id="qaTitle"></div>
 <div style="position:relative"><img style="display:block;width:100%" id="maskImg" alt="MODIS fire mask around the Mallacoota locator"><svg id="qapoints" viewBox="0 0 700 700" style="position:absolute;inset:0;width:100%;height:100%" aria-hidden="true"></svg></div>
 <div id="maskKey"></div>
 Orange circle · 5 km radius　 /　 Bar · 2 km<br>Gold · coast　 /　 Grid north up　 /　 UTM 55S<br>Dots · 94 cell centres inside the circle</div>
 <div><h2>Which cells carry a cloud flag?</h2>
 The local day spans two UTC dates. Choose a daily composite, then inspect the day or night flag. The map shows the class retained for each cell.
 <div id="skySteps">${['Terra · 30','Aqua · 30','Terra · 31','Aqua · 31'].map((s,j)=>'<button data-qa="'+j+'">'+s+'</button>').join('')}</div>
 <div id="phase">${['All cells','Day flag','Night flag'].map((s,j)=>'<button data-phase="'+j+'">'+s+'</button>').join(' ')}</div>
 <p id="skyRead" aria-live="polite"></p><div id="qaExplain"></div>
 <p><strong>Limits of the evidence</strong><br>MODIS can retain a non-fire class over a cloud flag from another pass. A non-fire cell can still contain a small or obscured fire. We could not obtain the individual MODIS or VIIRS fire masks. No mask establishes a smoke effect here.</p>
 <button id="qaCSV">Download 376 records ↓</button> <button id="toSky">Compare Himawari →</button>
 <details><summary>Method and source files</summary>NASA MOD14A1 and MYD14A1 C6.1, tile h29v12, bands 4 and 5 of the file starting 27 Dec 2019. Count original grid centres within 5 km of 149.7569° E, 37.5603° S. FireMask codes 3, 4 and 5 mean non-fire water, cloud and non-fire land. QA bits 0–1 distinguish water, coast and land. Bit 2 records day or night. Surface flags can vary. Counts are cells, not area. Windows come from NASA CMR for the surrounding rectangle. Coastline from Natural Earth.<br>
 <a href="https://ladsweb.modaps.eosdis.nasa.gov/filespec/MODIS/6/MOD14A1" target="_blank" rel="noopener">NASA codes</a> · <a href="https://planetarycomputer.microsoft.com/dataset/modis-14A1-061" target="_blank" rel="noopener">Planetary Computer</a></details></div></section>`
 document.body.append(dlg)
 let current=0,phase=0
 function paint(){
  const data=table.slice(1+94*current,95+94*current)
  const rows=data.filter(a=>!phase||a[10]===['','day','night'][phase])
  const land=rows.filter(a=>a[9]==='land'),cloud=a=>a.filter(r=>r[7]===4).length
  $('#qaTitle').textContent=data[0][0]+'　 /　 '+(current<2?'30':'31')+' DEC 2019 UTC'
  $('#maskImg').src=images[current]
  $('#maskKey').innerHTML=[['#faf5e8','Cloud'],['#5e915f','Non-fire land'],['#367399','Non-fire water'],['#a28da8','Unknown'],['#a12744','Fire']].map(([c,t])=>'<span style="display:inline-block;margin-right:10px"><i style="display:inline-block;width:11px;height:11px;background:'+c+'"></i> '+t+'</span>').join('')
  $('#qapoints').innerHTML=phase?rows.map(r=>'<circle cx="'+(350+(r[4]-743510.85)/20)+'" cy="'+(350-(r[5]-5839395.77275)/20)+'" r="11" fill="none" stroke="#ad117e" stroke-width="5"/>').join(''):''
  $('#skyRead').textContent=(phase?'Pink rings · '+rows.length+' of 94 cells. ':'')+(rows.length?cloud(rows)+' of '+rows.length+' cells carry a cloud flag. '+(land.length?'Among QA land cells, '+cloud(land)+' of '+land.length+' are cloudy. ':'No QA land cells. ')+'No fire class inside 5 km.':'No cells retained this flag.')
  $('#qaExplain').textContent=['Only one Terra window intersects this circle on 30 December UTC. It starts at 00:10 on 31 December local time. All 94 flags are night. Cloud affected much of the scene nearly eight hours before impact.','Only one cell retained a night observation consistent with 01:45 on 31 December local time. The 93 daytime cells describe the previous local afternoon.','The two daytime windows start at 11:10 on 31 December and 10:15 on 1 January local time. Night windows start at 23:15 on 31 December and 00:50 on 1 January. These daily flags cannot isolate the 11:14 observation.','Only two cells retained daytime observations, both cloudy, consistent with the 15:25 window. The other 92 flags correspond to night on 1 January local time. They tell us little about the afternoon.'][current]
  dlg.querySelectorAll('[data-qa]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.qa===current))
  dlg.querySelectorAll('[data-phase]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.phase===phase))
 }
 dlg.querySelectorAll('[data-qa]').forEach(b=>b.onclick=()=>{current=+b.dataset.qa;paint()})
 dlg.querySelectorAll('[data-phase]').forEach(b=>b.onclick=()=>{phase=+b.dataset.phase;paint()})
 $('#qaCSV').onclick=()=>download('modis_qa',table)
 $('#leaveMask').onclick=()=>dlg.close()
 $('#toSky').onclick=()=>{dlg.onclose=null;dlg.close();dlg.remove();history.replaceState(null,'','#himawari');openSky()}
 dlg.onclose=()=>{dlg.remove();if(location.hash==='#masks')history.replaceState(null,'','#4')}
 paint();dlg.showModal()
}
