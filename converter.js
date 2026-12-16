/* ==========================================================================
   BLOCKSORT — number base converter
   Converts a non-negative integer between binary, decimal, hexadecimal
   and octal using BigInt so long inputs stay exact.
   ========================================================================== */

(function () {
  "use strict";

  var $ = function (id) { return document.getElementById(id); };

  var BASES = {
    2: {
      name: "Binary",
      prefix: "0b",
      digits: "0–1",
      hint: "Binary uses only the digits 0 and 1."
    },
    10: {
      name: "Decimal",
      prefix: "",
      digits: "0–9",
      hint: "Decimal uses the digits 0–9."
    },
    16: {
      name: "Hexadecimal",
      prefix: "0x",
      digits: "0–9 and A–F",
      hint: "Hexadecimal uses 0–9 and A–F (letters are not case-sensitive)."
    },
    8: {
      name: "Octal",
      prefix: "0o",
      digits: "0–7",
      hint: "Octal uses only the digits 0–7."
    }
  };

  var OUTPUT_IDS = {
    2: "binOut",
    10: "decOut",
    16: "hexOut",
    8: "octOut"
  };

  var DIGITS = "0123456789abcdef";
  var MAX_INPUT_LENGTH = 64;
  var EMPTY = "—";

  var els = {
    form: $("converterForm"),
    input: $("baseInput"),
    randomBtn: $("baseRandomBtn"),
    error: $("baseError"),
    hint: $("baseHint"),
    badge: $("basePrefix"),
    baseBtns: Array.prototype.slice.call(document.querySelectorAll(".base-btn")),
    copies: Array.prototype.slice.call(document.querySelectorAll(".copy-btn"))
  };

  if (!els.input || !els.form) return;

  var outputs = {};
  Object.keys(OUTPUT_IDS).forEach(function (base) {
    outputs[base] = $(OUTPUT_IDS[base]);
  });

  var state = {
    base: 10,
    value: null,
    copyTimers: {}
  };

  function cleanInput(raw) {
    var text = String(raw).trim().replace(/[\s_]+/g, "");
    var prefix = BASES[state.base].prefix;
    if (prefix && text.toLowerCase().indexOf(prefix) === 0) {
      text = text.slice(prefix.length);
    }
    return text;
  }

  function parseInBase(text, base) {
    if (!text) return { empty: true };

    var value = BigInt(0);
    var bigBase = BigInt(base);
    var lower = text.toLowerCase();

    for (var i = 0; i < lower.length; i++) {
      var ch = lower.charAt(i);
      var digit = DIGITS.indexOf(ch);
      if (digit < 0 || digit >= base) {
        return { invalidChar: text.charAt(i) };
      }
      value = value * bigBase + BigInt(digit);
    }

    return { value: value };
  }

  function setError(message) {
    els.error.textContent = message;
    if (message) {
      els.input.setAttribute("aria-invalid", "true");
    } else {
      els.input.removeAttribute("aria-invalid");
    }
  }

  function setOutputs(value) {
    Object.keys(outputs).forEach(function (base) {
      var out = outputs[base];
      out.textContent = value === null ? EMPTY : value.toString(Number(base)).toUpperCase();
    });

    els.copies.forEach(function (btn) {
      var out = $(btn.dataset.copy);
      btn.disabled = !out || out.textContent === EMPTY;
    });
  }

  function setBaseLabel() {
    var info = BASES[state.base];
    els.badge.textContent = info.prefix ? info.prefix + " · base " + state.base : "base " + state.base;
    els.hint.textContent = info.hint;
  }

  function convert() {
    var info = BASES[state.base];
    var text = cleanInput(els.input.value);

    if (!text) {
      state.value = null;
      setError("");
      els.hint.textContent = info.hint;
      setOutputs(null);
      return;
    }

    var parsed = parseInBase(text, state.base);

    if (parsed.invalidChar !== undefined) {
      state.value = null;
      setError('"' + parsed.invalidChar + '" is not valid in ' + info.name.toLowerCase() +
        ' (base ' + state.base + '). Use ' + info.digits + '.');
      setOutputs(null);
      return;
    }

    state.value = parsed.value;
    setError("");
    els.hint.textContent = info.hint;
    setOutputs(parsed.value);
  }

  function setActiveBase(base) {
    var next = Number(base);
    if (!BASES[next]) return;

    var previous = state.base;
    if (previous === next) return;

    state.base = next;

    els.baseBtns.forEach(function (btn) {
      var active = Number(btn.dataset.base) === next;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    // Re-express the current number in the newly selected base.
    if (state.value !== null) {
      els.input.value = state.value.toString(next).toUpperCase();
    }
    setBaseLabel();
    convert();
  }

  function onRandom() {
    var value = BigInt(Math.floor(Math.random() * 99999) + 1);

    if (state.base !== 10) {
      state.base = 10;
      els.baseBtns.forEach(function (btn) {
        var active = Number(btn.dataset.base) === 10;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
      });
    }

    els.input.value = value.toString(10);
    setBaseLabel();
    convert();
    els.input.focus();
  }

  function fallbackCopy(text) {
    var area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.left = "-9999px";
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (err) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }

  function flashCopy(btn) {
    var original = btn.dataset.label || btn.textContent;
    btn.dataset.label = original;
    btn.textContent = "Copied";
    btn.classList.add("is-copied");

    if (state.copyTimers[btn.dataset.copy]) clearTimeout(state.copyTimers[btn.dataset.copy]);
    state.copyTimers[btn.dataset.copy] = setTimeout(function () {
      btn.textContent = original;
      btn.classList.remove("is-copied");
    }, 1200);
  }

  function onCopy(event) {
    var btn = event.currentTarget;
    var out = $(btn.dataset.copy);
    if (!out) return;

    var text = out.textContent;
    if (!text || text === EMPTY) return;

    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        flashCopy(btn);
      }, function () {
        if (fallbackCopy(text)) flashCopy(btn);
      });
    } else if (fallbackCopy(text)) {
      flashCopy(btn);
    }
  }

  els.input.addEventListener("input", function () {
    if (els.input.value.length > MAX_INPUT_LENGTH) {
      els.input.value = els.input.value.slice(0, MAX_INPUT_LENGTH);
    }
    convert();
  });

  els.form.addEventListener("submit", function (event) {
    event.preventDefault();
    convert();
  });

  els.baseBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setActiveBase(btn.dataset.base);
    });
  });

  if (els.randomBtn) els.randomBtn.addEventListener("click", onRandom);

  els.copies.forEach(function (btn) {
    btn.dataset.label = btn.textContent;
    btn.addEventListener("click", onCopy);
  });

  // Sync initial state from the default markup (decimal 42).
  setBaseLabel();
  convert();
})();
