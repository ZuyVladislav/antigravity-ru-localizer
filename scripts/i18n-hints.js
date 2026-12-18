"use strict";

// Fast, static, offline translator for audited Chrome i18n strings, hidden tooltip
// templates, and Russian ICU plural forms. No Node dependencies (serialized into preload).
function createI18nHintsTranslator(spec) {
  const literals = new Map(Object.entries((spec && spec.literals) || {}));
  const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  const compileTemplate = (item) => {
    const parts = item.source.split("${value}");
    const slots = parts.length - 1;
    if (slots < 1 || slots > 8) throw new Error("Invalid i18n hint template: " + item.source);
    const refs = [...item.translation.matchAll(/\$\{([0-9]+)\}/g)].map((m) => Number(m[1]));
    if (refs.length !== slots || new Set(refs).size !== slots || refs.some((i) => i >= slots)) {
      throw new Error("i18n hint template must preserve every captured value once: " + item.source);
    }
    let anchor = "";
    for (const p of parts) if (p.length > anchor.length) anchor = p;
    const headMatch = /^([A-Za-z0-9]+)/.exec(parts[0]);
    return {
      regex: new RegExp("^" + parts.map(escapeRegex).join("([^\\r\\n]{1,600}?)") + "$"),
      translation: item.translation,
      tooltipOnly: Boolean(item.tooltipOnly),
      anchor,
      head: headMatch ? headMatch[1].toLowerCase() : "",
      fixedLength: parts.join("").length,
    };
  };

  const prefixBuckets = new Map();
  const wildcardTemplates = [];
  const allTemplates = ((spec && spec.templates) || []).map(compileTemplate)
    .sort((a, b) => b.fixedLength - a.fixedLength);
  for (const tpl of allTemplates) {
    if (tpl.head) {
      let list = prefixBuckets.get(tpl.head);
      if (!list) { list = []; prefixBuckets.set(tpl.head, list); }
      list.push(tpl);
    } else {
      wildcardTemplates.push(tpl);
    }
  }

  const compilePlural = (entry) => {
    const patterns = [];
    for (const raw of [entry.oneEn, entry.otherEn]) {
      if (!raw) continue;
      const parts = raw.split(/(#|\$\{[0-9]+\})/g);
      const slots = [];
      let body = "^";
      let anchor = "";
      for (const part of parts) {
        if (!part) continue;
        if (part === "#") {
          slots.push("count");
          body += "([0-9][0-9, ]{0,15})";
        } else if (/^\$\{([0-9]+)\}$/.test(part)) {
          slots.push(Number(part.slice(2, -1)));
          body += "([^\\r\\n]{1,220}?)";
        } else {
          if (part.length > anchor.length) anchor = part;
          body += escapeRegex(part);
        }
      }
      body += "$";
      patterns.push({ regex: new RegExp(body), slots, anchor });
    }
    return { patterns, ruEq1: entry.ruEq1, ruOne: entry.ruOne, ruFew: entry.ruFew, ruMany: entry.ruMany };
  };

  const plurals = ((spec && spec.plurals) || []).map(compilePlural);

  const pickRussianPlural = (n, item) => {
    if (n === 1 && item.ruEq1) return item.ruEq1;
    const abs = Math.abs(n) % 100;
    const mod10 = abs % 10;
    if (abs >= 11 && abs <= 19) return item.ruMany;
    if (mod10 === 1) return item.ruOne;
    if (mod10 >= 2 && mod10 <= 4) return item.ruFew;
    return item.ruMany;
  };

  const runTemplateList = (list, value, allowTooltipOnly) => {
    if (!list) return null;
    for (const item of list) {
      if (item.tooltipOnly && !allowTooltipOnly) continue;
      if (item.anchor && !value.includes(item.anchor)) continue;
      const m = item.regex.exec(value);
      if (m) return item.translation.replace(/\$\{([0-9]+)\}/g, (_, idx) => m[Number(idx) + 1]);
    }
    return null;
  };

  const translatePlural = (value) => {
    if (!/[0-9]/.test(value) || value.length > 420 || /[\r\n]/.test(value)) return null;
    for (const item of plurals) {
      for (const { regex, slots, anchor } of item.patterns) {
        if (anchor && !value.includes(anchor)) continue;
        const m = regex.exec(value);
        if (!m) continue;
        let countRaw = null;
        const vars = {};
        for (let i = 0; i < slots.length; i++) {
          if (slots[i] === "count") countRaw = m[i + 1];
          else vars[slots[i]] = m[i + 1];
        }
        if (countRaw === null) continue;
        const n = Number(countRaw.replace(/[, ]+/g, ""));
        if (!Number.isFinite(n)) continue;
        const tpl = pickRussianPlural(n, item);
        return tpl.replace(/#|\$\{([0-9]+)\}/g, (tok, idx) => (tok === "#" ? countRaw : vars[Number(idx)]));
      }
    }
    return null;
  };

  return function translateI18nHint(value, allowTooltipOnly = false) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed || trimmed.length > 1500) return null;
    if (literals.has(trimmed)) return literals.get(trimmed);
    if (!/[\r\n]/.test(trimmed)) {
      const headMatch = /^([A-Za-z0-9]+)/.exec(trimmed);
      if (headMatch) {
        const hit = runTemplateList(prefixBuckets.get(headMatch[1].toLowerCase()), trimmed, allowTooltipOnly);
        if (hit) return hit;
      }
      const wild = runTemplateList(wildcardTemplates, trimmed, allowTooltipOnly);
      if (wild) return wild;
      const pl = translatePlural(trimmed);
      if (pl) return pl;
    }
    return null;
  };
}

module.exports = { createI18nHintsTranslator };
