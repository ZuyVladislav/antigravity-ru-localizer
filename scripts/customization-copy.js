"use strict";

function translateCustomizationBudget(value, element) {
  if (element?.tagName === "SPAN" &&
      /-(?:cat-\d+|child-\d+-\d+)$/.test(element.parentElement?.getAttribute("data-tooltip-id") || "")) {
    if (value === "Excluded") return "Исключено";
    if (value === "Demoted") return "Заменено ссылкой";
    const excluded = /^([1-9]\d{0,9})(?: tools?)? excluded$/.exec(value);
    if (excluded) return "Исключено " + excluded[1];
    const demoted = /^([1-9]\d{0,9}) demoted$/.exec(value);
    if (demoted) return "Заменено ссылками " + demoted[1];
  }
  if (element?.className !== "max-w-xs whitespace-normal break-words leading-snug" ||
      !element.closest("[role='tooltip']")) return null;

  const excluded = /^([1-9]\d{0,9}) items? in (Skills|Subagents|MCP Tools) exceeded the customization budget and (?:was|were) excluded from context\.$/.exec(value);
  if (excluded) {
    const [, count, section] = excluded;
    const form = new Intl.PluralRules("ru").select(Number(count));
    const nouns = {
      Skills: { one: "навык", few: "навыка", many: "навыков" },
      Subagents: { one: "субагент", few: "субагента", many: "субагентов" },
      "MCP Tools": { one: "инструмент MCP", few: "инструмента MCP", many: "инструментов MCP" },
    };
    const action = form === "one" ? "исключен" : "исключено";
    return `Из-за превышения лимита токенов из контекста ${action} ${count} ${nouns[section][form]}.`;
  }
  const demoted = /^([1-9]\d{0,9}) rules? exceeded the rules budget and (?:was|were) demoted from full inline content to a file-path pointer\.$/.exec(value);
  if (demoted) {
    const count = demoted[1];
    const form = new Intl.PluralRules("ru").select(Number(count));
    const noun = { one: "правило", few: "правила", many: "правил" }[form];
    const references = form === "one" ? "ссылкой на файл" : "ссылками на файлы";
    return `Из-за превышения лимита токенов ${count} ${noun} в контексте заменено ${references}.`;
  }
  return null;
}

// The settings list and command menu display the same public plugin skills.
// Keep the skill name and source metadata while substituting its visible summary.
function translateSkillDescription(value, element, lookup) {
  if (element?.tagName !== "DIV" ||
      element.className !== "text-sm text-muted-foreground line-clamp-2 mt-1" ||
      /[\u0400-\u04ff]/.test(value)) return null;
  const heading = element.previousElementSibling;
  const label = heading?.firstElementChild;
  const badge = heading?.lastElementChild?.lastElementChild;
  if (label?.tagName !== "SPAN" || !label.getAttribute("data-tooltip-id")?.endsWith("-name") ||
      badge?.tagName !== "SPAN" || !badge.classList.contains("bg-purple-500/10")) return null;
  const provider = /^(?:Plugin|Плагин):\s+(.+)$/.exec(badge.textContent);
  return provider ? lookup(label.textContent, value, provider[1])?.[1] || null : null;
}

module.exports = { translateCustomizationBudget, translateSkillDescription };
