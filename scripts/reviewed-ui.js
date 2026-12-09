"use strict";

// Serialized into the renderer. Resolve each frame only when it has one
// possible split, so captured names, paths and errors remain opaque.
function createReviewedTemplateTranslator(specifications, factory) {
  const entries = specifications.map(specification => ({
    parts: specification.source.split("\x24{value}"),
    translate: factory([specification]),
    tooltipOnly: specification.tooltipOnly === true,
  }));

  return function translateReviewedTemplate(value, tooltip = false) {
    if (typeof value !== "string" || value.length > 4000 || /[\r\n]/.test(value)) return null;
    for (const { parts, translate, tooltipOnly } of entries) {
      if (tooltipOnly && !tooltip) continue;
      if (!value.startsWith(parts[0])) continue;
      let states = 0;
      let matches = 0;
      function search(index, position) {
        if (++states > 64) return;
        const fixed = parts[index];
        const end = Math.min(value.length, position + 600);
        if (index === parts.length - 1) {
          const suffix = value.length - fixed.length;
          if (suffix >= position && suffix <= end && value.endsWith(fixed)) matches++;
          return;
        }
        for (let at = value.indexOf(fixed, position); at >= position && at <= end && states <= 64 && matches < 2; at = value.indexOf(fixed, at + 1)) {
          search(index + 1, at + fixed.length);
        }
      }
      search(1, parts[0].length);
      if (states <= 64 && matches === 1) return translate(value);
    }
    return null;
  };
}

function translatePlanChipLabel(value, expanded) {
  if (typeof value !== "string" || (expanded !== "true" && expanded !== "false")) return null;
  const suffix = expanded === "true" ? "Hide plan" : "Show plan";
  if (!value.endsWith(". " + suffix)) return null;
  return value.slice(0, -suffix.length) + (expanded === "true" ? "Скрыть план" : "Показать план");
}

function translateModelSelectorLabel(value, model, translate) {
  if (typeof value !== "string" || !model) return null;
  const base = "Select model, current: " + model;
  if (value === base) return "Выбрать модель. Текущая модель: " + model;
  if (!value.startsWith(base + ". ")) return null;
  const note = value.slice(base.length + 2);
  if (note !== "Applies to /btw and messages sent after this turn" &&
      note !== "Applies to messages sent after this turn") return null;
  return "Выбрать модель. Текущая модель: " + model + ". " + translate(note);
}

function translateModelEffort(value) {
  const labels = {
    None: "Без рассуждений", Minimal: "Минимальный", Low: "Низкий", Medium: "Средний",
    High: "Высокий", Extra: "Очень высокий", "Extra High": "Очень высокий", Max: "Максимальный",
  };
  const separator = value.indexOf(" · ");
  const label = separator === -1 ? value : value.slice(0, separator);
  if (!Object.hasOwn(labels, label)) return null;
  return labels[label] + (separator === -1 ? "" : value.slice(separator));
}

function translateOrchestratorPlanner(value) {
  const match = /^([^\r\n]{1,120}?) (Extra High|Extra|Minimal|None|Low|Medium|High|Max)$/.exec(value);
  return match ? match[1] + " " + translateModelEffort(match[2]) : null;
}

function translateRelativeTimestamp(value, conversation) {
  if (value === (conversation ? "just now" : "now")) return conversation ? "только что" : "сейчас";
  const match = /^([0-9]+)(mo|m|h|d|w|y)( ago)?$/.exec(value);
  if (!match || Boolean(match[3]) !== conversation) return null;
  const units = { m: "мин.", h: "ч.", d: "дн.", w: "нед.", mo: "мес.", y: "г." };
  return match[1] + " " + units[match[2]] + (conversation ? " назад" : "");
}

function translateGreeting(value) {
  if (value === "Hey there!") return "Привет!";
  const welcome = /^Hey ([^\r\n]{1,80})!$/.exec(value);
  if (welcome) return "Привет, " + welcome[1] + "!";
  for (const [format, beginning, end, plainSource, plainTranslation] of [
    [/^Hi ([^\r\n]{1,80}), what can we get done today\?$/, "Привет, ", ", что сделаем сегодня?", "What can we get done today?", "Что сделаем сегодня?"],
    [/^Hey ([^\r\n]{1,80}), what should we build today\?$/, "Привет, ", ", что создадим сегодня?", "Hey there, what should we build today?", "Что создадим сегодня?"],
    [/^Welcome back, ([^\r\n]{1,80})\. Where should we pick up\?$/, "С возвращением, ", "! С чего продолжим?", "Welcome back. Where should we pick up?", "С возвращением! С чего продолжим?"],
    [/^Good to see you, ([^\r\n]{1,80})\. What's next\?$/, "Здравствуй, ", "! Что дальше?", "Good to see you. What's next?", "Рады видеть! Что дальше?"],
  ]) {
    const match = format.exec(value);
    if (match) return beginning + match[1] + end;
    if (value === plainSource) return plainTranslation;
  }
  return null;
}

module.exports = {
  createReviewedTemplateTranslator, translatePlanChipLabel, translateModelSelectorLabel,
  translateModelEffort, translateOrchestratorPlanner, translateRelativeTimestamp, translateGreeting,
};
