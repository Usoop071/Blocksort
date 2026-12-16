/* ==========================================================================
   BLOCKSORT — app logic
   Drives the bar chart, playback controls, array generation and UI state.
   ========================================================================== */

(function () {
  "use strict";

  var ALGORITHMS = window.SORT_ALGORITHMS || [];
  var ALGO_BY_ID = {};
  ALGORITHMS.forEach(function (algo) { ALGO_BY_ID[algo.id] = algo; });

  var SPEED_DELAYS = [300, 200, 140, 95, 65, 45, 28, 16, 8, 3];
  var MIN_SIZE = 5;
  var MAX_SIZE = 30;
  var MAX_VALUE = 99;
  var ROLES = ["comparing", "swapping", "writing", "pivot", "sorted"];
  var EMPTY_MARKERS = { comparing: [], swapping: [], writing: [], pivot: null, sorted: [] };

  var ICON_PLAY = '<svg class="btn-icon" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l8 5-8 5z" fill="currentColor"/></svg>';
  var ICON_PAUSE = '<svg class="btn-icon" viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1h3v10H2zM7 1h3v10H7z" fill="currentColor"/></svg>';
  var AUX_PLACEHOLDER = '<span class="aux-tag">SCRATCHPAD</span><span class="aux-hint">Held keys and helper arrays for Merge, Counting and Radix sort appear here.</span>';

  var $ = function (id) { return document.getElementById(id); };

  var els = {
    comparisonGrid: $("comparisonGrid"),
    nonComparisonGrid: $("nonComparisonGrid"),
    algoCount: $("algoCount"),
    statusChip: $("statusChip"),
    stageFamily: $("stageFamily"),
    stageAlgoName: $("stageAlgoName"),
    comparisonsOut: $("comparisonsOut"),
    movesOut: $("movesOut"),
    stepOut: $("stepOut"),
    chart: $("chart"),
    aux: $("aux"),
    narration: $("narration"),
    progress: $("progress"),
    progressFill: $("progressFill"),
    playBtn: $("playBtn"),
    playLabel: $("playLabel"),
    stepBtn: $("stepBtn"),
    resetBtn: $("resetBtn"),
    randomBtn: $("randomBtn"),
    sizeInput: $("sizeInput"),
    sizeOut: $("sizeOut"),
    speedInput: $("speedInput"),
    speedOut: $("speedOut"),
    patternBtns: Array.prototype.slice.call(document.querySelectorAll(".seg-btn[data-pattern]")),
    customForm: $("customForm"),
    customInput: $("customInput"),
    customHint: $("customHint"),
    customError: $("customError"),
    algoCategory: $("algoCategory"),
    algoGroup: $("algoGroup"),
    algoName: $("algoName"),
    algoDesc: $("algoDesc"),
    bestOut: $("bestOut"),
    avgOut: $("avgOut"),
    worstOut: $("worstOut"),
    spaceOut: $("spaceOut"),
    stablePill: $("stablePill"),
    inPlacePill: $("inPlacePill"),
    algoTip: $("algoTip"),
    lineBadge: $("lineBadge"),
    codeList: $("codeList")
  };

  var state = {
    algoId: "bubble",
    pattern: "random",
    size: 16,
    speed: 6,
    baseArray: [],
    displayArray: [],
    maxValue: 1,
    bars: [],
    frames: [],
    frameIndex: 0,
    playing: false,
    timer: null,
    runToken: 0,
    codeLines: []
  };

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */

  function currentAlgo() {
    return ALGO_BY_ID[state.algoId] || ALGORITHMS[0];
  }

  function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(array) {
    for (var i = array.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = array[i];
      array[i] = array[j];
      array[j] = tmp;
    }
    return array;
  }

  function isNonDecreasing(array) {
    for (var i = 1; i < array.length; i++) {
      if (array[i - 1] > array[i]) return false;
    }
    return true;
  }

  function ensureUnsorted(array) {
    if (!isNonDecreasing(array)) return array;
    for (var i = 1; i < array.length; i++) {
      if (array[i] !== array[0]) {
        var tmp = array[0];
        array[0] = array[i];
        array[i] = tmp;
        return array;
      }
    }
    return array;
  }

  function pad2(number) {
    return String(number).padStart(2, "0");
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  /* ------------------------------------------------------------------------
     Array generation
     ------------------------------------------------------------------------ */

  function spreadValues(n) {
    var values = [];
    for (var i = 0; i < n; i++) {
      values.push(Math.round(8 + (i * 91) / (n - 1)));
    }
    return values;
  }

  function randomArray(n) {
    var values = [];
    for (var i = 0; i < n; i++) values.push(randomInt(8, 99));
    return ensureUnsorted(values);
  }

  function nearlySortedArray(n) {
    var values = spreadValues(n);
    var swapCount = Math.max(1, Math.round(n * 0.16));
    for (var i = 0; i < swapCount; i++) {
      var at = randomInt(0, n - 2);
      var tmp = values[at];
      values[at] = values[at + 1];
      values[at + 1] = tmp;
    }
    return ensureUnsorted(values);
  }

  function reversedArray(n) {
    return spreadValues(n).reverse();
  }

  function fewUniqueArray(n) {
    var palette = [
      randomInt(8, 18),
      randomInt(32, 44),
      randomInt(58, 70),
      randomInt(82, 95)
    ];
    var values = [];
    for (var i = 0; i < n; i++) values.push(palette[i % palette.length]);
    shuffle(values);
    return ensureUnsorted(values);
  }

  function generateArray(pattern, n) {
    switch (pattern) {
      case "nearly": return nearlySortedArray(n);
      case "reversed": return reversedArray(n);
      case "few": return fewUniqueArray(n);
      default: return randomArray(n);
    }
  }

  /* ------------------------------------------------------------------------
     Building the algorithm picker and details
     ------------------------------------------------------------------------ */

  function algoButtonHtml(algo, index) {
    return '<button type="button" class="algo-btn" data-algo="' + algo.id + '" aria-pressed="false" title="' + escapeHtml(algo.name) + '">' +
      '<span>' + escapeHtml(algo.shortName) + '</span>' +
      '<span class="algo-index">' + pad2(index) + '</span>' +
      '</button>';
  }

  function buildAlgorithmButtons() {
    var comparison = ALGORITHMS.filter(function (a) { return a.group === "comparison"; });
    var nonComparison = ALGORITHMS.filter(function (a) { return a.group !== "comparison"; });

    els.comparisonGrid.innerHTML = comparison.map(function (a, i) {
      return algoButtonHtml(a, i + 1);
    }).join("");

    els.nonComparisonGrid.innerHTML = nonComparison.map(function (a, i) {
      return algoButtonHtml(a, comparison.length + i + 1);
    }).join("");

    els.algoCount.textContent = String(ALGORITHMS.length);

    var buttons = document.querySelectorAll(".algo-btn");
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.addEventListener("click", function () {
        selectAlgorithm(btn.dataset.algo);
      });
    });
  }

  function updateAlgorithmButtons() {
    var buttons = document.querySelectorAll(".algo-btn");
    Array.prototype.forEach.call(buttons, function (btn) {
      var active = btn.dataset.algo === state.algoId;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function renderCode(algo) {
    els.codeList.innerHTML = "";
    state.codeLines = [];

    algo.code.forEach(function (line, index) {
      var li = document.createElement("li");
      li.className = "code-line";
      li.dataset.line = String(index);

      var num = document.createElement("span");
      num.className = "code-num";
      num.textContent = pad2(index + 1);

      var text = document.createElement("span");
      text.className = "code-text";
      text.textContent = line.length ? line : " ";

      li.appendChild(num);
      li.appendChild(text);
      els.codeList.appendChild(li);
      state.codeLines.push(li);
    });
  }

  function renderAlgorithmDetails() {
    var algo = currentAlgo();

    els.stageAlgoName.textContent = algo.name;
    els.stageFamily.textContent = algo.family + " · " + algo.groupLabel;

    els.algoCategory.textContent = algo.family;
    els.algoGroup.textContent = algo.groupLabel;
    els.algoName.textContent = algo.name;
    els.algoDesc.textContent = algo.blurb;

    els.bestOut.textContent = algo.best;
    els.avgOut.textContent = algo.average;
    els.worstOut.textContent = algo.worst;
    els.spaceOut.textContent = algo.space;

    els.stablePill.textContent = algo.stable ? "Stable" : "Not stable";
    els.stablePill.dataset.good = algo.stable ? "yes" : "no";

    els.inPlacePill.textContent = algo.inPlace ? "In-place" : "Extra memory";
    els.inPlacePill.dataset.good = algo.inPlace ? "yes" : "no";

    els.algoTip.textContent = algo.tip;

    renderCode(algo);
    setActiveLine(null);
  }

  function setActiveLine(line) {
    var hasLine = typeof line === "number" && line >= 0;
    for (var i = 0; i < state.codeLines.length; i++) {
      state.codeLines[i].classList.toggle("active", hasLine && i === line);
    }
    if (hasLine) {
      els.lineBadge.textContent = "line " + pad2(line + 1);
      els.lineBadge.classList.add("is-active");
    } else {
      els.lineBadge.textContent = "idle";
      els.lineBadge.classList.remove("is-active");
    }
  }

  function updateAlgorithmDetails() {
    var algo = currentAlgo();

    els.algoCategory.textContent = algo.family;
    els.algoGroup.textContent = algo.groupLabel;
    els.algoName.textContent = algo.name;
    els.algoDesc.textContent = algo.blurb;

    els.bestOut.textContent = algo.best;
    els.avgOut.textContent = algo.average;
    els.worstOut.textContent = algo.worst;
    els.spaceOut.textContent = algo.space;

    els.stablePill.textContent = algo.stable ? "Stable" : "Not stable";
    els.stablePill.dataset.good = algo.stable ? "yes" : "no";

    els.inPlacePill.textContent = algo.inPlace ? "In-place" : "Extra memory";
    els.inPlacePill.dataset.good = algo.inPlace ? "yes" : "no";

    els.algoTip.textContent = algo.tip;
    els.stageFamily.textContent = algo.family + " · " + algo.groupLabel;
    els.stageAlgoName.textContent = algo.name;

    renderCode(algo);
    setActiveLine(null);
  }

  /* ------------------------------------------------------------------------
     Rendering
     ------------------------------------------------------------------------ */

  function buildBars() {
    els.chart.innerHTML = "";
    state.bars = [];

    var n = state.baseArray.length;
    state.maxValue = Math.max(1, Math.max.apply(null, state.baseArray));
    els.chart.classList.toggle("is-compact", n > 20);

    for (var i = 0; i < n; i++) {
      var slot = document.createElement("div");
      slot.className = "bar-slot";

      var bar = document.createElement("div");
      bar.className = "bar";

      var value = document.createElement("span");
      value.className = "bar-value";

      bar.appendChild(value);
      slot.appendChild(bar);
      els.chart.appendChild(slot);
      state.bars.push(bar);
    }
  }

  function applyBarState(array, markers) {
    markers = markers || EMPTY_MARKERS;

    var compareSet = new Set(markers.comparing || []);
    var swapSet = new Set(markers.swapping || []);
    var writeSet = new Set(markers.writing || []);
    var sortedSet = new Set(markers.sorted || []);
    var pivot = markers.pivot;
    var labels = [];

    for (var i = 0; i < state.bars.length; i++) {
      var bar = state.bars[i];
      var value = array[i];
      labels.push(value);

      bar.style.height = ((value / state.maxValue) * 100) + "%";

      var label = bar.firstElementChild;
      var text = String(value);
      if (label.textContent !== text) label.textContent = text;

      var role = "";
      if (swapSet.has(i)) role = "swapping";
      else if (writeSet.has(i)) role = "writing";
      else if (compareSet.has(i)) role = "comparing";
      else if (pivot === i) role = "pivot";
      else if (sortedSet.has(i)) role = "sorted";

      for (var r = 0; r < ROLES.length; r++) {
        bar.classList.toggle(ROLES[r], ROLES[r] === role);
      }
    }

    els.chart.setAttribute("aria-label", "Bar chart with " + array.length + " values: " + labels.join(", ") + ".");
  }

  function renderAux(aux) {
    if (!aux || !aux.items || aux.items.length === 0) {
      els.aux.innerHTML = AUX_PLACEHOLDER;
      return;
    }

    var html = '<span class="aux-tag">SCRATCHPAD</span>';
    aux.items.forEach(function (item) {
      var values = item.values && item.values.length ? item.values.join(", ") : "—";
      html += '<span class="aux-item">' +
        '<span class="aux-label">' + escapeHtml(item.label) + '</span>' +
        '<span class="aux-values">[ ' + escapeHtml(values) + ' ]</span>' +
        '</span>';
    });
    els.aux.innerHTML = html;
  }

  function updateStats(frame) {
    var comparisons = frame ? frame.comparisons : 0;
    var moves = frame ? frame.swaps * 2 + frame.writes : 0;
    var total = state.frames.length;
    var percent = total ? Math.round((state.frameIndex / total) * 100) : 0;

    els.comparisonsOut.textContent = String(comparisons);
    els.movesOut.textContent = String(moves);
    els.stepOut.textContent = state.frameIndex + " / " + total;
    els.progressFill.style.width = percent + "%";
    els.progress.setAttribute("aria-valuenow", String(percent));
  }

  function setStatus(kind) {
    var labels = { ready: "READY", sorting: "SORTING", paused: "PAUSED", sorted: "SORTED" };
    els.statusChip.textContent = labels[kind] || labels.ready;
    els.statusChip.dataset.state = kind;
  }

  function idleNarration() {
    var algo = currentAlgo();
    return algo.name + " is ready. Press Play to watch it run, or use Step to go one move at a time.";
  }

  function setPlayButton(icon, label) {
    els.playBtn.innerHTML = icon + '<span id="playLabel">' + label + '</span>';
    els.playLabel = $("playLabel");
  }

  function updateTransport() {
    var total = state.frames.length;
    var atEnd = total > 0 && state.frameIndex >= total;

    if (state.playing) {
      setPlayButton(ICON_PAUSE, "Pause");
      els.playBtn.title = "Pause (Space)";
    } else if (atEnd) {
      setPlayButton(ICON_PLAY, "Replay");
      els.playBtn.title = "Replay from the start (Space)";
    } else {
      setPlayButton(ICON_PLAY, "Play");
      els.playBtn.title = "Play (Space)";
    }

    els.stepBtn.disabled = state.playing || atEnd;
    els.resetBtn.disabled = total === 0 && state.frameIndex === 0;
  }

  /* ------------------------------------------------------------------------
     Playback engine
     ------------------------------------------------------------------------ */

  function clearTimer() {
    if (state.timer !== null) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    state.runToken++;
  }

  function pausePlayback() {
    if (!state.playing) return;
    state.playing = false;
    clearTimer();

    var atEnd = state.frames.length > 0 && state.frameIndex >= state.frames.length;
    setStatus(atEnd ? "sorted" : "paused");
    updateTransport();
  }

  function resetRun(message) {
    state.playing = false;
    clearTimer();

    state.frames = [];
    state.frameIndex = 0;
    state.displayArray = state.baseArray.slice();

    applyBarState(state.displayArray, EMPTY_MARKERS);
    updateStats(null);
    setActiveLine(null);
    renderAux(null);
    setStatus("ready");
    els.narration.textContent = message || idleNarration();
    updateTransport();
  }

  function prepareFrames() {
    if (state.frames.length > 0) return;
    var algo = currentAlgo();
    var frames = [];
    var iterator = algo.run(state.baseArray.slice());
    var next = iterator.next();
    while (!next.done) {
      frames.push(next.value);
      next = iterator.next();
    }
    state.frames = frames;
    state.frameIndex = 0;
  }

  function applyNextFrame() {
    if (state.frameIndex >= state.frames.length) return false;

    var frame = state.frames[state.frameIndex];
    state.frameIndex++;
    state.displayArray = frame.array;

    applyBarState(frame.array, frame);
    els.narration.textContent = frame.message;
    updateStats(frame);
    setActiveLine(frame.line);
    renderAux(frame.aux);
    return true;
  }

  function finishPlayback() {
    state.playing = false;
    clearTimer();
    setStatus("sorted");
    updateTransport();
  }

  function scheduleTick() {
    clearTimeout(state.timer);

    var token = ++state.runToken;
    var delay = SPEED_DELAYS[state.speed - 1] || 45;

    state.timer = setTimeout(function () {
      if (!state.playing || token !== state.runToken) return;
      state.timer = null;

      var applied = applyNextFrame();
      if (!applied || state.frameIndex >= state.frames.length) {
        finishPlayback();
        return;
      }
      scheduleTick();
    }, delay);
  }

  function startPlayback() {
    clearTimer();
    prepareFrames();

    if (state.frames.length === 0 || state.frameIndex >= state.frames.length) {
      finishPlayback();
      return;
    }

    state.playing = true;
    setStatus("sorting");
    updateTransport();
    scheduleTick();
  }

  function restartForReplay() {
    state.frames = [];
    state.frameIndex = 0;
    state.displayArray = state.baseArray.slice();
    applyBarState(state.baseArray, EMPTY_MARKERS);
    updateStats(null);
    setActiveLine(null);
    renderAux(null);
  }

  function togglePlay() {
    if (state.playing) {
      pausePlayback();
      return;
    }

    var atEnd = state.frames.length > 0 && state.frameIndex >= state.frames.length;
    if (atEnd) restartForReplay();
    startPlayback();
  }

  function stepForward() {
    if (state.playing) pausePlayback();

    prepareFrames();
    if (state.frameIndex >= state.frames.length) {
      finishPlayback();
      return;
    }

    applyNextFrame();

    if (state.frameIndex >= state.frames.length) {
      state.playing = false;
      clearTimer();
      setStatus("sorted");
    } else {
      setStatus("paused");
    }
    updateTransport();
  }

  function resetToBase() {
    resetRun("Back to the starting array. Press Play to run " + currentAlgo().name + " again.");
  }

  /* ------------------------------------------------------------------------
     Loading arrays and changing settings
     ------------------------------------------------------------------------ */

  function setActivePattern(pattern) {
    state.pattern = pattern;
    els.patternBtns.forEach(function (btn) {
      var active = btn.dataset.pattern === pattern;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function clearCustomError() {
    els.customError.textContent = "";
    els.customInput.removeAttribute("aria-invalid");
  }

  function showCustomError(message) {
    els.customError.textContent = message;
    els.customInput.setAttribute("aria-invalid", "true");
  }

  var CUSTOM_HINT_DEFAULT = "Separate 5–30 whole numbers (0–99) with commas or spaces.";

  function resetCustomHint() {
    if (els.customHint) els.customHint.textContent = CUSTOM_HINT_DEFAULT;
  }

  function resetCustomField() {
    els.customInput.value = "";
    clearCustomError();
    resetCustomHint();
  }

  function loadNewArray(array, options) {
    options = options || {};

    state.baseArray = array.slice();
    state.size = array.length;
    state.maxValue = Math.max(1, Math.max.apply(null, array));
    state.displayArray = array.slice();
    state.frames = [];
    state.frameIndex = 0;

    els.sizeInput.value = String(state.size);
    els.sizeOut.textContent = String(state.size);

    buildBars();
    resetRun(options.message);
  }

  function generateAndLoad(pattern) {
    var actual = pattern || "random";
    setActivePattern(actual);
    loadNewArray(generateArray(actual, state.size));
  }

  function selectAlgorithm(id) {
    if (!ALGO_BY_ID[id] || id === state.algoId) return;

    state.algoId = id;
    updateAlgorithmButtons();
    updateAlgorithmDetails();
    resetRun();
  }

  /* ------------------------------------------------------------------------
     Event handlers
     ------------------------------------------------------------------------ */

  function onSizeInput() {
    var size = Number(els.sizeInput.value);
    if (!Number.isFinite(size)) return;
    state.size = Math.min(MAX_SIZE, Math.max(MIN_SIZE, Math.round(size)));
    els.sizeOut.textContent = String(state.size);

    resetCustomField();
    generateAndLoad(state.pattern || "random");
  }

  function onSpeedInput() {
    var speed = Number(els.speedInput.value);
    state.speed = Math.min(10, Math.max(1, Math.round(speed)));
    els.speedOut.textContent = "Level " + state.speed;

    if (state.playing) {
      scheduleTick();
    }
  }

  function onRandomize() {
    resetCustomField();
    generateAndLoad("random");
  }

  function onPatternClick(event) {
    var pattern = event.currentTarget.dataset.pattern;
    resetCustomField();
    generateAndLoad(pattern);
  }

  function normalizeCustom(raw) {
    var normalized = String(raw);

    // Full-width and Arabic-Indic digits, plus common non-ASCII separators.
    normalized = normalized.replace(/[０-９]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0xFEE0);
    });
    normalized = normalized.replace(/[٠-٩]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x0660 + 48);
    });
    normalized = normalized.replace(/[۰-۹]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x06F0 + 48);
    });
    normalized = normalized.replace(/[،؛]/g, ",");
    normalized = normalized.replace(/[\[\]\(\)\{\}]/g, " ");
    return normalized.trim();
  }

  function splitCustomTokens(text) {
    if (!text) return [];
    return text.split(/[\s,;]+/).filter(function (t) { return t.length > 0; });
  }

  function describeCustomCount(count) {
    return count + (count === 1 ? " number" : " numbers");
  }

  function parseCustomArray(raw) {
    var normalized = normalizeCustom(raw);
    if (!normalized) {
      return { error: "Type at least " + MIN_SIZE + " numbers, separated by commas or spaces." };
    }

    var tokens = splitCustomTokens(normalized);

    if (tokens.length === 1 && /^\d{2,}$/.test(tokens[0])) {
      return {
        error: "That looks like one long number. Separate each value with a comma or space, e.g. 42, 7, 19, 88, 3."
      };
    }

    if (tokens.length < MIN_SIZE) {
      return {
        error: "You entered " + describeCustomCount(tokens.length) + ". Enter at least " + MIN_SIZE + " (up to " + MAX_SIZE + "), separated by commas or spaces."
      };
    }

    if (tokens.length > MAX_SIZE) {
      return {
        error: "You entered " + describeCustomCount(tokens.length) + ". The limit is " + MAX_SIZE + "."
      };
    }

    var values = [];
    for (var i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      if (!/^\d+$/.test(token)) {
        return { error: '"' + (token.length > 14 ? token.slice(0, 14) + "…" : token) + '" is not a whole number from 0 to 99.' };
      }
      var value = Number(token);
      if (!Number.isSafeInteger(value) || value < 0 || value > MAX_VALUE) {
        return { error: value + " is out of range. Use whole numbers from 0 to 99." };
      }
      values.push(value);
    }

    return { values: values };
  }

  function updateCustomHint() {
    if (!els.customHint) return;

    var normalized = normalizeCustom(els.customInput.value);
    if (!normalized) {
      els.customHint.textContent = CUSTOM_HINT_DEFAULT;
      return;
    }

    var tokens = splitCustomTokens(normalized);
    var invalid = tokens.some(function (token) {
      if (!/^\d+$/.test(token)) return true;
      var value = Number(token);
      return value < 0 || value > MAX_VALUE;
    });

    if (invalid) {
      els.customHint.textContent = "Use whole numbers from 0 to 99, separated by commas or spaces.";
    } else if (tokens.length < MIN_SIZE) {
      els.customHint.textContent = describeCustomCount(tokens.length) + " so far — add " + (MIN_SIZE - tokens.length) + " more (" + MIN_SIZE + "–" + MAX_SIZE + " needed).";
    } else if (tokens.length > MAX_SIZE) {
      els.customHint.textContent = describeCustomCount(tokens.length) + " — the limit is " + MAX_SIZE + ".";
    } else {
      els.customHint.textContent = describeCustomCount(tokens.length) + " ready — press Load.";
    }
  }

  function onCustomSubmit(event) {
    event.preventDefault();
    var result = parseCustomArray(els.customInput.value);

    if (result.error) {
      showCustomError(result.error);
      return;
    }

    clearCustomError();
    setActivePattern(null);
    loadNewArray(result.values, {
      message: "Custom array loaded. Press Play to run " + currentAlgo().name + ", or Step through it one move at a time."
    });
    if (els.customHint) {
      els.customHint.textContent = describeCustomCount(result.values.length) + " loaded.";
    }
  }

  function isInteractiveTarget(target) {
    return !!(target && target.closest && target.closest("input, textarea, select, button, a, [contenteditable='true']"));
  }

  /* Mouse clicks on buttons should not keep focus on them, otherwise pressing
     Space afterwards would re-trigger the last button instead of Play/Pause.
     Keyboard activation is left untouched so tab + Enter/Space still works. */
  function releaseFocusAfterPointerClick(root) {
    var buttons = (root || document).querySelectorAll("button");
    Array.prototype.forEach.call(buttons, function (btn) {
      btn.addEventListener("click", function (event) {
        if (event.detail > 0) btn.blur();
      });
    });
  }

  function onKeyDown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (isInteractiveTarget(event.target)) return;

    if (event.key === " " || event.key === "Spacebar") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      stepForward();
    } else if (event.key === "r" || event.key === "R") {
      event.preventDefault();
      onRandomize();
    }
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */

  function init() {
    if (ALGORITHMS.length === 0) return;

    buildAlgorithmButtons();

    els.playBtn.addEventListener("click", togglePlay);
    els.stepBtn.addEventListener("click", stepForward);
    els.resetBtn.addEventListener("click", resetToBase);
    els.randomBtn.addEventListener("click", onRandomize);
    els.sizeInput.addEventListener("input", onSizeInput);
    els.speedInput.addEventListener("input", onSpeedInput);
    els.patternBtns.forEach(function (btn) {
      btn.addEventListener("click", onPatternClick);
    });
    els.customForm.addEventListener("submit", onCustomSubmit);
    els.customInput.addEventListener("input", function () {
      clearCustomError();
      updateCustomHint();
    });
    document.addEventListener("keydown", onKeyDown);
    releaseFocusAfterPointerClick(document);

    state.size = Number(els.sizeInput.value) || 16;
    state.speed = Number(els.speedInput.value) || 6;
    els.sizeOut.textContent = String(state.size);
    els.speedOut.textContent = "Level " + state.speed;

    state.algoId = "bubble";
    updateAlgorithmButtons();
    renderAlgorithmDetails();
    generateAndLoad("random");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
