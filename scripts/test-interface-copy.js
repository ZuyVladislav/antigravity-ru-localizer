"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { translateAuditedUiCopy: translate } = require("../localize-antigravity-ru.js");
const createTemplates = require("./interpolated-copy.js");
const count = require("./ui-counts.js");
const { translateUiFragment } = require("./ui-fragments.js");
const { mergeModelCopies } = require("./audit-runtime-ui.js");
const { audit } = require("./audit-structural-ui.js");
const specs = require("../dicts/ui-template-copy-2.32.1.json");
const catalog = require("../dicts/catalog-copy-2.32.1.json");
const marketplace = require("../dicts/marketplace-copy-2.32.1.json");
const templateTranslator = createTemplates(specs);
const serialized = vm.runInNewContext("(" + createTemplates.toString() + ")")(specs);

for (const spec of specs) {
  let index = 0;
  const values = [];
  const source = spec.source.replace(/\$\{value\}/g, () => {
    const value = "KEEP_" + index++ + "_C:/" + String.fromCharCode(0x451) + "/O'Neil  $&_${999}_<data>";
    values.push(value);
    return value;
  });
  const expected = spec.translation.replace(/\$\{([0-9]+)\}/g, (_, slot) => values[Number(slot)]);
  assert.equal(templateTranslator(source, spec.scope), expected);
  assert.equal(serialized(source, spec.scope), expected, "Renderer serialization lost a dependency or opaque value");
  for (const value of values) assert(expected.includes(value), "Opaque Unicode or path value changed");
  if (spec.scope === "activity") assert.equal(templateTranslator(source), null, "Activity frame escaped its scope");
}
assert.throws(() => createTemplates([{ source: "Value ${value}", translation: "Missing value" }]));
assert.equal(templateTranslator("An unknown new system notice"), null);
assert.equal(templateTranslator("Your Plan: value\nPRIVATE_INPUT"), null);

const golden = [
  ["Version 2.38.0", "Версия 2.38.0"],
  ["Queued Messages", "Сообщения в очереди"],
  ["Sends after agent finishes working", "Отправка после текущей задачи"],
  ["Fast", "Быстрая"],
  ["Carbon that may offload routine steps to Hydrogen. Same Carbon-level quality, fewer tokens used.", "Carbon может передавать обычные шаги модели Hydrogen. Качество остается на уровне Carbon, а расход токенов снижается."],
  ["Argon that may offload routine steps to Hydrogen. Same Argon-level quality, fewer tokens used.", "Argon может передавать обычные шаги модели Hydrogen. Качество остается на уровне Argon, а расход токенов снижается."],
  ["No matching workspaces", "Нет подходящих рабочих пространств"],
  ["No remote projects", "Нет удаленных проектов"],
  ["Runs on this machine", "Выполняется на этом компьютере"],
  ["Runs in a cloud environment", "Выполняется в облаке"],
  ["Enable read_file tool for Main", "Включить инструмент «read_file» для «Main»"],
  ["Show 2 more subagents", "Показать других субагентов (2)"],
  ["Your agent’s ability to execute commands is also controlled by enterprise security policies.", "Возможность агента выполнять команды также регулируется политиками безопасности организации."],
];
for (const [source, expected] of golden) assert.equal(translate(source), expected);
for (const name of ["Gemini 4 Carbon", "Orchestrator (Carbon)", "Thinking", "High", "mail-hub", "write-like-vlad"]) assert.equal(translate(name), null, "Model or skill identity changed");

const counters = [
  ["1 second", "1 секунда"], ["2 seconds", "2 секунды"], ["11 seconds", "11 секунд"],
  ["21 comments", "21 комментарий"], ["4 questions", "4 вопроса"], ["5 accounts", "5 аккаунтов"],
  ["2 / 12 rows", "Строки: 2 из 12"], ["Step 2 of 5", "Шаг 2 из 5"],
  ["1 Comment", "1 комментарий"], ["15 Comments", "15 комментариев"],
  ["2 Files With Changes", "Файлов с изменениями: 2"],
  ["2 Help · 3 Side Questions", "Подсказок: 2 · Дополнительных вопросов: 3"],
  ["View 2 help items and 1 side question", "Показать подсказки (2) и дополнительные вопросы (1)"],
  ["Reset 3 overrides", "Сбросить переопределения (3)"], ["Show 2 breakdowns", "Показать детализацию (2)"],
  ["Push 2 commits to origin/main", "Отправить коммиты (2) в origin/main"],
  ["Submit (Ctrl+Enter)", "Отправить (Ctrl+Enter)"],
];
for (const [source, expected] of counters) assert.equal(count(source), expected);
assert.equal(count("2 seconds\nPRIVATE_VALUE"), null);

for (const entry of catalog) {
  const source = entry.nameSuffix ? entry.source + "Example Person" + entry.nameSuffix : entry.source;
  assert.equal(translate(source + " More details."), entry.translation);
  assert.equal(translate(source + "..."), entry.translation);
  assert.equal(translate(entry.id), null, "Skill identifier changed");
}
assert.equal(marketplace.length, 41);
for (const entry of marketplace) {
  for (const source of [entry.source, ...(entry.aliases || [])]) {
    assert.equal(translate(source), entry.translation, "A complete catalog description lost to an action prefix");
    assert.equal(translate(source + " More details."), entry.translation);
    assert.equal(translate(source + "..."), entry.translation);
    assert.equal(translate(source + "…"), entry.translation);
  }
  assert.equal(translate(entry.id), null, "A marketplace identifier changed");
}
assert.equal(translate("Connect C:/PRIVATE_PATH/O'Neil"), "Подключить C:/PRIVATE_PATH/O'Neil", "Unrelated action labels lost their opaque value");
const fastAudit = mergeModelCopies([{ providerFound:true, notificationCards:0, modelLabels:["Gemini 3.8 Flash (Medium)"], rows:[{model:"Gemini 3.8 Flash (Medium)",field:"tagTitle",text:"Fast"}] }]);
assert.equal(fastAudit.rows[0].translation, "Быстрая");
assert.equal(fastAudit.rows[0].preservedMode, false, "The speed badge must be localized");
assert.equal(fastAudit.missing.length, 0);
assert.equal(translateUiFragment("with", [{ text: "PRIVATE_project_name" }]), null);
assert.equal(translateUiFragment("and", [{ text: "Terms of Service and Privacy Policy" }]), "и");
assert.equal(translateUiFragment("in ExampleProduct", [{ text: "Plugins are packaged collections of skills and MCPs to help the Agent in ExampleProduct work with Google developer products." }]), "в ExampleProduct");

const modelRows = Object.freeze([{ model: "Orchestrator (Carbon)", field: "tagDescription", text: golden[1][0] }]);
const unloaded = { providerFound: false, notificationCards: 0, rows: [], modelLabels: [] };
const loaded = { providerFound: true, notificationCards: 0, rows: modelRows, modelLabels: ["Orchestrator (Carbon)"] };
const merged = mergeModelCopies([unloaded, loaded, loaded]);
assert.equal(merged.providerFound, true);
assert.equal(merged.rows.length, 1);
assert.equal(merged.serverModelsInspected, 1);
assert.equal(merged.rendererTargetsInspected, 3);
assert.equal(merged.missing.length, 0);
assert.equal(merged.modelLabels[0], "Orchestrator (Carbon)");

const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, "../dicts/structural-ui-2.32.1.json"), "utf8"));
const fixture = "React.createElement('div',null,'Reopen Closed Tab',true?'Save Video':'Download image');({title:'Don\\'t enter corp passwords'});React.createElement('p',null,`New unreviewed frame ${value}`);({label:'New unreviewed label'});";
const structural = audit(fixture, baseline);
assert.equal(structural.exactReviewedSource, false, "Synthetic evidence was accepted as the reviewed vendor source");
assert.equal(structural.missingLiterals.length, 1);
assert.equal(structural.missingTemplates.length, 1);
assert(structural.literalRows.some(row => row.source === "Don't enter corp passwords" && row.translation === "Не вводите корпоративные пароли"));
console.log("Interface copy passed: new model descriptions, version, counters, complete frames, Unicode/path preservation, catalog summaries, multi-window audit and structural unknown-copy detection.");

// 2.32.1 release frames: keep identifiers and actions readable without broad rewrites.
for (const [source, expected] of [
  ["Toggle Word Wrap (Alt+Z)", "Переключить перенос строк (Alt+Z)"],
  ["Filter skills and rules: All", "Фильтр навыков и правил: Все"],
  ["No remote branches", "Нет удаленных веток"],
  ["Remove file", "Удалить файл"],
  ["Hide O'Neil/path from this list", "Скрыть O'Neil/path из этого списка"],
  ["Show Demo in the list again", "Снова показать Demo в списке"],
  ["Connected to host:2222", "Подключено к host:2222"],
  ["Microphone access for Demo was denied. Quit and reopen the app to be asked again.", "Доступ к микрофону для Demo запрещен. Закройте и снова откройте приложение, чтобы повторно запросить разрешение."],
]) assert.equal(translate(source), expected);

const reviewedCopy = require("../dicts/ui-copy-2.43.1.json");
const {
  createReviewedTemplateTranslator, translateModelSelectorLabel, translateModelEffort,
  translateOrchestratorPlanner, translateRelativeTimestamp, translateGreeting,
} = require("./reviewed-ui.js");
const reviewedTemplate = createReviewedTemplateTranslator(reviewedCopy.templates, createTemplates);
assert.equal(Object.keys(reviewedCopy.literals).length, 1225);
assert.equal(reviewedCopy.templates.length, 198);
assert.equal(translate("Show in Sidebar (3/5)"), "Показать на боковой панели (3/5)");
for (const [source, expected] of Object.entries(reviewedCopy.literals)) assert.equal(translate(source), expected, source);
for (const frame of reviewedCopy.templates) {
  const values = Array.from(frame.source.matchAll(/\x24\{value\}/g), (_, index) => "C:/Example/O'Neil " + index + " $&.txt");
  let index = 0;
  const source = frame.source.replace(/\x24\{value\}/g, () => values[index++]);
  const expected = frame.translation.replace(/\x24\{([0-9]+)\}/g, (_, slot) => values[Number(slot)]);
  assert.equal(translate(source), expected, source);
}
assert.equal(reviewedTemplate("Couldn't switch to A: B: C"), null);
assert.equal(reviewedTemplate("Searching as Example"), null);
assert.equal(reviewedTemplate("Searching as Example", true), "Поиск от имени Example");
assert.equal(translate("Worked for 2m"), "Время работы: 2мин.");

const model = "Gemini 4 Neon Extra High · 1M";
const note = "Applies to /btw and messages sent after this turn";
assert.equal(translateModelSelectorLabel("Select model, current: " + model + ". " + note, model, translate),
  "Выбрать модель. Текущая модель: " + model + ". Модель применяется к /btw и следующим сообщениям");
assert.equal(translateModelSelectorLabel("Select model, current: " + model + ". Custom description", model, translate), null);
assert.equal(translateModelEffort("Extra High · 1M"), "Очень высокий · 1M");
assert.equal(translateModelEffort("Gemini 4 Neon Extra High"), null);
assert.equal(translate("Leaving Soon"), "Скоро отключат");
assert.equal(translate("This model is leaving soon."), "Эта модель скоро станет недоступна.");
assert.equal(translateOrchestratorPlanner("Gemini 4 Neon Extra High"), "Gemini 4 Neon Очень высокий");
assert.equal(translateOrchestratorPlanner("Gemini 4 Neon Medium"), "Gemini 4 Neon Средний");
assert.equal(translateOrchestratorPlanner("Gemini 4 Neon"), null);
assert.equal(translateRelativeTimestamp("4m ago", true), "4 мин. назад");
assert.equal(translateRelativeTimestamp("just now", true), "только что");
assert.equal(translateRelativeTimestamp("4m ago", false), null);
assert.equal(translateGreeting("Welcome back, Alex. Where should we pick up?"), "С возвращением, Alex! С чего продолжим?");
assert.equal(translateGreeting("Welcome back. Where should we pick up?"), "С возвращением! С чего продолжим?");

assert.equal(translate("Out of quota · resets in 2h 15m"), "Лимит исчерпан · сброс через 2 ч. 15 мин.");
assert.equal(translate("Context window about 92% full, compacted since the last response"), "Заполнено около 92% окна контекста. После последнего ответа контекст был сжат.");
assert.equal(translate("Instructions and tools"), "Инструкции и инструменты");
assert.equal(translate("Context window 36% full"), "Заполнено 36% окна контекста");
assert.equal(translate("75% used"), "Занято 75%");
assert.equal(translate("63% left"), "Осталось 63%");
assert.equal(translate("0% left"), "Осталось 0%");
assert.equal(translate("2h 15m left"), "Осталось 2 ч. 15 мин.");
assert.equal(translate("Weekly limit, resets in 1d 4h"), "Недельный лимит, сброс через 1 д. 4 ч.");
assert.equal(translate("5h limit, resets in 2h 54m"), "Лимит на 5 часов, сброс через 2 ч. 54 мин.");
assert.equal(
  translate("(Preview & Quota Heavy) Run a swarm: several agents working in parallel on one task, each in its own conversation, collaborating through a shared message board. Use when the work splits into pieces that can be done at the same time, or when a second pair of eyes should check the first pair's work."),
  "(Предпросмотр, высокий расход квоты) Запускает несколько агентов параллельно над одной задачей с общей доской сообщений."
);

assert.equal(translate("Select Chrome profile"),"Выбрать профиль Chrome");
assert.equal(translate("Gemini quota restored to 100%!"),"Лимит Gemini восстановлен до 100%!");
assert.equal(translate("For speed and efficiency in execution tasks"),"Для быстрого и эффективного выполнения задач");
assert.equal(translate("For most deep reasoning and complex problems"),"Для самых сложных задач, требующих глубоких рассуждений");
assert.equal(translate("For your hardest, long-horizon tasks"),"Для самых сложных и длительных задач");
assert.equal(translate("Argon that may offload routine steps to Hydrogen. Same Argon-level quality, fewer tokens used."),"Argon может передавать обычные шаги модели Hydrogen. Качество остается на уровне Argon, а расход токенов снижается.");
assert.equal(translate("Neon that may offload routine steps to Hydrogen. Same Neon-level quality, fewer tokens used."),"Neon может передавать обычные шаги модели Hydrogen. Качество остается на уровне Neon, а расход токенов снижается.");
assert.equal(translate("Carbon that may offload routine steps to Hydrogen. Same Carbon-level quality, fewer tokens used."),"Carbon может передавать обычные шаги модели Hydrogen. Качество остается на уровне Carbon, а расход токенов снижается.");

assert.equal(translate("Imported 3 cookies for 2 sites; couldn't import example.net, other.test."), "Импортировано файлов cookie: 3. Сайтов: 2. Не удалось импортировать для example.net, other.test.");
assert.equal(translate("Imported 1 cookie for example.org from Alex. No cookies found for example.net in Chrome."), "Импортировано файлов cookie: 1. Сайт: example.org. Профиль: Alex. В Chrome нет файлов cookie для example.net.");
assert.equal(translate("Couldn't import cookies for example.org. Try again."), "Не удалось импортировать файлы cookie для example.org. Повторите попытку.");
assert.equal(translate("Show Example in sidebar"), "Показать «Example» в боковой панели");
assert.equal(translate("Hide Example from sidebar"), "Скрыть «Example» в боковой панели");
assert.equal(translate("Imported 3 cookies for 2 sites from Demo $&."), "Импортировано файлов cookie: 3. Сайтов: 2. Профиль: Demo $&.");
assert.equal(translate("Imported text for example.org from Alex."), null);
