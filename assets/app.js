(() => {
  "use strict";

  const data = window.MALLACOOTA;
  const $ = (id) => document.getElementById(id);
  const map = $("map"), canvas = $("map-canvas"), chart = $("graph"), ctx = canvas.getContext("2d");
  const trajectoryChart = $("trajectory-graph");
  const days = data.firms.daily;
  let project = window.UPPER_YARRA ?? null;
  let projectLayers = new Map((project?.layers ?? []).map((layer) => [layer.id, layer]));
  let projectControlsBound = false;
  let projectCataloguePromise = null;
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
  const photos2023 = data.photos.filter((p) => p.date.startsWith("2023-"));
  const indices = window.MALLACOOTA_INDICES ?? null;
  const indexBase = "assets/indices/";
  const indexScales = indices?.scales ?? {};
  const indexDates = indices?.dates ?? {};
  const studyPixels = Number(indices?.studyPixels) || null;
  const indexDefinitions = {
    NDVI: "NDVI = (B8 − B4) / (B8 + B4) : contraste proche infrarouge / rouge, associé à la vigueur végétale.",
    NDMI: "NDMI = (B8A − B11) / (B8A + B11) : proche infrarouge étroit / infrarouge moyen, associé à l’humidité de la canopée.",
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
      label: "Perte saisonnière · février 2019 → janvier 2020",
      formula: "13 février 2019 − 30 janvier 2020",
      positive: "perte saisonnière",
      negative: "hausse",
    },
    "reprise-2025": {
      label: "Reprise depuis janvier 2020",
      formula: "2 février 2025 − 30 janvier 2020",
      positive: "reprise",
      negative: "baisse",
    },
    "ecart-2025": {
      label: "Écart à la référence de février 2019",
      formula: "2 février 2025 − 13 février 2019",
      positive: "hausse",
      negative: "baisse",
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

  function normalizeProjectText(text) {
    return String(text ?? "")
      .replace(/Perte immédiate · novembre 2019 − janvier 2020/g, "Perte saisonnière · février 2019 − janvier 2020")
      .replace(/Perte immédiate/g, "Perte saisonnière")
      .replace(/novembre 2019 − janvier 2020/g, "février 2019 − janvier 2020");
  }

  function loadImage(src) {
    if (!src) return null;
    if (layers[src]) return layers[src];
    const image = new Image();
    image._status = "loading";
    image.addEventListener("load", () => {
      image._status = "loaded";
      updateImageryStatus();
      queueMap();
    });
    image.addEventListener("error", () => {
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
      status.textContent = state.compareIndex + " indisponible pour " +
        missingIndexDates.map(compareLabel).join(" et ") + ". Vérifiez le manifeste et les fichiers d’indices.";
      status.dataset.state = "error";
    } else if (failed.length) {
      status.hidden = false;
      status.textContent = failed.length === sources.length
        ? "Imagerie indisponible pour cette vue. La carte et les contours restent consultables ; vérifiez la présence des fichiers PNG dans assets/."
        : "Une partie de l’imagerie n’a pas pu être chargée. Les contours et les autres couches restent consultables.";
      status.dataset.state = "error";
    } else if (loading.length) {
      status.hidden = false;
      status.textContent = "Chargement de l’imagerie demandée…";
      status.dataset.state = "loading";
    } else {
      status.hidden = true;
      status.textContent = "";
      delete status.dataset.state;
    }
  }

  const headers = {
    severity: ["Sévérité du feu", "Classes officielles du Victoria · saison 2019–2020"],
    compare: ["Comparer deux acquisitions", "Couleurs naturelles, NDVI ou NDMI sur les deux mêmes dates ; faites glisser le curseur."],
    recovery: ["Écarts d’indices", "Trois périodes, deux indices et un support commun de pixels valides."],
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
    const fit = Math.min((w - 24) / (data.width + context), (h - 18) / (data.height + context));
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
        ? "Chargement du catalogue QGIS…"
        : "Catalogue QGIS indisponible ou aucune couche image disponible. Les autres vues restent accessibles.";
      return;
    }
    const [x0, y0, x1, y1] = project.extent;
    const xScale = data.width / data.worldWidth;
    const yScale = data.height / 46720;
    image(layer.image, 1, [(x0 - 707420) * xScale, (5866020 - y1) * yScale,
      (x1 - x0) * xScale, (y1 - y0) * yScale]);
    const source = layers[layer.image];
    $("map-note").textContent = source?._status === "loading" ? "Chargement de la couche…" :
      source?._status === "error" ? "Impossible de charger la couche." : normalizeProjectText(layer.groups.join(" › "));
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
    const recovery = state.mode === "recovery";
    const dual = recovery && state.recoveryIndex === "both";
    map.classList.toggle("stacked", dual && map.clientWidth < 560);
    const { w, h } = setupCanvas(canvas);
    const [scale, ox, oy] = viewTransform();
    if (w < 1 || h < 1) return;
    ctx.fillStyle = "#e4e8da";
    ctx.fillRect(0, 0, w, h);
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
    const entries = state.hydro ? [...items, ["Cours d’eau et plans d’eau", "#2f7299"]] : items;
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
    $("legend").replaceChildren(...nodes);
  }

  function setCompareLegend() {
    const transparent = ["Transparence · aucune observation valide", null, "transparent"];
    if (!indexMode()) {
      legend([
        ["Couleurs naturelles · observation Sentinel‑2", "#758e75"], transparent,
        ["Limite de l’emprise", null, "line"],
      ], "Les images sont affichées sans interpolation de valeurs. Les zones transparentes ne sont pas interprétées.");
      return;
    }
    const stops = indexStops(state.compareIndex);
    const entries = stops.map(([value, color]) => [
      Number.isFinite(Number(value)) ? valueText(Number(value)) : String(value), color,
    ]);
    entries.push(transparent);
    const left = indexValidity(indexEntry(state.left, state.compareIndex));
    const right = indexValidity(indexEntry(state.right, state.compareIndex));
    const rate = (value) => value === null ? "non fourni" : valueText(value, " %");
    legend(entries, state.compareIndex + " · même échelle pour les deux dates. " +
      (indexDefinitions[state.compareIndex] ?? "") +
      " Taux de pixels valides dans l’emprise : gauche " + rate(left) + " · droite " + rate(right) +
      (studyPixels ? " (étude : " + number.format(studyPixels) + " pixels)." : ".") +
      " Les supports peuvent différer ; le curseur compare des observations, tandis que les écarts d’indices sont calculés sur un masque commun.");
  }

  function setLegend() {
    const missing = ["Sans observation", null, "hatch"];
    const item = changes.get(state.change);
    switch (state.mode) {
      case "compare":
        setCompareLegend();
        break;
      case "severity":
        legend([
          ["Non classé", "#656b6e"], ["Non brûlé", "#a7ba9c"], ["Faible", "#ead897"], ["Moyenne", "#edaa61"],
          ["Forte", "#d67749"], ["Très forte", "#992d3b"], ["Périmètre", null, "line"], missing,
        ]);
        break;
      case "recovery": {
        const limit = item.limit;
        const copy = changeCopy[item.key];
        const extrema = [-limit, -limit / 2, 0, limit / 2, limit];
        const sign = (extent) => extent < 0 ? copy.negative : extent > 0 ? copy.positive : "stable";
        const palette = item.key === "perte-2020" ? [...item.colors].reverse() : item.colors;
        const indexNote = state.recoveryIndex === "both" ? "NDVI et NDMI" : state.recoveryIndex;
        const supportNote = item.key === "perte-2020" && supportPixels
          ? " Support commun : " + number.format(supportPixels) + " pixels valides NDVI et NDMI."
          : "";
        const convention = item.key === "perte-2020"
          ? "Convention : rouge = baisse, vert = hausse, quelle que soit la formule. La perte saisonnière est positive ; sa palette est inversée pour que la baisse apparaisse en rouge."
          : "Convention : rouge = baisse, vert = hausse, quelle que soit la formule. Les valeurs négatives sont en rouge, les positives en vert.";
        legend([...extrema.map((extent, i) => [
          (i === 0 ? "≤ " : i === 4 ? "≥ " : "") + valueText(extent, "", true) + " · " + sign(extent),
          palette[i],
        ]), ["Hors support commun", null, "hatch"]],
        indexNote + " · " + convention + supportNote);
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
        legend(projectLayers.size
          ? (projectLayers.get(state.projectLayer)?.legend ?? [])
          : [[projectCataloguePromise ? "Chargement du catalogue QGIS…" : "Catalogue QGIS indisponible", null, "hatch"]]);
        break;
      default:
        legend([missing, ["Limite de l’emprise", null, "line"]]);
    }
  }

  function compareLabel(day) {
    const rank = photos2023.findIndex((photo) => photo.date === day);
    const acquisition = rank >= 0 ? "Acquisition " + (rank + 1) + "/" + photos2023.length + " · " : "";
    return acquisition + displayDate(day) + (photos.get(day)?.partiel ? " · tuile partielle" : "");
  }

  function compareStory() {
    const pair = [state.left, state.right].join("|");
    const media = indexMode()
      ? state.compareIndex + " · même échelle pour les deux dates. Le curseur compare deux observations ; les écarts calculés utilisent un masque commun."
      : "Couleurs naturelles : le curseur compare deux observations.";
    if (pair === "2019-11-21|2020-01-30") {
      return "Impact immédiat · 21 novembre 2019 → 30 janvier 2020. " + media;
    }
    if (pair === "2019-02-13|2019-11-21") {
      return "Références 2019 · 13 février (base estivale) et 21 novembre (repère pré-feu). " + media;
    }
    if (pair === "2019-02-13|2025-02-02") {
      return "Suivi 2019–2025 · 13 février 2019 → 2 février 2025. " + media;
    }
    return "Comparaison libre de deux acquisitions. " + media;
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
      partialBadge.setAttribute("aria-label", "Acquisition partielle en janvier 2026");
    }
    if (january2026 || coverage2026) {
      warning.hidden = false;
      warning.textContent = january2026
        ? "Janvier 2026 · acquisition partielle. Les pixels hors couverture ne sont pas interprétés ; la comparaison reste indicative."
        : "Janvier 2026 · la couverture Sentinel‑2 est partielle. Les valeurs 2026 ne portent que sur les pixels valides à cette date.";
    } else {
      warning.hidden = true;
      warning.textContent = "";
    }
  }

  function compareInfo(day) {
    const label = compareLabel(day);
    if (!indexMode()) return label;
    const rate = indexValidity(indexEntry(day, state.compareIndex));
    return label + " · " + state.compareIndex + (rate === null ? " · validité non fournie" : " · " + valueText(rate, " %") + " valides");
  }

  function syncCompareNote() {
    const mapNote = $("map-note");
    if (state.mode !== "compare") return;
    mapNote.hidden = !indexMode();
    if (indexMode()) {
      mapNote.textContent = "Images d’indice affichées sur la même échelle ; les supports valides peuvent différer. " +
        "Le curseur compare des observations. Les écarts d’indices sont calculés sur un masque commun de pixels valides.";
    }
  }

  function syncCompare() {
    const split = Math.round(state.split * 100);
    $("divider").style.left = split + "%";
    $("divider").setAttribute("aria-valuenow", String(split));
    $("divider").setAttribute("aria-valuetext", "Séparation à " + split + " % entre " + compareInfo(state.left) + " et " + compareInfo(state.right));
    $("left-label").textContent = "Gauche · " + compareInfo(state.left);
    $("right-label").textContent = "Droite · " + compareInfo(state.right);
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
    document.querySelectorAll("[data-view]").forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.view === mode)));
    $("view-title").textContent = headers[mode][0];
    $("view-subtitle").textContent = headers[mode][1];
    const mapNote = $("map-note");
    mapNote.hidden = !isRecovery && mode !== "coverage" && !isQgis;
    if (isQgis) {
      const layer = projectLayers.get(state.projectLayer);
      $("view-subtitle").textContent = layer ? normalizeProjectText(layer.name) : "Aucune couche disponible";
      mapNote.textContent = "";
    }
    if (isRecovery) {
      const change = changes.get(state.change);
      $("view-title").textContent = changeLabel(change);
      $("view-subtitle").textContent = changeFormula(change) + " · " + number.format(change.hectares) + " ha observés";
      mapNote.textContent = "Même grille de pixels valides pour les deux indices et les sept étés. " + (
        state.change === "perte-2020"
          ? "Les valeurs positives indiquent une perte saisonnière entre le 13 février 2019 et le 30 janvier 2020 ; elles sont affichées en rouge." +
            (supportPixels ? " Support commun : " + number.format(supportPixels) + " pixels valides NDVI et NDMI." : "")
          : "Rouge = baisse, vert = hausse. Les valeurs négatives indiquent un indice plus bas à la date finale."
      );
    }
    if (mode === "coverage") {
      mapNote.textContent = "La tuile couvre " + valueText(data.coverage.tile, " %") +
        " de l’emprise. Les trois indices sont valides sur " + valueText(data.coverage.valid, " %") +
        " de l’emprise, soit environ " + number.format(data.coverage.hectares) +
        " ha. Cette observation est séparée de la trajectoire 2019–2025.";
    }
    canvas.setAttribute("aria-label", isRecovery
      ? (state.recoveryIndex === "both" ? "Cartes synchronisées des écarts NDVI et NDMI, même emprise" : "Carte de l’écart " + state.recoveryIndex + ", même emprise")
      : isCompare
        ? "Comparaison de " + compareLabel(state.left) + " et " + compareLabel(state.right) + (indexMode() ? " en " + state.compareIndex : " en couleurs naturelles")
        : "Carte " + $("view-title").textContent);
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
    $("sector-note").textContent = example?.description ?? "";
    $("sector-note").hidden = !example;
    const dataCell = cell.values;
    const isCompare = state.mode === "compare";
    const statistic = {
      "ecart-2025": ["ecart_25_19", "2 février 2025 − 13 février 2019"],
      "perte-2020": ["perte_19_20", "13 février 2019 − 30 janvier 2020"],
      "reprise-2025": ["gain_20_25", "2 février 2025 − 30 janvier 2020"],
    }[state.change];
    const [field, period] = isCompare
      ? ["ecart_25_19", "2 février 2025 − 13 février 2019"]
      : statistic;
    const year2026 = data.series[cell.id]?.find((row) => row[0] === 2026);
    const entries = state.mode === "coverage" ? [
      [valueText(year2026?.[4], " %"), "Part de la maille observée en 2026"],
      [valueText(year2026?.[2]), "NDVI 2026 sur pixels valides"],
      [valueText(year2026?.[3]), "NDMI 2026 sur pixels valides"],
    ] : [
      [valueText(dataCell["ndvi_" + field], "", true), (isCompare ? "Contexte NDVI · " : "NDVI · ") + period],
      [valueText(dataCell["ndmi_" + field], "", true), (isCompare ? "Contexte NDMI · " : "NDMI · ") + period],
      [classes[dataCell.severite_dom] ?? dataCell.severite_dom ?? "-", "Sévérité dominante · référence"],
      [valueText(dataCell.part_brulee_pct, " %"), "Part brûlée parmi les pixels classés"],
    ];
    $("metrics-context").textContent = state.mode === "coverage"
      ? "Valeurs 2026 calculées uniquement sur les pixels valides à cette date."
      : isCompare
        ? "Indicateurs saisonniers de contexte : ils portent sur le support commun 2019–2025 et ne décrivent pas directement la paire photographique affichée."
        : "Chaque valeur reste rattachée à son indice et au support commun indiqué sous les tuiles.";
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
    $("graph-title").textContent = state.index === "NDVI" ? "Végétation · NDVI" : "Humidité · NDMI";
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
    projectLayers = new Map((project?.layers ?? []).map((layer) => [layer.id, layer]));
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
          reject(new Error("Catalogue QGIS vide ou illisible."));
          return;
        }
        initProjectLayers();
        resolve(project);
      };
      script.onerror = () => reject(new Error("Impossible de charger assets/qgis/catalogue.js."));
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
    status.textContent = "Chargement du catalogue QGIS…";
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
      status.textContent = "Catalogue QGIS indisponible : " + error.message;
      $("map-note").hidden = false;
      $("map-note").textContent = "Catalogue QGIS indisponible. Les autres vues et la carte restent accessibles.";
      $("view-subtitle").textContent = "Catalogue QGIS indisponible";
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
      const title = normalizeProjectText(layer.groups.join(" › ") || "Projet QGIS");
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
    $("finding-note").textContent = "Écart moyen du 13 février 2019 au 2 février 2025 sur le support commun de pixels valides.";
    for (const index of ["ndvi", "ndmi"]) {
      const value = document.createElement("strong");
      value.textContent = index.toUpperCase() + " " + valueText(last[index] - first[index], "", true);
      $("finding-values").append(value);
    }
    $("trajectory-legend").textContent = "Vert · secteurs brûlés  |  Bleu · classe 2 (témoin)";
    $("trajectory-note").textContent = "Intervalle exact : 13 février 2019 → 2 février 2025. La classe 2 est non brûlée dans la référence et sert de témoin de comparaison ; elle ne prouve pas l’absence de feu. Aucun intervalle de confiance ni mesure de restauration n’est calculé.";

    const countRows = [
      ["Toutes les classes brûlées", groups.get(burned)?.[0]],
      ["Classe 2 · témoin", groups.get(control)?.[0]],
      ["Emprise d’étude", groups.get("Emprise")?.[0]],
      ...Object.entries(classes).slice(1).map(([key, label]) => [
        label + " · classe " + key, groups.get("Sévérité " + key)?.[0],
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
      $("trajectory-support").textContent = "Support du tracé : " +
        (Number.isFinite(selectedPixels) ? number.format(selectedPixels) + " pixels valides pour les secteurs sélectionnés" : "effectif non fourni pour les secteurs") +
        " · " + (Number.isFinite(controlPixels) ? number.format(controlPixels) + " pixels valides pour les témoins de classe 2" : "effectif non fourni pour les témoins") + ".";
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
      trajectoryChart.setAttribute("aria-label", "Écart de " + indexSelect.value + " entre le 13 février 2019 et le 2 février 2025, sur le support commun");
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
      ? "Lien copié."
      : "Copie automatique indisponible : le lien est sélectionné, utilisez Ctrl+C ou Cmd+C.";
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
  document.querySelectorAll("[data-view]").forEach((b) => b.addEventListener("click", () => {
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
    $("share-url").value = buildShareUrl();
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

  new ResizeObserver(() => queueMap()).observe(map);
  new ResizeObserver(() => renderGraph()).observe($("graph-wrap"));
  syncIndexButtons();
  if (state.mode === "qgis") enterQgis();
  else {
    setMode(state.mode);
    setSelected(state.selected);
  }
})();


