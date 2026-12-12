(() => {
  "use strict";

  const data = window.MALLACOOTA;
  const $ = (id) => document.getElementById(id);
  const map = $("map"), canvas = $("map-canvas"), chart = $("graph"), ctx = canvas.getContext("2d");
  const trajectoryChart = $("trajectory-graph");
  const days = data.firms.daily;
  let project = window.UPPER_YARRA ?? null;
  let projectLayers = new Map((project?.layers ?? []).map(AtlasLabels.layer).map((layer) => [layer.id, layer]));
  let projectControlsBound = false;
  let projectCataloguePromise = null;
  const cells = new Map(data.cells.map(([id, values, polygons]) => [id, {
    id, values, path: polygonPath(polygons), box: bounds(polygons),
  }]));
  const dayFormat = new Intl.DateTimeFormat("en-AU", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  const number = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat("en-AU", { maximumFractionDigits: 3 });
  const classes = {2:"Unburnt",3:"Low",4:"Moderate",5:"High",6:"Canopy burnt"};
  const displayDate = (day) => dayFormat.format(new Date(day + "T00:00:00Z"));
  const photos = new Map(data.photos.map((p) => [p.date, p]));
  const changes = new Map(data.changes.map((p) => [p.key, p]));
  const photos2023 = data.photos.filter((p) => p.date.startsWith("2023-"));
  const indices = window.MALLACOOTA_INDICES ?? null;
  const indexBase = "assets/indices/";
  const indexScales = indices?.scales ?? {};
  const indexDates = indices?.dates ?? {};
  const studyPixels = Number(indices?.studyPixels) || null;
  const indexDefinitions = {
    NDVI: "NDVI = (B8 − B4) / (B8 + B4). It measures the contrast between near-infrared and red reflectance, a proxy for greenness.",
    NDMI: "NDMI = (B8A − B11) / (B8A + B11). It compares narrow near-infrared and shortwave infrared reflectance and is sensitive to canopy moisture.",
  };
  const initDay = Math.max(0, days.findIndex(([day]) => day === "2020-01-04"));
  const state = {
    mode: "compare", index: "NDVI", compareIndex: "photo", recoveryIndex: "both", left: "2019-11-21", right: "2020-01-30", split: .5,
    selected: cells.get(data.default), hover: null, grid: $("grid-toggle").checked, hydro: false, change: "ecart-2025",
    zoom: 1, x: 0, y: 0, day: initDay, play: null, frame: false, drag: null,
    projectLayer: [...projectLayers.values()].find((layer) => layer.image)?.id ?? null,
  };
  const layers = {};
  const outline = polygonPath(data.zone_etude);
  const burn = polygonPath(data.perimetre_snowy_complex);
  const cellGrid = new Path2D();
  for (const c of cells.values()) cellGrid.addPath(c.path);

  const changeCopy = {
    "perte-2020": {
      label: "Seasonal loss · February 2019 to January 2020",
      formula: "13 Feb 2019 − 30 Jan 2020",
      positive: "seasonal loss",
      negative: "increase",
    },
    "reprise-2025": {
      label: "Change since January 2020",
      formula: "2 Feb 2025 − 30 Jan 2020",
      positive: "gain",
      negative: "decrease",
    },
    "ecart-2025": {
      label: "Change from the 2019 summer baseline",
      formula: "2 Feb 2025 − 13 Feb 2019",
      positive: "increase",
      negative: "decrease",
    },
  };
  const changeLabel = (item) => changeCopy[item.key]?.label ?? item.label;
  const changeFormula = (item) => changeCopy[item.key]?.formula ?? item.formula;
  const supportPixels = data.trajectories.find((point) => point.zone === "Emprise" && point.annee === 2019)?.pixels_valides;

  function indexEntry(day, index) {
    const entry = indexDates?.[day]?.[index];
    if (!entry?.file) return null;
    const file = String(entry.file).replace(/^\/+/, "");
    const validPixels = entry.validPixels === null || entry.validPixels === undefined ? null : Number(entry.validPixels);
    return {
      src: indexBase + file,
      validPixels: Number.isFinite(validPixels) ? validPixels : null,
    };
  }

  function compareSource(day) {
    return state.compareIndex === "photo" ? photos.get(day)?.img ?? null : indexEntry(day, state.compareIndex)?.src ?? null;
  }

  function indexValidity(entry) {
    if (entry?.validPixels === null || entry?.validPixels === undefined || !studyPixels) return null;
    return entry.validPixels / studyPixels * 100;
  }

  function indexStops(index) {
    const stops = indexScales?.[index]?.stops;
    return Array.isArray(stops) ? stops : [];
  }

  function indexMode() {
    return state.mode === "compare" && state.compareIndex !== "photo";
  }

  function normalizeProjectText(text) {return String(text??"");}

  // Context in display coordinates. It never enters a cell value or an analytical mask.
  const coast=window.COAST;
  const shore=new Path2D("M-24000 1730 L-1400 1370 L-595 1310 Q-540 1270 -466 1300 T-230 1318 L-193 1417 L-33 1315 L310 1315 L345 1212 L374 1205 Q392 1177 429 1173 Q457 1151 529 1146 L555 1156 Q558 1101 630 1076 Q676 1057 739 1046 L757 980 L812 924 Q834 876 848 828 L888 765 Q900 743 954 728 L947 712 Q951 697 981 678 Q1063 637 1135 654 Q1210 632 1280 651 Q1300 604 1387 582 L1440 551 L1464 520 Q1440 387 1406 287 L1447 64 L1404 -90 L1486 -160 L1642 -128 L1524 -472 L1408 -565 L1294 -569 L1250 -637 L1403 -730 L1359 -902 L1417 -1042 L1328 -1117 L1343 -1183 L1600 -24000");
  const sea=new Path2D(shore);
  sea.lineTo(24000,-24000);sea.lineTo(24000,24000);sea.lineTo(-24000,24000);sea.closePath();
  const rivers=new Path2D(coast.rivers);
  $("locator").innerHTML='<path fill="#749890" d="'+coast.australia+'"/><path fill="#164744" d="'+coast.vic+'"/><circle cx="'+coast.pin[0]+'" cy="'+coast.pin[1]+'" r="5" fill="#c4532d" stroke="#fff" stroke-width="2"/>';
  // Reuse the background while swiping, hovering and selecting cells.
  let contextCache=null;
  function contextAt(panel,s,ox,oy) {
    const dpr=ctx.getTransform().a;
    const cacheKey=[panel.w,panel.h,s,ox-panel.x,oy-panel.y,dpr,$("coastal").checked].join("|");
    if(!contextCache||contextCache.key!==cacheKey){
      const background=document.createElement("canvas");
      background.width=Math.ceil(panel.w*dpr);background.height=Math.ceil(panel.h*dpr);
      const bg=background.getContext("2d");bg.scale(dpr,dpr);
      drawCoast(bg,{...panel,x:0,y:0},s,ox-panel.x,oy-panel.y);
      contextCache={key:cacheKey,background};
    }
    const bg=contextCache.background;
    ctx.drawImage(bg,panel.x,panel.y,bg.width/dpr,bg.height/dpr);
  }
  function drawCoast(ctx,panel,s,ox,oy) {
    ctx.save();ctx.translate(ox,oy);ctx.scale(s,s);
    const x=(panel.x-ox)/s,y=(panel.y-oy)/s,w=panel.w/s,h=panel.h/s;
    if(!$("coastal").checked){ctx.fillStyle="#e9ece5";ctx.fillRect(x,y,w,h);ctx.restore();return;}
    const g=ctx.createLinearGradient(x,y,x+w,y+h);
    g.addColorStop(0,"#eef0e6");g.addColorStop(.55,"#dde6d9");g.addColorStop(1,"#e8e9db");
    ctx.fillStyle=g;ctx.fillRect(x,y,w,h);
    ctx.strokeStyle="#66988e66";ctx.lineWidth=.85/s;ctx.stroke(rivers);
    const ocean=ctx.createLinearGradient(x+.43*w,y+.44*h,x+w,y+h);
    ocean.addColorStop(0,"#abd7d4");ocean.addColorStop(.6,"#8cbec4");ocean.addColorStop(1,"#77acb3");
    ctx.fillStyle=ocean;ctx.fill(sea);
    ctx.save();ctx.clip(sea);ctx.lineJoin="round";
    for(const n of [405,310,229,162,112,72,42,19]){
      ctx.lineWidth=n;ctx.strokeStyle="rgba(247,254,233,.28)";ctx.stroke(shore);
      ctx.lineWidth=n-3;ctx.strokeStyle="rgba(120,184,184,.25)";ctx.stroke(shore);
    }
    ctx.lineWidth=2/s;ctx.strokeStyle="#407978";ctx.stroke(shore);ctx.restore();
    const delta=10000*1440/55560,firstX=(710000-707420)*1440/55560,firstY=(5866020-5860000)*1211/46720;
    ctx.beginPath();
    for(let i=firstX+Math.ceil((x-firstX)/delta)*delta;i<x+w;i+=delta){ctx.moveTo(i,y);ctx.lineTo(i,y+h);}
    for(let j=firstY+Math.ceil((y-firstY)/delta)*delta;j<y+h;j+=delta){ctx.moveTo(x,j);ctx.lineTo(x+w,j);}
    ctx.strokeStyle="#35595521";ctx.lineWidth=.65/s;ctx.stroke();
    ctx.shadowColor="#1c39383f";ctx.shadowBlur=14;ctx.shadowOffsetY=3;ctx.fillStyle="#eeeede";ctx.fill(outline,"evenodd");ctx.restore();
  }
  function placeNames(s) {
    const compact=map.clientWidth<560 || map.clientHeight<355 || map.classList.contains("dual");
    const [tx,ty]=coast.town;
    ctx.save();ctx.translate(tx,ty);ctx.scale(1/s,1/s);
    const dx=compact?13:27,dy=compact?19:31;
    ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(dx,dy);ctx.lineTo(dx+5,dy);
    ctx.strokeStyle="#f8faf2";ctx.lineWidth=3;ctx.stroke();ctx.strokeStyle="#152f36";ctx.lineWidth=1;ctx.stroke();
    ctx.beginPath();ctx.arc(0,0,compact?3.5:5,0,Math.PI*2);ctx.fillStyle="#142f34";ctx.fill();ctx.strokeStyle="#fff";ctx.lineWidth=2;ctx.stroke();
    ctx.fillStyle="#102e34";ctx.lineWidth=3.5;ctx.strokeStyle="#e6f4eee8";ctx.lineJoin="round";
    ctx.font="bold "+(compact?12:16)+"px Georgia, serif";
    const pt=ctx.getTransform(),tw=ctx.measureText("Mallacoota").width;
    if(pt.e+(dx+tw+8)*pt.a>canvas.width){ctx.textAlign="right";ctx.strokeText("Mallacoota",-8,dy+4);ctx.fillText("Mallacoota",-8,dy+4);}
    else{ctx.strokeText("Mallacoota",dx+8,dy+4);ctx.fillText("Mallacoota",dx+8,dy+4);}ctx.restore();
    if(!compact || state.zoom>=1.8){
      ctx.save();ctx.translate(945,566);ctx.scale(1/s,1/s);
      ctx.font="italic 13px Georgia, serif";ctx.strokeStyle="#113036";ctx.lineWidth=2.8;ctx.fillStyle="#fff";
      ctx.textAlign="center";ctx.strokeText("Mallacoota Inlet",0,-3);ctx.fillText("Mallacoota Inlet",0,-3);ctx.restore();
    }
    if(state.zoom<1.6 && !(compact && state.zoom>1)){
      ctx.save();ctx.translate(map.classList.contains("stacked")?1100:1190,map.classList.contains("stacked")?1045:1015);ctx.scale(1/s,1/s);ctx.rotate(-.16);
      ctx.fillStyle="#245761";ctx.textAlign="center";ctx.font="italic "+(map.classList.contains("stacked")?12:compact?14:21)+"px Georgia,serif";
      ctx.fillText(compact?"Tasman Sea":"T a s m a n   S e a",0,0);ctx.restore();
    }
  }
  function releaseOld(){
    const keep=new Set(activeImageSources());
    let saved=0;
    for(const src of Object.keys(layers).sort((a,b)=>layers[b]._use-layers[a]._use)){
      const img=layers[src];if(keep.has(src))continue;
      if(img._status==="loaded" && ++saved<=8)continue;
      delete layers[src];if(img._status==="loading")img.removeAttribute("src");
    }
  }

  function loadImage(src) {
    if (!src) return null;
    if (layers[src]) { layers[src]._use=performance.now();return layers[src]; }
    const image = new Image();
    image._status = "loading";image._use=performance.now();
    image.addEventListener("load", () => {
      if(layers[src]!==image)return;
      image._status = "loaded";
      updateImageryStatus();
      queueMap();
    });
    image.addEventListener("error", () => {
      if(layers[src]!==image)return;
      image._status = "error";
      updateImageryStatus();
      queueMap();
    });
    layers[src] = image;
    image.src = src;
    return image;
  }

  function activeImageSources() {
    const sources = [];
    if (state.mode === "compare") {
      sources.push(compareSource(state.left), compareSource(state.right));
    } else if (state.mode === "recovery") {
      const item = changes.get(state.change);
      if (item) {
        for (const panel of panels()) sources.push(item.images[panel.index]);
      }
    } else if (state.mode === "severity") {
      sources.push(data.severity);
    } else if (state.mode === "relief") {
      sources.push(data.slope, data.hill);
    } else if (state.mode === "vegetation") {
      sources.push(data.vegetation.img);
    } else if (state.mode === "fire") {
      sources.push(data.hill);
    } else if (state.mode === "coverage") {
      sources.push(data.coverage.image);
    } else if (state.mode === "qgis") {
      sources.push(data.hill, projectLayers.get(state.projectLayer)?.image);
    }
    if (state.hydro) sources.push(data.water);
    return [...new Set(sources.filter(Boolean))];
  }

  function updateImageryStatus() {
    const status = $("imagery-status");
    if (!status) return;
    const sources = activeImageSources();
    const missingIndexDates = indexMode()
      ? [state.left, state.right].filter((day) => !indexEntry(day, state.compareIndex))
      : [];
    const failed = sources.filter((src) => layers[src]?._status === "error");
    const loading = sources.filter((src) => layers[src]?._status === "loading");
    if (missingIndexDates.length) {
      status.hidden = false;
      status.textContent = state.compareIndex + " unavailable for " +
        missingIndexDates.map(compareLabel).join(" and ") + ". Check the index manifest and image files.";
      status.dataset.state = "error";
    } else if (failed.length) {
      status.hidden = false;
      status.textContent = failed.length === sources.length
        ? "Images unavailable. The map outlines are still visible. Check the PNG files in the assets folder."
        : "Some imagery could not be loaded. Other layers and boundaries are still visible.";
      status.dataset.state = "error";
    } else if (loading.length) {
      status.hidden = false;
      status.textContent = "Loading imagery…";
      status.dataset.state = "loading";
    } else {
      status.hidden = true;
      status.textContent = "";
      delete status.dataset.state;
    }
  }

  const headers = {
    severity: ["Fire severity", "Victoria’s official severity classes · 2019–2020 season"],
    compare: ["Compare satellite images", "Drag the divider to compare two Sentinel-2 acquisitions."],
    recovery: ["Index change", "Three periods, two indices and the same set of valid pixels."],
    relief: ["Terrain and slope", "Slope in degrees · Vicmap elevation model"],
    vegetation: ["Vegetation communities", "Ecological Vegetation Classes · Victoria, modelled in 2005"],
    fire: ["Active fire detections", "Suomi NPP · one UTC day at a time"],
    coverage: ["Where are 2026 observations available?", "Sentinel-2 · 28 January 2026 · tile T56HKD"],
    qgis: ["QGIS layers", ""],
  };

  function polygonPath(polygons) {
    const path = new Path2D();
    for (const polygon of polygons) {
      for (const ring of polygon) {
        if (!ring.length) continue;
        path.moveTo(...ring[0]);
        for (let i = 1; i < ring.length; i++) path.lineTo(...ring[i]);
        path.closePath();
      }
    }
    return path;
  }

  function bounds(polygons) {
    const xs = [], ys = [];
    for (const p of polygons) for (const r of p) for (const [x, y] of r) { xs.push(x); ys.push(y); }
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  }

  function setupCanvas(target) {
    const rect = target.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(rect.width * dpr));
    const h = Math.max(1, Math.round(rect.height * dpr));
    if (target.width !== w) target.width = w;
    if (target.height !== h) target.height = h;
    const targetCtx = target.getContext("2d");
    targetCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: targetCtx, w: rect.width, h: rect.height };
  }

  function panels() {
    const w = map.clientWidth, h = map.clientHeight;
    if (state.mode !== "recovery") return [{ x: 0, y: 0, w, h }];
    if (state.recoveryIndex !== "both") {
      return [{ x: 0, y: 0, w, h, index: state.recoveryIndex }];
    }
    const side = w >= 560, gap = 1;
    const width = side ? (w - gap) / 2 : w;
    const height = side ? h : (h - gap) / 2;
    return [
      { x: 0, y: 0, w: width, h: height, index: "NDVI" },
      { x: side ? width + gap : 0, y: side ? 0 : height + gap, w: width, h: height, index: "NDMI" },
    ];
  }

  function panelAt(x, y) {
    const views = panels();
    return views.find((p) => x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h) ?? views[0];
  }

  function viewTransform(panel = panels()[0]) {
    const { w, h, x, y } = panel;
    const context = state.mode === "fire" ? 20000 * data.width / data.worldWidth : 0;
    const padX=w<560?20:70,padY=h<270?30:state.mode==="compare"&&w<560?124:54;
    const fit=Math.min((w-padX)/(data.width+context),(h-padY)/(data.height+context));
    const scale = state.zoom * Math.max(fit, .001);
    return [scale, x + (w - data.width * scale) / 2 + state.x, y + (h - data.height * scale) / 2 + state.y];
  }

  function image(src, opacity = 1, rect = [0, 0, data.width, data.height]) {
    const current = loadImage(src);
    if (current && (current._status === "loaded" || (current.complete && current.naturalWidth > 0))) {
      ctx.globalAlpha = opacity;
      ctx.drawImage(current, ...rect);
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectLayer() {
    const layer = projectLayers.get(state.projectLayer);
    image(data.hill, .6);
    if (!layer?.image) {
      $("map-note").hidden = false;
      $("map-note").textContent = projectCataloguePromise
        ? "Loading QGIS catalogue…"
        : "Catalogue or map layer unavailable. Other views are still accessible.";
      return;
    }
    const [x0, y0, x1, y1] = project.extent;
    const xScale = data.width / data.worldWidth;
    const yScale = data.height / 46720;
    image(layer.image, 1, [(x0 - 707420) * xScale, (5866020 - y1) * yScale,
      (x1 - x0) * xScale, (y1 - y0) * yScale]);
    const source = layers[layer.image];
    $("map-note").textContent = source?._status === "loading" ? "Loading layer…" :
      source?._status === "error" ? "Layer unavailable." : normalizeProjectText(layer.groups.join(" › "));
  }

  function withClip(scale, ox, oy, left, right, draw) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(left, 0, right - left, canvas.clientHeight);
    ctx.clip();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    draw();
    ctx.restore();
  }

  function hatchedArea() {
    ctx.fillStyle = "#e3e3d4";
    ctx.fill(outline, "evenodd");
    ctx.save();
    ctx.clip(outline, "evenodd");
    ctx.beginPath();
    for (let i = -data.height; i < data.width; i += 13) {
      ctx.moveTo(i, 0);
      ctx.lineTo(i + data.height, data.height);
    }
    ctx.strokeStyle = "#bac2aa";
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.restore();
  }

  function fiducials(scale) {
    ctx.strokeStyle = "#1b4144";
    ctx.lineWidth = 1.15 / scale;
    ctx.stroke(outline);
    if (state.mode !== "compare" && state.mode !== "relief") {
      ctx.strokeStyle = "#443d30";
      ctx.setLineDash([4 / scale, 3 / scale]);
      ctx.lineWidth = .95 / scale;
      ctx.stroke(burn);
      ctx.setLineDash([]);
    }
    if (state.grid || state.hover) {
      ctx.strokeStyle = state.mode === "compare" ? "#e1efdf52" : "#263e3030";
      ctx.lineWidth = .55 / scale;
      if (state.grid) ctx.stroke(cellGrid);
      if (state.hover && state.hover !== state.selected) {
        ctx.strokeStyle = "#fcfdf2";
        ctx.lineWidth = 1.5 / scale;
        ctx.stroke(state.hover.path);
      }
    }
    if (state.selected) {
      ctx.strokeStyle = "#142b26";
      ctx.lineWidth = 3 / scale;
      ctx.stroke(state.selected.path);
      ctx.fillStyle="#ffcc6740";ctx.fill(state.selected.path);
      ctx.strokeStyle = "#ffcf63";
      ctx.lineWidth = 2.2 / scale;
      ctx.stroke(state.selected.path);
    }
    if($("coastal").checked)placeNames(scale);
  }

  function fireOverlay(scale) {
    const date = days[state.day][0];
    const points = data.firms.events[date] || [];
    for (const rank of [0, 1]) {
      ctx.beginPath();
      const radius = (rank ? 2.2 : 1.65) / scale;
      for (const [x, y, confidence] of points) {
        if (confidence !== rank) continue;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, 2 * Math.PI);
      }
      ctx.fillStyle = rank ? "#f3ad57" : "#e7704bd9";
      ctx.strokeStyle = rank ? "#6f3426" : "#7c452d95";
      ctx.lineWidth = .6 / scale;
      ctx.fill();
      ctx.stroke();
    }
  }

  function renderMap() {
    state.frame = false;
    const recovery = state.mode === "recovery";
    const dual = recovery && state.recoveryIndex === "both";
    map.classList.toggle("stacked", dual && map.clientWidth < 560);
    const { w, h } = setupCanvas(canvas);
    const [scale, ox, oy] = viewTransform();
    if (w < 1 || h < 1) return;
    releaseOld();$("locator").style.display=state.zoom!==1||!$("coastal").checked||recovery?"none":"";
    canvas.style.touchAction=state.zoom>1?"none":"pan-y";
    ctx.fillStyle = "#e4e8da";
    ctx.fillRect(0, 0, w, h);
    if(!recovery)contextAt(panels()[0],scale,ox,oy);
    if (recovery) {
      const overlay = changes.get(state.change);
      ctx.fillStyle = "#87988a";
      ctx.fillRect(0, 0, w, h);
      for (const panel of panels()) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(panel.x, panel.y, panel.w, panel.h);
        ctx.clip();
        ctx.fillStyle = "#e8ebe1";
        ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
        const [scale, ox, oy] = viewTransform(panel);
        contextAt(panel,scale,ox,oy);
        ctx.translate(ox, oy);
        ctx.scale(scale, scale);
        hatchedArea();
        image(overlay.images[panel.index]);
        if (state.hydro) image(data.water);
        fiducials(scale);
        ctx.restore();
      }
    } else if (state.mode === "compare") {
      const split = w * state.split;
      withClip(scale, ox, oy, 0, split, () => { hatchedArea(); image(compareSource(state.left)); });
      withClip(scale, ox, oy, split, w, () => { hatchedArea(); image(compareSource(state.right)); });
    }
    if (!recovery) {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);
      if (state.mode !== "compare") {
        if (state.mode === "fire") {
          image(data.hill, .78);
          fireOverlay(scale);
        } else if (state.mode === "qgis") {
          drawProjectLayer();
        } else {
          hatchedArea();
          if (state.mode === "severity") image(data.severity);
          if (state.mode === "vegetation") image(data.vegetation.img);
          if (state.mode === "coverage") image(data.coverage.image);
          if (state.mode === "relief") {
            image(data.slope);
            image(data.hill, .23);
          }
        }
      }
      if (state.hydro) image(data.water);
      fiducials(scale);
      ctx.restore();
    }
    const metresPerPx = data.worldWidth / data.width / scale;
    const choices = [500, 1000, 2000, 5000, 10000, 20000];
    const distance = choices.filter((d) => d / metresPerPx <= 115).at(-1) || 500;
    $("scale").style.width = distance / metresPerPx + "px";
    $("scale").textContent = distance >= 1000 ? (distance / 1000) + " km" : distance + " m";
    updateImageryStatus();
  }

  function queueMap() {
    if (state.frame) return;
    state.frame = true;
    window.requestAnimationFrame(renderMap);
  }

  function legend(items, note) {
    const entries = state.hydro ? [...items, ["Waterways and water bodies", "#2f7299"]] : items;
    const nodes = entries.map(([name, color, css]) => {
      const span = document.createElement("span");
      const swatch = document.createElement("i");
      if (css) swatch.className = css;
      if (color) swatch.style.background = color;
      swatch.setAttribute("aria-hidden", "true");
      span.append(swatch, name);
      return span;
    });
    if (note) {
      const paragraph = document.createElement("p");
      paragraph.className = "legend-note";
      paragraph.textContent = note;
      nodes.push(paragraph);
    }
    if(!items.length&&state.mode==="qgis"){
      const info=document.createElement("p");info.textContent="The source layer has no class key. See its QGIS label and attributes.";nodes.unshift(info);
    }
    $("legend").replaceChildren(...nodes);
    const selection=document.createElement("span");
    selection.innerHTML='<i class="selectedKey"></i>Selected cell';
    $("legend").append(selection);
  }

  function setCompareLegend() {
    const transparent = ["No valid observation", null, "transparent"];
    if (!indexMode()) {
      legend([
        ["Sentinel-2 · natural colour", "#758e75"], transparent,
        ["Study boundary", null, "line"],
      ], "Hatching inside the boundary marks missing observations. The coastal backdrop is for orientation only.");
      return;
    }
    const stops = indexStops(state.compareIndex);
    const entries = stops.map(([value, color]) => [
      Number.isFinite(Number(value)) ? valueText(Number(value)) : String(value), color,
    ]);
    entries.push(transparent);
    const left = indexValidity(indexEntry(state.left, state.compareIndex));
    const right = indexValidity(indexEntry(state.right, state.compareIndex));
    const rate = (value) => value === null ? "not reported" : valueText(value, "%");
    legend(entries, state.compareIndex + " · same scale on both sides. " +
      (indexDefinitions[state.compareIndex] ?? "") +
      " Valid pixels in the study area · left " + rate(left) + " · right " + rate(right) +
      (studyPixels ? " (study area of " + number.format(studyPixels) + " pixels)." : ".") +
      " The two images can have different valid pixels. Change maps use only pixels valid in all seven summers.");
  }

  function setLegend() {
    const missing = ["No observation", null, "hatch"];
    const item = changes.get(state.change);
    switch (state.mode) {
      case "compare":
        setCompareLegend();
        break;
      case "severity":
        legend([
          ["Unclassified", "#656b6e"], ["Unburnt", "#a7ba9c"], ["Low", "#ead897"], ["Moderate", "#edaa61"],
          ["High", "#d67749"], ["Very high", "#992d3b"], ["Fire perimeter", null, "line"], missing,
        ]);
        break;
      case "recovery": {
        const limit = item.limit;
        const copy = changeCopy[item.key];
        const extrema = [-limit, -limit / 2, 0, limit / 2, limit];
        const sign = (extent) => extent < 0 ? copy.negative : extent > 0 ? copy.positive : "stable";
        const palette = item.key === "perte-2020" ? [...item.colors].reverse() : item.colors;
        const indexNote = state.recoveryIndex === "both" ? "NDVI and NDMI" : state.recoveryIndex;
        const supportNote = item.key === "perte-2020" && supportPixels
          ? " Shared sample of " + number.format(supportPixels) + " valid pixels for both indices."
          : "";
        const convention = item.key === "perte-2020"
          ? "Red marks a decrease, green an increase. A positive seasonal loss appears red because the earlier value comes first in this subtraction."
          : "Red marks a decrease, green an increase. Positive values indicate a higher index at the later date.";
        legend([...extrema.map((extent, i) => [
          (i === 0 ? "≤ " : i === 4 ? "≥ " : "") + valueText(extent, "", true) + " · " + sign(extent),
          palette[i],
        ]), ["Outside shared mask", null, "hatch"]],
        indexNote + " · " + convention + supportNote);
        break;
      }
      case "coverage":
        legend([["Outside tile", null, "hatch"], ["Invalid observation", data.coverage.colors[1]],
          ["Valid indices", data.coverage.colors[2]]]);
        break;
      case "relief":
        legend([["0°", "#f2eddb"], ["5°", "#d3c79e"], ["15°", "#929670"], ["25°", "#525e4c"], ["40° or more", "#3b4a40"], missing]);
        break;
      case "vegetation":
        legend([...data.vegetation.legend.map(([k,v])=>[AtlasLabels.label(k),v]), ["Outside EVC classes", null, "hatch"]]);
        break;
      case "fire":
        legend([["Thermal detection", null, "firepoint"], ["Fire perimeter", null, "line"]]);
        break;
      case "qgis":
        legend(projectLayers.size
          ? (projectLayers.get(state.projectLayer)?.legend ?? [])
          : [[projectCataloguePromise ? "Loading QGIS catalogue…" : "QGIS catalogue unavailable", null, "hatch"]]);
        break;
      default:
        legend([missing, ["Study boundary", null, "line"]]);
    }
  }

  function compareLabel(day) {
    const rank = photos2023.findIndex((photo) => photo.date === day);
    const acquisition = rank >= 0 ? "Scene " + (rank + 1) + "/" + photos2023.length + " · " : "";
    return displayDate(day) + (acquisition?" · "+acquisition.slice(0,-3):"") + (photos.get(day)?.partiel ? " · partial tile" : "");
  }

  function compareStory() {
    const pair = [state.left, state.right].join("|");
    const media = indexMode()
      ? state.compareIndex + " · both dates use the same scale. The divider compares images. Change maps use a shared mask."
      : "The divider compares two natural-colour observations.";
    if (pair === "2019-11-21|2020-01-30") {
      return "Before and after the fire · 21 November 2019 to 30 January 2020. " + media;
    }
    if (pair === "2019-02-13|2019-11-21") {
      return "The 2019 references · 13 February for summer comparisons and 21 November for the pre-fire image. " + media;
    }
    if (pair === "2019-02-13|2025-02-02") {
      return "Summer comparison · 13 February 2019 to 2 February 2025. " + media;
    }
    return "Custom pair of satellite images. " + media;
  }

  function updateCompareStory() {
    const story = $("compare-story");
    if (story) story.textContent = compareStory();
    const warning = $("date-warning");
    if (!warning) return;
    const january2026 = state.mode === "compare" && [state.left, state.right].some((day) => day.startsWith("2026-01"));
    const coverage2026 = state.mode === "coverage";
    const partialBadge = $("partial-badge");
    if (partialBadge) {
      partialBadge.hidden = !(january2026 || coverage2026);
      partialBadge.setAttribute("aria-label", "Partial coverage in January 2026");
    }
    if (january2026 || coverage2026) {
      warning.hidden = false;
      warning.textContent = january2026
        ? "Partial coverage in January 2026. Pixels outside the observed area cannot be interpreted."
        : "The January 2026 scene covers only part of the study area. Values refer to valid pixels only.";
    } else {
      warning.hidden = true;
      warning.textContent = "";
    }
  }

  function compareInfo(day) {
    const label = compareLabel(day);
    if (!indexMode()) return label;
    const rate = indexValidity(indexEntry(day, state.compareIndex));
    return label + " · " + state.compareIndex + (rate === null ? " · validity unavailable" : " · " + valueText(rate, "%") + " valid");
  }

  function syncCompareNote() {
    const mapNote = $("map-note");
    if (state.mode !== "compare") return;
    mapNote.hidden = !indexMode();
    if (indexMode()) {
      mapNote.textContent = "The same colour scale applies to both dates, but valid pixels may differ. " +
        "Change maps use a shared mask of valid pixels.";
    }
  }

  function moveDivider() {
    const split = Math.round(state.split * 100);
    $("divider").style.left = split + "%";map.classList.toggle("divider-east",split>80);
    $("divider").setAttribute("aria-valuenow", String(split));
    $("divider").setAttribute("aria-valuetext", "Divider at " + split + "% between " + compareInfo(state.left) + " and " + compareInfo(state.right));
    queueMap();
  }
  function syncCompare() {
    updateTools();moveDivider();
    $("left-label").textContent = "Left · " + compareInfo(state.left);
    $("right-label").textContent = "Right · " + compareInfo(state.right);
    updateCompareStory();
    syncCompareNote();
    setLegend();
    refreshSharePanel();
    queueMap();
  }

  function syncDay() {
    const [day, contextCount, inArea] = days[state.day];
    $("day").value = state.day;
    $("day").setAttribute("aria-valuetext", displayDate(day));
    $("day-label").textContent = displayDate(day);
    $("view-subtitle").textContent = number.format(inArea) + " detections within the study area · " +
      number.format(contextCount) + " within the wider 10 km buffer · UTC";updateTools();
    queueMap();
  }

  function stopPlay() {
    if (state.play !== null) window.clearInterval(state.play);
    state.play = null;
    $("play").textContent = "Play";
    $("play").setAttribute("aria-pressed", "false");
  }

  function syncIndexButtons() {
    document.querySelectorAll("[data-index]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.index === state.index));
    });
  }

  function updatePeriodButtons() {
    document.querySelectorAll("[data-change]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.change === state.change));
    });
    const select = $("change");
    if (select) select.value = state.change;
  }

  function setChange(key) {
    if (!changes.has(key)) return;
    state.change = key;
    updatePeriodButtons();
    setMode("recovery");
  }

  function setMode(mode) {
    const previous = state.mode;
    state.mode = mode;
    if (previous !== mode) {
      state.zoom = 1;
      state.x = state.y = 0;
    }
    state.hover = null;
    $("tooltip").hidden = true;
    const isCompare = mode === "compare", isFire = mode === "fire", isRecovery = mode === "recovery";
    const isQgis = mode === "qgis";
    const hasProjectImages = [...projectLayers.values()].some((layer) => layer.image);
    $("options").hidden = !(isCompare || isFire || isRecovery || isQgis);
    $("qgis-controls").hidden = !isQgis;
    $("qgis-layer").disabled = !hasProjectImages;
    $("qgis-tables").hidden = !isQgis || !$("qgis-table").options.length;
    $("compare-controls").hidden = $("divider").hidden = $("left-label").hidden = $("right-label").hidden = !isCompare;
    $("compare-notes").hidden = !isCompare;
    $("compare-layer").value = state.compareIndex;
    $("fire-controls").hidden = !isFire;
    $("recovery-controls").hidden = !isRecovery;
    $("recovery-index").value = state.recoveryIndex;
    $("paired-labels").hidden = !isRecovery || state.recoveryIndex !== "both";
    const indexBadge = $("index-badge");
    indexBadge.hidden = !isRecovery || state.recoveryIndex === "both";
    if (isRecovery && state.recoveryIndex !== "both") {
      indexBadge.textContent = state.recoveryIndex + " · " + changeFormula(changes.get(state.change));
    }
    map.classList.toggle("dual", isRecovery && state.recoveryIndex === "both");
    map.classList.toggle("stacked", isRecovery && state.recoveryIndex === "both" && map.clientWidth < 560);
    document.querySelectorAll("button[data-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === mode)));
    $("view-title").textContent = headers[mode][0];
    $("view-subtitle").textContent = headers[mode][1];
    const mapNote = $("map-note");
    mapNote.hidden = !isRecovery && mode !== "coverage" && !isQgis;
    if (isQgis) {
      const layer = projectLayers.get(state.projectLayer);
      $("view-subtitle").textContent = layer ? normalizeProjectText(layer.name) : "No layer available";
      mapNote.textContent = "";
    }
    if (isRecovery) {
      const change = changes.get(state.change);
      $("view-title").textContent = changeLabel(change);
      $("view-subtitle").textContent = changeFormula(change) + " · " + number.format(change.hectares) + " ha observed";
      mapNote.textContent = "Both indices use the same pixels across all seven summers. " + (
        state.change === "perte-2020"
          ? "Positive values show seasonal loss from 13 February 2019 to 30 January 2020 and appear red." +
            (supportPixels ? " Shared sample of " + number.format(supportPixels) + " valid pixels for both indices." : "")
          : "Red indicates a decrease and green an increase. Negative values mean the index was lower on the later date."
      );
    }
    if (mode === "coverage") {
      mapNote.textContent = "The tile covers " + valueText(data.coverage.tile, "%") +
        " of the study area. All three indices are valid across " + valueText(data.coverage.valid, "%") +
        " of the study area, about " + number.format(data.coverage.hectares) +
        " ha. This scene is separate from the 2019–2025 series.";
    }
    canvas.setAttribute("aria-label", isRecovery
      ? (state.recoveryIndex === "both" ? "Synchronised NDVI and NDMI change maps" : "Change in " + state.recoveryIndex + " across the study area")
      : isCompare
        ? "Comparison of " + compareLabel(state.left) + " and " + compareLabel(state.right) + (indexMode() ? " in " + state.compareIndex : " in natural colour")
        : "Map of " + $("view-title").textContent);
    if (isCompare) syncCompare();
    if (isFire) syncDay(); else stopPlay();
    updatePeriodButtons();
    updateCompareStory();
    setLegend();
    setSelected(state.selected);
    queueMap();
  }

  function valueText(value, suffix = "", signed = false) {
    return value === null || value === undefined ? "—" : (signed && value > 0 ? "+" : "") + decimal.format(value) + suffix;
  }

  function setSelected(cell, panToCell = false) {
    if (!cell) return;
    state.selected = cell;
    $("cell-select").value = cell.id;
    const example = data.examples.find((sector) => sector.cell === cell.id);
    $("sector-select").value = example?.cell ?? "";
    $("sector-note").textContent = example ? ["High burnt share and large NDVI gain between 2020 and 2023.","High burnt share and little NDVI gain between 2020 and 2023.","Low burnt share in the local reference."][example.order-1] : "";
    $("sector-note").hidden = !example;
    const dataCell = cell.values;
    const isCompare = state.mode === "compare";
    const statistic = {
      "ecart-2025": ["ecart_25_19", "2 Feb 2025 − 13 Feb 2019"],
      "perte-2020": ["perte_19_20", "13 Feb 2019 − 30 Jan 2020"],
      "reprise-2025": ["gain_20_25", "2 Feb 2025 − 30 Jan 2020"],
    }[state.change];
    const [field, period] = isCompare
      ? ["ecart_25_19", "2 Feb 2025 − 13 Feb 2019"]
      : statistic;
    const year2026 = data.series[cell.id]?.find((row) => row[0] === 2026);
    const entries = state.mode === "coverage" ? [
      [valueText(year2026?.[4], "%"), "Observed share of this cell in 2026"],
      [valueText(year2026?.[2]), "2026 NDVI on valid pixels"],
      [valueText(year2026?.[3]), "2026 NDMI on valid pixels"],
    ] : [
      [valueText(dataCell["ndvi_" + field], "", true), (isCompare ? "NDVI · " : "NDVI · ") + period],
      [valueText(dataCell["ndmi_" + field], "", true), (isCompare ? "NDMI · " : "NDMI · ") + period],
      [classes[dataCell.severite_dom] ?? (dataCell.severite_dom==="Non évaluée"?"Not assessed":AtlasLabels.label(dataCell.severite_dom??"—")), "Dominant severity class"],
      [valueText(dataCell.part_brulee_pct, "%"), "Burnt share of classified pixels"],
    ];
    $("metrics-context").textContent = state.mode === "coverage"
      ? "Only valid pixels from January 2026 are included."
      : isCompare
        ? "These summer values are independent of the image pair above."
        : "Values refer to the same set of valid pixels across the seven summers.";
    $("cell-support").textContent = state.mode === "coverage" ?
      "Partial coverage. 2026 values describe valid pixels only." :
      "Shared sample · " + valueText(dataCell.surface_observee_ha, " ha") + " of this cell (" +
      valueText(dataCell.part_valide_pct, "%") + ").";
    $("metrics").replaceChildren(...entries.map(([value, label]) => {
      const tile = document.createElement("div");
      tile.className = "metric";
      const text = document.createElement("strong"), hint = document.createElement("small");
      text.textContent = value;
      hint.textContent = label;
      tile.append(text, hint);
      return tile;
    }));
    evidence(cell,period,entries);
    if (panToCell && state.zoom > 1) {
      const panel = panels()[0];
      const [scale, ox, oy] = viewTransform(panel);
      const [x0, y0, x1, y1] = cell.box;
      const x = (x0+x1) / 2 * scale + ox, y = (y0+y1) / 2 * scale + oy;
      if (x < panel.x + 20 || x > panel.x + panel.w - 20 || y < panel.y + 20 || y > panel.y + panel.h - 20) {
        state.x += panel.x + panel.w / 2 - x;
        state.y += panel.y + panel.h / 2 - y;
      }
    }
    renderGraph();
    refreshSharePanel();
    queueMap();
  }

  function renderGraph() {
    const { ctx: gc, w, h } = setupCanvas(chart);
    const cell = state.selected;
    if (!cell) return;
    const series = data.series[cell.id];
    const rows = (series ?? []).filter((row) => row[0] <= 2025);
    const useIndex = state.index === "NDVI" ? 2 : 3;
    const left = 31, right = w - 13, top = 10, bottom = h - 24;
    const minY = state.index === "NDVI" ? -.1 : -.65, maxY = state.index === "NDVI" ? 1.05 : .65;
    const xAt = (year) => left + (right - left) * (year - 2019) / 6;
    const yAt = (value) => bottom - (bottom - top) * (value - minY) / (maxY - minY);
    const ticks = state.index === "NDVI" ? [0, .25, .5, .75, 1] : [-.6, -.3, 0, .3, .6];
    gc.clearRect(0, 0, w, h);
    gc.font = "11px Segoe UI, Arial";
    gc.textAlign = "right";
    for (const tick of ticks) {
      const y = yAt(tick);
      gc.strokeStyle = "#d9ddcf";
      gc.fillStyle = "#687064";
      gc.beginPath();
      gc.moveTo(left, y);
      gc.lineTo(right, y);
      gc.stroke();
      gc.fillText(decimal.format(tick), left - 5, y + 3);
    }
    gc.textAlign = "center";
    gc.fillStyle = "#687064";
    for (const year of [2019, 2020, 2021, 2022, 2023, 2024, 2025]) gc.fillText(year, xAt(year), bottom + 16);
    gc.strokeStyle = state.index==="NDVI"?"#147168":"#24648c";
    gc.lineWidth = 2.4;
    gc.beginPath();
    let continuous = false, pointCount = 0;
    for (const row of rows) {
      const value = row[useIndex];
      if (!Number.isFinite(value)) {
        continuous = false;
        continue;
      }
      pointCount++;
      if (continuous) gc.lineTo(xAt(row[0]), yAt(value));
      else gc.moveTo(xAt(row[0]), yAt(value));
      continuous = true;
    }
    gc.stroke();
    for (const row of rows) {
      if (!Number.isFinite(row[useIndex])) continue;
      const x = xAt(row[0]), y = yAt(row[useIndex]);
      gc.beginPath();
      gc.arc(x, y, 3.4, 0, 2 * Math.PI);
      gc.fillStyle = row[0]===2020?"#bc5833":gc.strokeStyle;gc.save();gc.strokeStyle="#fff";gc.lineWidth=1.2;
      gc.fill();
      gc.stroke();gc.restore();
    }
    if (!pointCount) {
      gc.fillStyle = "#34463b";
      gc.fillText("No comparable observations", (left + right) / 2, (top + bottom) / 2);
    }
    $("graph-note").textContent = pointCount ?
      "January or February observations on the same pixels each year." :
      "This cell has no valid pixels common to all seven summers.";
    $("graph-title").textContent = state.index === "NDVI" ? "Greenness" : "Canopy moisture";
    chart.setAttribute("aria-label", "Time series for " + state.index + " in cell " + cell.id);
    $("series-data").replaceChildren(...rows.map((row) => {
      const tr = document.createElement("tr");
      for (const text of [row[0], valueText(row[useIndex]), valueText(row[6])]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      }
      return tr;
    }));
    refreshSharePanel();
  }

  function cellAt(x, y) {
    const [scale, ox, oy] = viewTransform(panelAt(x, y));
    const posX = (x - ox) / scale, posY = (y - oy) / scale;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    let hit;
    for (const cell of cells.values()) {
      const [x0, y0, x1, y1] = cell.box;
      if (posX >= x0 && posX <= x1 && posY >= y0 && posY <= y1 &&
          ctx.isPointInPath(cell.path, posX, posY, "evenodd")) {
        hit = cell;
        break;
      }
    }
    ctx.restore();
    return hit ?? null;
  }

  function zoom(factor, x, y) {
    const panel = x === undefined ? panels()[0] : panelAt(x, y);
    if (x === undefined) {
      x = panel.x + panel.w / 2;
      y = panel.y + panel.h / 2;
    }
    const [oldScale, oldX, oldY] = viewTransform(panel);
    const next = Math.max(1, Math.min(12, state.zoom * factor));
    if (next === state.zoom) return;
    if (next === 1) {
      state.zoom = 1;
      state.x = state.y = 0;
    } else {
      state.zoom = next;
      const [newScale, newX, newY] = viewTransform(panel);
      state.x += x - (newX + (x - oldX) * newScale / oldScale);
      state.y += y - (newY + (y - oldY) * newScale / oldScale);
    }
    state.hover = null;
    $("tooltip").hidden = true;
    queueMap();
  }

  function option(select, value, label) {
    const node = document.createElement("option");
    node.value = value;
    node.textContent = label;
    select.append(node);
  }

  function initProjectLayers() {
    project = window.UPPER_YARRA ?? null;
    projectLayers = new Map((project?.layers ?? []).map(AtlasLabels.layer).map((layer) => [layer.id, layer]));
    if (!state.projectLayer || !projectLayers.has(state.projectLayer)) {
      state.projectLayer = [...projectLayers.values()].find((layer) => layer.image)?.id ?? null;
    }
  }

  function loadProjectCatalogue() {
    if (projectLayers.size) return Promise.resolve(project);
    if (projectCataloguePromise) return projectCataloguePromise;
    projectCataloguePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "assets/qgis/catalogue.js";
      script.async = true;
      script.onload = () => {
        const loaded = window.UPPER_YARRA;
        if (!loaded || !Array.isArray(loaded.layers) || !loaded.layers.length) {
          reject(new Error("QGIS catalogue empty or unreadable."));
          return;
        }
        initProjectLayers();
        resolve(project);
      };
      script.onerror = () => reject(new Error("Unable to load assets/qgis/catalogue.js."));
      document.head.append(script);
    }).catch((error) => {
      projectCataloguePromise = null;
      throw error;
    });
    return projectCataloguePromise;
  }

  async function enterQgis() {
    setMode("qgis");
    const status = $("qgis-catalogue-status");
    status.hidden = false;
    status.textContent = "Loading QGIS catalogue…";
    const loading = loadProjectCatalogue();
    setLegend();
    try {
      await loading;
      bindProjectLayers();
      if (state.mode !== "qgis") {
        status.hidden = true;
        status.textContent = "";
        return;
      }
      status.hidden = true;
      status.textContent = "";
      setMode("qgis");
    } catch (error) {
      if (state.mode !== "qgis") {
        status.hidden = true;
        status.textContent = "";
        return;
      }
      status.hidden = false;
      status.textContent = "QGIS catalogue unavailable. " + error.message;
      $("map-note").hidden = false;
      $("map-note").textContent = "QGIS catalogue unavailable. You can still use the map and its other views.";
      $("view-subtitle").textContent = "QGIS catalogue unavailable";
      setLegend();
    }
  }

  function bindProjectLayers() {
    if (projectControlsBound) {
      $("qgis-layer").value = state.projectLayer ?? "";
      return;
    }
    projectControlsBound = true;
    const select = $("qgis-layer");
    const tables = $("qgis-table");
    const groups = new Map();
    for (const layer of projectLayers.values()) {
      if (layer.csv) option(tables, layer.id, normalizeProjectText(layer.name));
      if (!layer.image) continue;
      const title = normalizeProjectText(layer.groups.join(" › ") || "QGIS project");
      if (!groups.has(title)) {
        const group = document.createElement("optgroup");
        group.label = title;
        select.append(group);
        groups.set(title, group);
      }
      option(groups.get(title), layer.id, normalizeProjectText(layer.name));
    }
    select.value = state.projectLayer ?? "";
    select.addEventListener("change", () => {
      state.projectLayer = select.value;
      setMode("qgis");
    });

    if (!tables.options.length) return;
    const tableDetails = $("qgis-tables");
    const preview = $("qgis-preview");
    const renderTable = () => {
      const layer = projectLayers.get(tables.value);
      const link = $("qgis-csv");
      link.href = layer.csv;
      link.download = normalizeProjectText(layer.name).replace(/[\\/:*?"<>|]/g, "_") + ".csv";
      const table = document.createElement("table");
      table.createCaption().textContent = number.format(layer.preview.length) + " rows shown out of " + number.format(layer.count);
      const header = table.createTHead().insertRow();
      for (const field of layer.fields) {
        const column = document.createElement("th");
        column.scope = "col";
        column.textContent = field;
        header.append(column);
      }
      const body = table.createTBody();
      for (const values of layer.preview) {
        const row = body.insertRow();
        for (const value of values) row.insertCell().textContent = value;
      }
      preview.replaceChildren(table);
    };
    tables.addEventListener("change", renderTable);
    tableDetails.addEventListener("toggle", () => {
      if (tableDetails.open && !preview.children.length) renderTable();
    });
  }

  function bindTrajectories() {
    const groups = new Map();
    for (const point of data.trajectories) {
      if (!groups.has(point.zone)) groups.set(point.zone, []);
      groups.get(point.zone).push(point);
    }
    const severity = $("trajectory-severity");
    const indexSelect = $("trajectory-index");
    const burned = "Brûlé selon la référence";
    const control = "Classe 2, non brûlé dans la référence";
    option(severity, burned, "All burnt classes");
    for (const [key, label] of Object.entries(classes).slice(1)) {
      option(severity, "Sévérité " + key, label);
    }
    const site = groups.get("Emprise");
    const first = site[0], last = site.at(-1);
    $("finding-note").textContent = "Mean difference on shared valid pixels, 2 February 2025 minus 13 February 2019.";
    for (const index of ["ndvi", "ndmi"]) {
      const value = document.createElement("strong");
      value.textContent = index.toUpperCase() + " " + valueText(last[index] - first[index], "", true);
      $("finding-values").append(value);
    }
    $("trajectory-legend").textContent = "Green · burnt areas　 /　 Blue · class 2 controls";
    $("trajectory-note").textContent = "13 February 2019 to 2 February 2025. Class 2 is mapped as unburnt in the reference. This does not rule out fire. The curves show index differences, with no confidence intervals or estimate of ecological recovery.";

    const countRows = [
      ["All burnt classes", groups.get(burned)?.[0]],
      ["Class 2 · control", groups.get(control)?.[0]],
      ["Study area", groups.get("Emprise")?.[0]],
      ...Object.entries(classes).slice(1).map(([key, label]) => [
        label + " · class " + key, groups.get("Sévérité " + key)?.[0],
      ]),
    ].filter(([, point]) => point && Number.isFinite(point.pixels_valides));
    $("trajectory-counts-data").replaceChildren(...countRows.map(([label, point]) => {
      const row = document.createElement("tr");
      for (const text of [label, number.format(point.pixels_valides)]) {
        const td = document.createElement("td");
        td.textContent = text;
        row.append(td);
      }
      return row;
    }));

    function renderTrajectory() {
      const index = indexSelect.value.toLowerCase();
      const makeSeries = (group) => {
        const rows = groups.get(group);
        return rows.map((point) => [point.annee, point[index] - rows[0][index]]);
      };
      const curves = [makeSeries(severity.value), makeSeries(control)];
      const selectedRows = groups.get(severity.value) ?? [];
      const controlRows = groups.get(control) ?? [];
      const selectedPixels = selectedRows[0]?.pixels_valides;
      const controlPixels = controlRows[0]?.pixels_valides;
      $("trajectory-support").textContent = "Sample size · " +
        (Number.isFinite(selectedPixels) ? number.format(selectedPixels) + " valid pixels in selected areas" : "selected sample size unavailable") +
        " · " + (Number.isFinite(controlPixels) ? number.format(controlPixels) + " valid pixels in class 2 controls" : "control sample size unavailable") + ".";
      const {ctx: graph, w, h} = setupCanvas(trajectoryChart);
      if (w < 75 || h < 55) return;
      const values = curves.flatMap((curve) => curve.map(([, value]) => value));
      const step = .1;
      const min = Math.floor((Math.min(...values, -.05) - .01) / step) * step;
      const max = Math.ceil((Math.max(...values, .05) + .01) / step) * step;
      const xAt = (year) => 45 + (w - 68) * (year - 2019) / 6;
      const yAt = (value) => h - 28 - (h - 46) * (value - min) / (max - min);
      graph.clearRect(0, 0, w, h);
      graph.font = "12px Segoe UI, Arial";
      graph.fillStyle = "#46584b";
      graph.textAlign = "right";
      for (let value = min; value <= max + .001; value += step) {
        const y = yAt(value);
        graph.strokeStyle = Math.abs(value) < .001 ? "#8a978a" : "#dee4d8";
        graph.beginPath();
        graph.moveTo(45, y);
        graph.lineTo(w - 23, y);
        graph.stroke();
        graph.fillText(decimal.format(Math.round(value * 10) / 10), 39, y + 4);
      }
      graph.textAlign = "center";
      for (const year of [2019, 2021, 2023, 2025]) graph.fillText(year, xAt(year), h - 7);
      for (const [i, curve] of curves.entries()) {
        graph.strokeStyle = ["#306648", "#2f7299"][i];
        graph.lineWidth = 2.5;
        graph.beginPath();
        curve.forEach(([year, value], date) => {
          if (date === 0) graph.moveTo(xAt(year), yAt(value));
          else graph.lineTo(xAt(year), yAt(value));
        });
        graph.stroke();
      }
      trajectoryChart.setAttribute("aria-label", "Change in " + indexSelect.value + " from 13 February 2019 to 2 February 2025 on shared pixels");
      $("trajectory-data").replaceChildren(...curves[0].map(([year, value], i) => {
        const row = document.createElement("tr");
        for (const text of [year, valueText(value, "", true), valueText(curves[1][i][1], "", true)]) {
          const td = document.createElement("td");
          td.textContent = text;
          row.append(td);
        }
        return row;
      }));
    }
    severity.addEventListener("change", renderTrajectory);
    indexSelect.addEventListener("change", renderTrajectory);
    new ResizeObserver(renderTrajectory).observe($("trajectory-wrap"));
    renderTrajectory();
  }

  function bindCompareLayer() {
    const select = $("compare-layer");
    const label = select.closest("label");
    const notice = $("index-unavailable");
    const available = ["NDVI", "NDMI"].filter((index) =>
      indexStops(index).length > 0 && Object.keys(indexDates).some((day) => indexEntry(day, index)));
    for (const item of select.options) {
      if (item.value !== "photo") item.disabled = !available.includes(item.value);
    }
    if (!available.length) {
      state.compareIndex = "photo";
      select.value = "photo";
      label.hidden = true;
      notice.hidden = false;
      return;
    }
    notice.hidden = true;
    if (state.compareIndex !== "photo" && !available.includes(state.compareIndex)) state.compareIndex = "photo";
    select.value = state.compareIndex;
    select.addEventListener("change", () => {
      state.compareIndex = select.value;
      if (state.compareIndex !== "photo") state.index = state.compareIndex;
      syncIndexButtons();
      syncCompare();
      updateImageryStatus();
    });
  }

  function shareIndexParam() {
    if (state.mode === "compare") return state.compareIndex;
    if (state.mode === "recovery") return state.recoveryIndex;
    return state.index;
  }

  function buildShareUrl() {
    const url = new URL(window.location.href);
    url.search = "";
    url.searchParams.set("mode", state.mode);
    url.searchParams.set("left", state.left);
    url.searchParams.set("right", state.right);
    url.searchParams.set("index", shareIndexParam());
    url.searchParams.set("period", state.change);
    if (state.selected) url.searchParams.set("cell", state.selected.id);
    url.hash = window.location.hash;
    return url.toString();
  }

  function restoreFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get("mode");
    if (mode && Object.prototype.hasOwnProperty.call(headers, mode)) {
      state.mode = mode;
    }
    const left = params.get("left");
    const right = params.get("right");
    if (photos.has(left)) state.left = left;
    if (photos.has(right)) state.right = right;
    const index = params.get("index");
    if (state.mode === "compare" && ["photo", "NDVI", "NDMI"].includes(index)) {
      state.compareIndex = index;
      if (index !== "photo") state.index = index;
    } else if (state.mode === "recovery" && ["both", "NDVI", "NDMI"].includes(index)) {
      state.recoveryIndex = index;
      if (index !== "both") state.index = index;
    } else if (["NDVI", "NDMI"].includes(index)) {
      state.index = index;
    }
    const period = params.get("period");
    if (changes.has(period)) state.change = period;
    const cell = params.get("cell");
    if (cells.has(cell)) state.selected = cells.get(cell);
  }

  function selectShareLink() {
    const input = $("share-url");
    input.focus();
    input.select();
  }

  function refreshSharePanel() {
    const panel = $("share-panel");
    if (panel && !panel.hidden) $("share-url").value = buildShareUrl();
  }

  async function copyShare() {
    const input = $("share-url");
    const status = $("share-status");
    const panel = $("share-panel");
    if (!input.value) input.value = buildShareUrl();
    panel.hidden = false;
    let copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(input.value);
        copied = true;
      } catch {
        copied = false;
      }
    }
    if (!copied) {
      selectShareLink();
      try {
        copied = typeof document.execCommand === "function" && document.execCommand("copy") === true;
      } catch {
        copied = false;
      }
    }
    status.textContent = copied
      ? "Link copied."
      : "Select the link and press Ctrl+C or Cmd+C to copy it.";
  }

  function updateTools(){
    const same=state.mode==="compare",pair=state.left+"|"+state.right;
    document.body.dataset.view=state.mode;
    $("layers").setAttribute("aria-pressed",String(!same && state.mode!=="recovery"));
    $("layer-grid").checked=state.grid;
    $("pairs").value=[...$("pairs").options].some(o=>o.value===pair)?pair:"";
    const reference=pair==="2019-11-21|2020-01-30";
    for(const [side,name] of [["left",reference?"Before the fire":"Left scene"],["right",reference?"After the fire":"Right scene"]]){
      const kicker=$(side+"-kicker");kicker.textContent=name;
      kicker.parentElement.hidden=!same;
      $(side+"-date").title=compareInfo(state[side]);
    }
    for(const b of document.querySelectorAll("[data-media]")){
      b.setAttribute("aria-pressed",String(b.dataset.media===state.compareIndex));
      b.disabled=[...$("compare-layer").options].find(o=>o.value===b.dataset.media).disabled;
    }
    $("guide").textContent=same?(state.compareIndex==="photo"?"Drag to compare. Tap the map to inspect a cell.":state.compareIndex==="NDVI"?"NDVI tracks greenness. Both images use the same unitless scale.":"NDMI responds to canopy moisture. Both images use the same unitless scale."):
      state.mode==="recovery"?changeFormula(changes.get(state.change))+" · unitless changes":
      state.mode==="coverage"?"28 Jan 2026 · "+valueText(data.coverage.valid,"%")+" of the study area has valid indices.":$("view-subtitle").textContent;
    if(same)canvas.setAttribute("aria-label","Comparison of "+compareInfo(state.left)+" and "+compareInfo(state.right));
  }
  function evidence(cell,period,entries){
    const special=state.mode==="coverage",compare=state.mode==="compare";
    const marks=special?["Observed","NDVI","NDMI"]:["NDVI · Greenness","NDMI · Moisture","Dominant severity","Burnt share¹"];
    $("refline").textContent=special?"Valid pixels · 28 January 2026":"Index change · "+period;
    for(const [i,tile] of [...$("metrics").children].entries()){
      const sm=tile.querySelector("small");sm.title=sm.textContent;sm.textContent=marks[i];tile.classList.toggle("secondary",!special&&i>=2);
    }
    $("metrics").classList.toggle("partial",special);
    $("metrics-context").textContent=special?"A dash marks missing data. The time series ends in 2025.":(compare?"These summer changes are independent of the image pair. ":"")+"¹ Among pixels classified by Victoria.";
    $("cell-support").textContent=special?"Partial scene, separate from the 2019–2025 series.":"Shared area · "+valueText(cell.values.surface_observee_ha," ha")+" ("+valueText(cell.values.part_valide_pct,"%")+" of this cell).";
    const tag=special?"28 Jan 2026":(compare||state.change==="ecart-2025"?"2025 − 2019":state.change==="perte-2020"?"2019 − 2020":"2025 − 2020");
    const a=entries[special?1:0][0],b=entries[special?2:1][0];
    const summary=$("summary");summary.replaceChildren();
    for(const [label,val] of [["Cell · 1 km",cell.id],[special?"NDVI":"Δ NDVI",a],[special?"NDMI":"Δ NDMI",b],["Cell stats",tag]]){
      const t=document.createElement("span"),k=document.createElement("small"),v=document.createElement("b");k.textContent=label;v.textContent=val;t.append(k,v);summary.append(t);
    }
    $("proof").setAttribute("aria-label","Cell "+cell.id+", "+tag+", NDVI "+a+", NDMI "+b+". View statistics.");
    $("proof").dataset.cell=cell.id;updateTools();
  }
  function show(id){
    const d=$(id),body=d.querySelector(".dbody");
    if(id==="stats"){
      $("rail").style.minHeight=$("rail").offsetHeight+"px";
      body.append(document.querySelector(".feature-card"));
    }
    if(id==="key"){
      $("keyhome").style.minHeight=$("keyhome").offsetHeight+"px";
      body.append($("keycontent"));
    }
    d.showModal();d.scrollTop=0;d.querySelector(".close").focus({preventScroll:true});
  }
  function hide(d){
    if(d.id==="stats"){
      $("rail").append(document.querySelector(".feature-card"));
      $("rail").style.minHeight="";
    }
    if(d.id==="key"){
      $("keyhome").append($("keycontent"));$("keyhome").style.minHeight="";
    }
    d.close();
  }
  document.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>show(b.dataset.open));
  document.querySelectorAll("dialog").forEach(d=>{
    d.querySelector(".close").onclick=()=>hide(d);
    d.oncancel=e=>{e.preventDefault();hide(d)};
    d.addEventListener("click",e=>{if(e.target===d || e.target.closest("a[href^='#']")||e.target.closest("button[data-view]"))hide(d);});
  });
  $("locate").onclick=()=>{
    if($("stats").open)hide($("stats"));
    state.zoom=3;state.x=state.y=0;
    const p=panels()[0],[s,x,y]=viewTransform(p),box=state.selected.box;
    state.x=p.x+p.w/2-(box[0]+box[2])/2*s-x+p.w*.10;state.y=p.y+p.h/2-(box[1]+box[3])/2*s-y;
    queueMap();
  };
  $("layer-grid").onchange=()=>{$("grid-toggle").click();};
  $("grid-toggle").addEventListener("change",()=>{$("layer-grid").checked=$("grid-toggle").checked});
  $("coastal").onchange=()=>{updateTools();queueMap()};
  $("pairs").onchange=()=>{
    const [l,r]=$("pairs").value.split("|");if(!photos.has(l)||!photos.has(r))return;
    state.left=$("left-date").value=l;state.right=$("right-date").value=r;
    state.zoom=1;state.x=state.y=0;state.split=.5;syncCompare();
  };
  for(const b of document.querySelectorAll("[data-media]"))b.onclick=()=>{
    $("compare-layer").value=b.dataset.media;$("compare-layer").dispatchEvent(new Event("change"));renderGraph();
  };
  $("localhint").hidden=location.protocol!=="file:";

  // file: downloads need a same-origin Blob in Chromium. Load only on request.
  if(location.protocol==="file:"){
    const pending=new Map();
    window.reportImage=(key,b64)=>{
      const item=pending.get(key);if(!item)return;
      const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));
      const link=document.createElement("a");
      link.download=key+".png";link.href=URL.createObjectURL(new Blob([bytes],{type:"image/png"}));
      document.body.append(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),30000);
      item.remove();pending.delete(key);
    };
    for(const a of document.querySelectorAll("#exports a[download]"))a.addEventListener("click",event=>{
      event.preventDefault();
      const key=a.download.slice(0,-4);if(pending.has(key))return;
      const script=document.createElement("script");script.src="assets/offline/"+key+".js";
      script.onerror=()=>{pending.delete(key);script.remove();a.insertAdjacentText("afterend","Offline data unavailable. Find "+key+".png in the assets folder.")};
      pending.set(key,script);document.head.append(script);
    });
  }
  bindTrajectories();
  restoreFromUrl();
  bindCompareLayer();

  for (const item of data.photos) {
    option($("left-date"), item.date, compareLabel(item.date));
    option($("right-date"), item.date, compareLabel(item.date));
  }
  $("left-date").value = state.left;
  $("right-date").value = state.right;
  for (const item of data.changes) option($("change"), item.key, changeLabel(item));
  $("change").value = state.change;
  for (const cell of cells.keys()) option($("cell-select"), cell, cell);

  for (const example of data.examples) option($("sector-select"), example.cell, ["High NDVI gain","Low NDVI gain","Comparison site"][example.order-1]);
  $("sector-select").addEventListener("change", (event) => {
    const sector = cells.get(event.target.value);
    if (!sector) {
      $("sector-note").hidden = true;
      return;
    }
    state.change = "ecart-2025";
    $("change").value = state.change;
    setMode("recovery");
    state.zoom = 2.8;
    state.x = state.y = 0;
    const panel = panels()[0];
    const [scale, ox, oy] = viewTransform(panel);
    const [x0, y0, x1, y1] = sector.box;
    state.x = panel.x + panel.w / 2 - ((x0 + x1) / 2 * scale + ox);
    state.y = panel.y + panel.h / 2 - ((y0 + y1) / 2 * scale + oy);
    setSelected(sector);
  });
  $("hydro-toggle").addEventListener("change", (event) => {
    state.hydro = event.target.checked;
    setLegend();
    updateImageryStatus();
    queueMap();
  });

  $("cell-select").addEventListener("change", (event) => setSelected(cells.get(event.target.value), true));
  $("left-date").addEventListener("change", (event) => { state.left = event.target.value; syncCompare(); });
  $("right-date").addEventListener("change", (event) => { state.right = event.target.value; syncCompare(); });
  $("change").addEventListener("change", (event) => setChange(event.target.value));
  $("recovery-index").addEventListener("change", (event) => {
    state.recoveryIndex = event.target.value;
    if (state.recoveryIndex !== "both") state.index = state.recoveryIndex;
    syncIndexButtons();
    setMode("recovery");
  });
  document.querySelectorAll("[data-change]").forEach((button) => button.addEventListener("click", () => setChange(button.dataset.change)));
  document.querySelectorAll("[data-preset]").forEach((button) => button.addEventListener("click", () => {
    const [left, right] = button.dataset.preset.split("|");
    if (!photos.has(left) || !photos.has(right)) return;
    state.left = left;
    state.right = right;
    $("left-date").value = left;
    $("right-date").value = right;
    state.zoom = 1;
    state.x = state.y = 0;
    if (state.mode !== "compare") setMode("compare");
    else { syncCompare(); setSelected(state.selected); }
  }));
  $("grid-toggle").addEventListener("change", (event) => { state.grid = event.target.checked; queueMap(); });
  $("day").max = days.length - 1;
  $("day").addEventListener("input", (event) => {
    stopPlay();
    state.day = +event.target.value;
    syncDay();
  });
  $("play").addEventListener("click", () => {
    if (state.play !== null) { stopPlay(); return; }
    if (state.day >= days.length - 1) { state.day = 0; syncDay(); }
    $("play").textContent = "Pause";
    $("play").setAttribute("aria-pressed", "true");
    state.play = window.setInterval(() => {
      state.day += 1;
      syncDay();
      if (state.day >= days.length - 1) stopPlay();
    }, 310);
  });
  document.querySelectorAll("button[data-view]").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.view === "qgis") enterQgis();
    else setMode(b.dataset.view);
  }));
  document.querySelectorAll("[data-index]").forEach((b) => b.addEventListener("click", () => {
    state.index = b.dataset.index;
    syncIndexButtons();
    if (state.mode === "recovery" && state.recoveryIndex !== "both") {
      state.recoveryIndex = state.index;
      $("recovery-index").value = state.recoveryIndex;
      setMode("recovery");
    } else {
      renderGraph();
    }
  }));
  $("plus").addEventListener("click", () => zoom(1.42));
  $("minus").addEventListener("click", () => zoom(1 / 1.42));
  $("share").addEventListener("click", () => {
    $("share-url").value = buildShareUrl();$("share-panel").hidden=false;show("linkdialog");
    copyShare();
  });
  $("share-copy").addEventListener("click", copyShare);
  $("reset").addEventListener("click", () => {
    state.zoom = 1;
    state.x = state.y = 0;
    queueMap();
  });
  $("divider").addEventListener("pointerdown", (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
  });
  $("divider").addEventListener("pointermove", (event) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const rect = map.getBoundingClientRect();
    state.split = Math.max(.05, Math.min(.95, (event.clientX - rect.left) / rect.width));
    moveDivider();
  });
  $("divider").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") state.split = .05;
    else if (event.key === "End") state.split = .95;
    else state.split = Math.max(.05, Math.min(.95, state.split + (event.key === "ArrowLeft" ? -.03 : .03)));
    moveDivider();
  });

  function relative(event) {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  }

  canvas.addEventListener("wheel", (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    zoom(event.deltaY < 0 ? 1.22 : 1 / 1.22, ...relative(event));
  }, { passive: false });
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    const [x, y] = relative(event);
    state.drag = { x, y, startX: state.x, startY: state.y, moved: false };
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener("pointermove", (event) => {
    const [x, y] = relative(event);
    if (state.drag && (state.drag.moved || Math.hypot(x - state.drag.x, y - state.drag.y) > 5)) {
      state.drag.moved = true;
      if (state.zoom > 1) {
        state.x = state.drag.startX + x - state.drag.x;
        state.y = state.drag.startY + y - state.drag.y;
        canvas.classList.add("dragging");
      }
      $("tooltip").hidden = true;
      state.hover = null;
      queueMap();
      return;
    }
    const hit = cellAt(x, y);
    if (state.hover !== hit) { state.hover = hit; queueMap(); }
    const tip = $("tooltip");
    tip.hidden = !hit || event.pointerType !== "mouse";
    if (!tip.hidden) {
      tip.textContent = "Cell " + hit.id;
      tip.style.left = Math.min(map.clientWidth - 106, x) + "px";
      tip.style.top = Math.min(map.clientHeight - 30, y) + "px";
    }
  });
  canvas.addEventListener("pointerup", (event) => {
    if (state.drag && !state.drag.moved) {
      const cell=cellAt(...relative(event));if(cell){setSelected(cell);$("proof").classList.remove("pulse");void $("proof").offsetHeight;$("proof").classList.add("pulse");}
    }
    state.drag = null;
    canvas.classList.remove("dragging");
  });
  canvas.addEventListener("pointercancel", () => {
    state.drag = null;
    canvas.classList.remove("dragging");
  });
  canvas.addEventListener("pointerleave", () => {
    state.hover = null;
    $("tooltip").hidden = true;
    queueMap();
  });
  canvas.addEventListener("keydown", (event) => {
    if (event.key === "+" || event.key === "=") {
      event.preventDefault();
      zoom(1.42);
    } else if (event.key === "-" || event.key === "_") {
      event.preventDefault();
      zoom(1 / 1.42);
    } else if (event.key === "Home") {
      event.preventDefault();
      state.zoom = 1;
      state.x = state.y = 0;
      queueMap();
    } else if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key) && state.zoom > 1) {
      event.preventDefault();
      const step = 42;
      if (event.key === "ArrowLeft") state.x += step;
      if (event.key === "ArrowRight") state.x -= step;
      if (event.key === "ArrowUp") state.y += step;
      if (event.key === "ArrowDown") state.y -= step;
      queueMap();
    }
  });

  const rain = $("rain");
  const rainMax = Math.max(...data.rainfall.map((x) => x.pluie_mm_commune));
  for (const month of data.rainfall) {
    const row = document.createElement("div"), bar = document.createElement("b"), label = document.createElement("span"),
      mm = document.createElement("output");
    row.className = "rainbar";
    label.textContent = month.annee;
    bar.style.width = month.pluie_mm_commune / rainMax * 100 + "%";
    bar.setAttribute("aria-hidden", "true");
    mm.textContent = decimal.format(month.pluie_mm_commune);
    row.append(label, bar, mm);
    rain.append(row);
  }

  if(state.mode==="compare")activeImageSources().forEach(loadImage);
  new ResizeObserver(() => queueMap()).observe(map);
  new ResizeObserver(() => renderGraph()).observe($("graph-wrap"));
  syncIndexButtons();
  if (state.mode === "qgis") enterQgis();
  else {
    setMode(state.mode);
  }
})();