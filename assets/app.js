(() => {
  "use strict";

  const data = window.MALLACOOTA;
  const $ = (id) => document.getElementById(id);
  const map = $("map"), canvas = $("map-canvas"), chart = $("graph"), ctx = canvas.getContext("2d");
  const trajectoryChart = $("trajectory-graph");
  const days = data.firms.daily;
  const project = window.UPPER_YARRA;
  const projectLayers = new Map((project?.layers ?? []).map((layer) => [layer.id, layer]));
  const cells = new Map(data.cells.map(([id, values, polygons]) => [id, {
    id, values, path: polygonPath(polygons), box: bounds(polygons),
  }]));
  const dayFormat = new Intl.DateTimeFormat("fr-FR", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
  const number = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });
  const classes = {2:"Non brûlé",3:"Faible",4:"Moyenne",5:"Forte",6:"Canopée brûlée"};
  const displayDate = (day) => dayFormat.format(new Date(day + "T00:00:00Z"));
  const photos = new Map(data.photos.map((p) => [p.date, p]));
  const changes = new Map(data.changes.map((p) => [p.key, p]));
  const initDay = Math.max(0, days.findIndex(([day]) => day === "2020-01-04"));
  const state = {
    mode: "recovery", index: "NDVI", left: "2019-11-21", right: "2020-01-30", split: .5,
    selected: cells.get(data.default), hover: null, grid: $("grid-toggle").checked, hydro: false, change: "ecart-2025",
    zoom: 1, x: 0, y: 0, day: initDay, play: null, frame: false, drag: null,
    projectLayer: [...projectLayers.values()].find((layer) => layer.image)?.id,
  };
  const layers = {};
  const outline = polygonPath(data.zone_etude);
  const burn = polygonPath(data.perimetre_snowy_complex);
  const cellGrid = new Path2D();
  for (const c of cells.values()) cellGrid.addPath(c.path);

  const images = [data.hill, data.severity, data.slope, data.vegetation.img, data.water, data.coverage.image,
    ...data.photos.map((x) => x.img), ...data.changes.flatMap((x) => Object.values(x.images))];
  function loadImage(src) {
    if (!src || layers[src]) return;
    const image = new Image();
    image.addEventListener("load", queueMap);
    image.addEventListener("error", queueMap);
    layers[src] = image;
    image.src = src;
  }
  for (const src of images) loadImage(src);

  const headers = {
    severity: ["Sévérité du feu", "Classes officielles du Victoria · saison 2019–2020"],
    compare: ["Comparer deux acquisitions", "Fais glisser la séparation pour comparer les images Sentinel‑2 en couleurs naturelles."],
    recovery: ["Écart au niveau de 2019", ""],
    relief: ["Relief et pentes", "Pente en degrés · modèle de terrain Vicmap"],
    vegetation: ["Végétation écologique", "Groupes de végétation indigène du Victoria · données EVC modélisées en 2005"],
    fire: ["Chronologie des détections", "Suomi NPP · une journée UTC à la fois"],
    coverage: ["Où le satellite a-t-il observé en 2026 ?", "Sentinel‑2 · 28 janvier 2026 · tuile T56HKD"],
    qgis: ["Couches du projet QGIS", ""],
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
    const fit = Math.min((w - 24) / (data.width + context), (h - 18) / (data.height + context));
    const scale = state.zoom * Math.max(fit, .001);
    return [scale, x + (w - data.width * scale) / 2 + state.x, y + (h - data.height * scale) / 2 + state.y];
  }

  function image(src, opacity = 1, rect = [0, 0, data.width, data.height]) {
    loadImage(src);
    const current = layers[src];
    if (current?.complete && current.naturalWidth > 0) {
      ctx.globalAlpha = opacity;
      ctx.drawImage(current, ...rect);
      ctx.globalAlpha = 1;
    }
  }

  function drawProjectLayer() {
    const layer = projectLayers.get(state.projectLayer);
    image(data.hill, .6);
    if (!layer?.image) return;
    const [x0, y0, x1, y1] = project.extent;
    const xScale = data.width / data.worldWidth;
    const yScale = data.height / 46720;
    image(layer.image, 1, [(x0 - 707420) * xScale, (5866020 - y1) * yScale,
      (x1 - x0) * xScale, (y1 - y0) * yScale]);
    const source = layers[layer.image];
    $("map-note").textContent = !source.complete ? "Chargement de la couche…" :
      source.naturalWidth ? layer.groups.join(" › ") : "Impossible de charger la couche.";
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
    ctx.strokeStyle = "#304734";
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
      ctx.strokeStyle = "#fffaf1";
      ctx.lineWidth = 1.45 / scale;
      ctx.stroke(state.selected.path);
    }
    for (const [name, x, y] of data.labels) {
      ctx.beginPath();
      ctx.fillStyle = "#303f37";
      ctx.arc(x, y, 2.2 / scale, 0, 2 * Math.PI);
      ctx.fill();
      ctx.font = "700 " + (13 / scale) + "px Segoe UI, Arial";
      ctx.lineWidth = 3 / scale;
      ctx.strokeStyle = "#fffbecd9";
      ctx.strokeText(name, x + 6 / scale, y + 5 / scale);
      ctx.fillText(name, x + 6 / scale, y + 5 / scale);
    }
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
    const dual = state.mode === "recovery";
    map.classList.toggle("stacked", dual && map.clientWidth < 560);
    const { w, h } = setupCanvas(canvas);
    const [scale, ox, oy] = viewTransform();
    if (w < 1 || h < 1) return;
    ctx.fillStyle = "#e4e8da";
    ctx.fillRect(0, 0, w, h);
    if (dual) {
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
      withClip(scale, ox, oy, 0, split, () => { hatchedArea(); image(photos.get(state.left)?.img); });
      withClip(scale, ox, oy, split, w, () => { hatchedArea(); image(photos.get(state.right)?.img); });
    }
    if (!dual) {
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
  }

  function queueMap() {
    if (state.frame) return;
    state.frame = true;
    window.requestAnimationFrame(renderMap);
  }

  function legend(items) {
    const entries = state.hydro ? [...items, ["Cours d’eau et plans d’eau", "#2f7299"]] : items;
    $("legend").replaceChildren(...entries.map(([name, color, css]) => {
      const span = document.createElement("span");
      const swatch = document.createElement("i");
      if (css) swatch.className = css;
      if (color) swatch.style.background = color;
      swatch.setAttribute("aria-hidden", "true");
      span.append(swatch, name);
      return span;
    }));
  }

  function setLegend() {
    const missing = ["Sans observation", null, "hatch"];
    const item = changes.get(state.change);
    switch (state.mode) {
      case "severity":
        legend([
          ["Non classé", "#656b6e"], ["Non brûlé", "#a7ba9c"], ["Faible", "#ead897"], ["Moyenne", "#edaa61"],
          ["Forte", "#d67749"], ["Très forte", "#992d3b"], ["Périmètre", null, "line"], missing,
        ]);
        break;
      case "recovery": {
        const limit = item.limit;
        const extrema = [-limit, -limit / 2, 0, limit / 2, limit];
        legend([...extrema.map((extent, i) => [
          (i === 0 ? "≤ " : i === 4 ? "≥ " : "") + valueText(extent, "", true), item.colors[i],
        ]), ["Hors support commun", null, "hatch"]]);
        break;
      }
      case "coverage":
        legend([["Hors tuile", null, "hatch"], ["Tuile · observation invalide", data.coverage.colors[1]],
          ["Tuile · indices valides", data.coverage.colors[2]]]);
        break;
      case "relief":
        legend([["0°", "#f2eddb"], ["5°", "#d3c79e"], ["15°", "#929670"], ["25°", "#525e4c"], ["40° et plus", "#3b4a40"], missing]);
        break;
      case "vegetation":
        legend([...data.vegetation.legend, ["En dehors des classes EVC", null, "hatch"]]);
        break;
      case "fire":
        legend([["Détection thermique", null, "firepoint"], ["Périmètre", null, "line"]]);
        break;
      case "qgis":
        legend(projectLayers.get(state.projectLayer)?.legend ?? []);
        break;
      default:
        legend([missing, ["Limite de l’emprise", null, "line"]]);
    }
  }

  function compareLabel(day) {
    return displayDate(day) + (photos.get(day)?.partiel ? " · tuile partielle" : "");
  }

  function syncCompare() {
    const split = Math.round(state.split * 100);
    $("divider").style.left = split + "%";
    $("divider").setAttribute("aria-valuenow", String(split));
    $("left-label").textContent = compareLabel(state.left);
    $("right-label").textContent = compareLabel(state.right);
    queueMap();
  }

  function syncDay() {
    const [day, contextCount, inArea] = days[state.day];
    $("day").value = state.day;
    $("day").setAttribute("aria-valuetext", displayDate(day));
    $("day-label").textContent = displayDate(day);
    $("view-subtitle").textContent = number.format(inArea) + " détections dans l’emprise · " +
      number.format(contextCount) + " dans le secteur élargi de 10 km · UTC";
    queueMap();
  }

  function stopPlay() {
    if (state.play !== null) window.clearInterval(state.play);
    state.play = null;
    $("play").textContent = "Lire";
    $("play").setAttribute("aria-pressed", "false");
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
    $("options").hidden = !(isCompare || isFire || isRecovery || isQgis);
    $("qgis-controls").hidden = !isQgis;
    $("compare-controls").hidden = $("divider").hidden = $("left-label").hidden = $("right-label").hidden = !isCompare;
    $("fire-controls").hidden = !isFire;
    $("recovery-controls").hidden = !isRecovery;
    $("paired-labels").hidden = !isRecovery;
    map.classList.toggle("dual", isRecovery);
    map.classList.toggle("stacked", isRecovery && map.clientWidth < 560);
    document.querySelectorAll("[data-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === mode)));
    $("view-title").textContent = headers[mode][0];
    $("view-subtitle").textContent = headers[mode][1];
    const mapNote = $("map-note");
    mapNote.hidden = !isRecovery && mode !== "coverage" && !isQgis;
    if (isQgis) {
      const layer = projectLayers.get(state.projectLayer);
      $("view-subtitle").textContent = layer?.name ?? "Aucune couche disponible";
      mapNote.textContent = "";
    }
    if (isRecovery) {
      const change = changes.get(state.change);
      $("view-title").textContent = change.label;
      $("view-subtitle").textContent = change.formula + " · " + number.format(change.hectares) + " ha observés";
      mapNote.textContent = "Même grille de pixels valides pour les deux indices et les sept étés. " + (
        state.change === "perte-2020" ? "Les valeurs positives indiquent une baisse de l’indice en 2020." :
          "Les valeurs négatives indiquent un indice plus bas à la date finale."
      );
    }
    if (mode === "coverage") {
      mapNote.textContent = "La tuile couvre " + valueText(data.coverage.tile, " %") +
        " de l’emprise. Les trois indices sont valides sur " + valueText(data.coverage.valid, " %") +
        " de l’emprise, soit environ " + number.format(data.coverage.hectares) +
        " ha. Cette observation est séparée de la trajectoire 2019–2025.";
    }
    canvas.setAttribute("aria-label", isRecovery ? "Cartes synchronisées de l’écart NDVI et NDMI, même emprise" : "Carte " + $("view-title").textContent);
    if (isCompare) syncCompare();
    if (isFire) syncDay(); else stopPlay();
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
    $("sector-note").textContent = example?.description ?? "";
    $("sector-note").hidden = !example;
    const dataCell = cell.values;
    const statistic = {
      "ecart-2025": ["ecart_25_19", "2025 − 2019"],
      "perte-2020": ["perte_19_20", "2019 − 2020"],
      "reprise-2025": ["gain_20_25", "2025 − 2020"],
    }[state.change];
    const [field, period] = state.mode === "recovery" ? statistic : ["ecart_25_19", "2025 − 2019"];
    const year2026 = data.series[cell.id]?.find((row) => row[0] === 2026);
    const entries = state.mode === "coverage" ? [
      [valueText(year2026?.[4], " %"), "Part de la maille observée en 2026"],
      [valueText(year2026?.[2]), "NDVI 2026 sur pixels valides"],
      [valueText(year2026?.[3]), "NDMI 2026 sur pixels valides"],
    ] : [
      [valueText(dataCell["ndvi_" + field], "", true), "NDVI · " + period],
      [valueText(dataCell["ndmi_" + field], "", true), "NDMI · " + period],
      [classes[dataCell.severite_dom] ?? dataCell.severite_dom ?? "-", "Sévérité dominante · référence"],
      [valueText(dataCell.part_brulee_pct, " %"), "Part brûlée parmi les pixels classés"],
    ];
    $("cell-support").textContent = state.mode === "coverage" ?
      "Série partielle. Les valeurs de 2026 décrivent uniquement les pixels valides à cette date." :
      "Support commun · " + valueText(dataCell.surface_observee_ha, " ha") + " observés sur la maille (" +
      valueText(dataCell.part_valide_pct, " %") + ").";
    $("metrics").replaceChildren(...entries.map(([value, label]) => {
      const tile = document.createElement("div");
      tile.className = "metric";
      const text = document.createElement("strong"), hint = document.createElement("small");
      text.textContent = value;
      hint.textContent = label;
      tile.append(text, hint);
      return tile;
    }));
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
    gc.font = "10px Segoe UI, Arial";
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
    for (const year of [2019, 2021, 2023, 2025]) gc.fillText(year, xAt(year), bottom + 16);
    gc.strokeStyle = "#306648";
    gc.lineWidth = 1.8;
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
      gc.fillStyle = "#306648";
      gc.fill();
      gc.stroke();
    }
    if (!pointCount) {
      gc.fillStyle = "#34463b";
      gc.fillText("Série comparable indisponible", (left + right) / 2, (top + bottom) / 2);
    }
    $("graph-note").textContent = pointCount ?
      "Acquisitions de janvier ou février, sur les mêmes pixels valides de 2019 à 2025." :
      "Cette maille ne dispose pas de pixels valides communs aux sept étés.";
    chart.setAttribute("aria-label", "Courbe " + state.index + " de la maille " + cell.id);
    $("series-data").replaceChildren(...rows.map((row) => {
      const tr = document.createElement("tr");
      for (const text of [row[0], valueText(row[useIndex]), valueText(row[6])]) {
        const td = document.createElement("td");
        td.textContent = text;
        tr.append(td);
      }
      return tr;
    }));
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

  function bindProjectLayers() {
    const select = $("qgis-layer");
    const tables = $("qgis-table");
    const groups = new Map();
    for (const layer of projectLayers.values()) {
      if (layer.csv) option(tables, layer.id, layer.name);
      if (!layer.image) continue;
      const title = layer.groups.join(" › ") || "Projet QGIS";
      if (!groups.has(title)) {
        const group = document.createElement("optgroup");
        group.label = title;
        select.append(group);
        groups.set(title, group);
      }
      option(groups.get(title), layer.id, layer.name);
    }
    document.querySelector('[data-view="qgis"]').disabled = !groups.size;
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
      link.download = layer.name.replace(/[\\/:*?"<>|]/g, "_") + ".csv";
      const table = document.createElement("table");
      table.createCaption().textContent = number.format(layer.preview.length) + " lignes affichées sur " + number.format(layer.count);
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
    tableDetails.hidden = false;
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
    option(severity, burned, "Toutes les classes brûlées");
    for (const [key, label] of Object.entries(classes).slice(1)) {
      option(severity, "Sévérité " + key, label);
    }
    const site = groups.get("Emprise");
    const first = site[0], last = site.at(-1);
    $("finding-note").textContent = "Écart moyen de 2019 à 2025 sur les pixels observés à chacune des sept dates.";
    for (const index of ["ndvi", "ndmi"]) {
      const value = document.createElement("strong");
      value.textContent = index.toUpperCase() + " " + valueText(last[index] - first[index], "", true);
      $("finding-values").append(value);
    }
    $("trajectory-legend").textContent = "Vert · secteurs brûlés  |  Bleu · classe 2 de la référence";
    $("trajectory-note").textContent = "Comparaison descriptive sur le support commun 2019–2025. Les témoins correspondent à la classe 2 de la carte de sévérité.";

    function renderTrajectory() {
      const index = indexSelect.value.toLowerCase();
      const makeSeries = (group) => {
        const rows = groups.get(group);
        return rows.map((point) => [point.annee, point[index] - rows[0][index]]);
      };
      const curves = [makeSeries(severity.value), makeSeries(control)];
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
      trajectoryChart.setAttribute("aria-label", "Écart de " + indexSelect.value + " par rapport à 2019");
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

  bindProjectLayers();
  bindTrajectories();

  for (const item of data.photos) {
    option($("left-date"), item.date, compareLabel(item.date));
    option($("right-date"), item.date, compareLabel(item.date));
  }
  $("left-date").value = state.left;
  $("right-date").value = state.right;
  for (const item of data.changes) option($("change"), item.key, item.label);
  $("change").value = state.change;
  for (const cell of cells.keys()) option($("cell-select"), cell, cell);

  for (const example of data.examples) option($("sector-select"), example.cell, example.name);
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
    queueMap();
  });

  $("cell-select").addEventListener("change", (event) => setSelected(cells.get(event.target.value), true));
  $("left-date").addEventListener("change", (event) => { state.left = event.target.value; syncCompare(); });
  $("right-date").addEventListener("change", (event) => { state.right = event.target.value; syncCompare(); });
  $("change").addEventListener("change", (event) => { state.change = event.target.value; setMode("recovery"); });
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
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.view)));
  document.querySelectorAll("[data-index]").forEach((b) => b.addEventListener("click", () => {
    state.index = b.dataset.index;
    document.querySelectorAll("[data-index]").forEach((item) => item.setAttribute("aria-pressed", String(item === b)));
    renderGraph();
  }));
  $("plus").addEventListener("click", () => zoom(1.42));
  $("minus").addEventListener("click", () => zoom(1 / 1.42));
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
    syncCompare();
  });
  $("divider").addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") state.split = .05;
    else if (event.key === "End") state.split = .95;
    else state.split = Math.max(.05, Math.min(.95, state.split + (event.key === "ArrowLeft" ? -.03 : .03)));
    syncCompare();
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
      tip.textContent = "Maille " + hit.id;
      tip.style.left = Math.min(map.clientWidth - 106, x) + "px";
      tip.style.top = Math.min(map.clientHeight - 30, y) + "px";
    }
  });
  canvas.addEventListener("pointerup", (event) => {
    if (state.drag && !state.drag.moved) setSelected(cellAt(...relative(event)));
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

  new ResizeObserver(() => queueMap()).observe(map);
  new ResizeObserver(() => renderGraph()).observe($("graph-wrap"));
  setMode(state.mode);
  setSelected(state.selected);
})();


