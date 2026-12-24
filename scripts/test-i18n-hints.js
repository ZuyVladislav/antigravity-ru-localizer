"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { translateAuditedUiCopy: translate } = require("../localize-antigravity-ru.js");
const { createI18nHintsTranslator } = require("./i18n-hints.js");
const spec = require("../dicts/i18n-hints-2.43.1.json");

const hint = createI18nHintsTranslator(spec);
const serialized = vm.runInNewContext("(" + createI18nHintsTranslator.toString() + ")")(spec);

// 1. Every literal in i18n-hints-2.42.0.json translates identically in Node and serialized VM
for (const [source, expected] of Object.entries(spec.literals)) {
  assert.equal(hint(source, true), expected, "Node literal mismatch: " + source);
  assert.equal(serialized(source, true), expected, "VM literal mismatch: " + source);
}

// 2. Every template preserves opaque paths and special replacement sequences ($&, $1, Unicode)
for (const frame of spec.templates) {
  let idx = 0;
  const values = [];
  const sample = frame.source.replace(/\$\{value\}/g, () => {
    const v = "KEEP_" + idx++ + "_C:/Example/O'Neil_$&_${99}";
    values.push(v);
    return v;
  });
  const expected = frame.translation.replace(/\$\{([0-9]+)\}/g, (_, s) => values[Number(s)]);
  const got = hint(sample, true);
  assert(got !== null, "Template missed: " + frame.source);
  for (const v of values) assert(got.includes(v), "Opaque value lost in template: " + frame.source + " => " + got);
  assert.equal(serialized(sample, true), got, "VM template mismatch: " + frame.source);
}

// 3. Key hidden hints, tooltips, AST strings, and Russian ICU plural forms (1, 2, 5, 21)
const checks = [
  ["Accept suggestion (Tab)", "Принять подсказку (Tab)"],
  ["Create a workspace to set the agent and environment for its conversations.",
   "Создайте рабочее пространство, чтобы задать агента и среду для его диалогов."],
  ["Rewinds the conversation in a new sandbox from the repository state.",
   "Перематывает разговор в новой песочнице из состояния репозитория."],
  ["Fork in New Sandbox", "Создать ответвление в новой песочнице"],
  ["Browser tools are disabled in this conversation.", "Инструменты браузера отключены в этом диалоге."],
  ["Link copied to clipboard", "Ссылка скопирована в буфер обмена"],
  ["Permissions & domains", "Разрешения и домены"],
  ["Using computer · Thinking…", "Использование компьютера · Обдумывание…"],
  ["Zoom 125%, reset to fit", "Масштаб 125%, сбросить по размеру окна"],
  ["Bounding box on page 4", "Выделенная область на странице 4"],
  ["Archive Old Chat", "Архивировать Old Chat"],
  ["3 waiting on you", "Ждут вашего ответа: 3"],
  ["1 result", "1 результат"],
  ["2 results", "2 результата"],
  ["5 results", "5 результатов"],
  ["21 results", "21 результат"],
  ["Allow for 1 minute", "Разрешить на 1 минуту"],
  ["Allow for 3 minutes", "Разрешить на 3 минуты"],
  ["Allow for 15 minutes", "Разрешить на 15 минут"],
  ["1 deletion (-)", "1 удаление (-)"],
  ["3 deletions (-)", "3 удаления (-)"],
  ["5 deletions (-)", "5 удалений (-)"],
  ["Marked 1 conversation as read", "1 диалог отмечен как прочитанный"],
  ["Marked 4 conversations as read", "4 разговора отмечены как прочитанные"],
  ["Imported 2 cookies from Chrome and reloaded example.org.",
   "Импортировано 2 файла cookie из Chrome, страница example.org обновлена."],
  ["Remote active (3)", "Удаленных устройств: 3"],
  ["Loading PDF viewer", "Загрузка просмотра PDF"],
  ["Your Gemini usage limits have been reset!", "Ваши лимиты использования Gemini сброшены!"],
  ["Imported 1 item.", "Импортирован 1 элемент."],
  ["Imported 3 items.", "Импортировано 3 элемента."],
  ["Imported 5 items.", "Импортировано 5 элементов."],
  ["Plugins (4)", "Плагины (4)"],
];
for (const [source, expected] of checks) {
  assert.equal(translate(source), expected, "Hint check failed for: " + source);
}

// 4. Protected models, modes, skills, and negative inputs MUST remain untouched
for (const keep of [
  "Gemini 4 Carbon",
  "Orchestrator (Carbon)",
  "Thinking",
  "Medium",
  "High",
  "Low",
  "Minimal",
  "Economy",
  "High accuracy",
  "mail-hub",
  "write-like-vlad",
  "An unknown new system notice",
  "Imported text for example.org from Alex.",
  "Couldn't switch to A: B: C",
]) {
  assert.equal(hint(keep, true), null, "i18n-hints touched protected text: " + keep);
}

// 5. Verify data-tooltip & aria-description and expanded native context menu in localize-antigravity-ru.js
const src = fs.readFileSync(path.join(__dirname, "..", "localize-antigravity-ru.js"), "utf8");
assert(src.includes('"data-tooltip"') && src.includes('"aria-description"'), "data-tooltip / aria-description missing in localize-antigravity-ru.js");
assert(src.includes('"open-in-preview:Open in Side Panel"') && src.includes('"copy-link:Copy Link"'), "Expanded context menu translations missing");

// 6. Verify expanded native context menu behavior for link submenu and browser menu (without touching unknown labels)
const startM = src.indexOf("function patchProjectContextMenu(");
const endM = src.indexOf("function patchMenu(");
assert(startM > 0 && endM > startM);
const helperSrc = src.slice(startM, endM);
const ctxFn = vm.runInNewContext(
  `(() => {
    const PROJECT_MENU_START = "/* START */";
    const PROJECT_MENU_END = "/* END */";
    const CONTEXT_MENU_BRIDGE = "showContextMenu: (items) => electron_1.ipcRenderer.invoke('window:show-context-menu', items),";
    const SUPPORTED_APP_VERSION = "2.43.1";
    const fail = (m) => { throw new Error(m); };
    ${helperSrc}
    return patchProjectContextMenu;
  })()`
);
const dict = {
  "Copy Project Name": "Копировать имя проекта",
  "Project Settings": "Настройки проекта",
  "Show in File Explorer": "Показать в Проводнике",
  "Reveal in Finder": "Показать в Finder",
  "Show in File Manager": "Показать в файловом менеджере",
  "Delete Project": "Удалить проект",
};
const patchedMenu = ctxFn("showContextMenu: (items) => electron_1.ipcRenderer.invoke('window:show-context-menu', items),", dict);
const bridge = vm.runInNewContext(`({${patchedMenu}})`, {
  electron_1: { ipcRenderer: { invoke: (_ch, items) => items } },
});
const linkMenu = [
  { id: "copy-link", label: "Copy Link", type: "normal" },
  {
    id: "link-context-menu-open-in", label: "Open In", type: "submenu",
    items: [
      { id: "open-in-preview", label: "Open in Side Panel", type: "normal" },
      { id: "open-in-builtin-browser", label: "Open in Built-in Browser", type: "normal" },
      { id: "link-context-menu-open-settings", label: "Link Settings", type: "normal" },
    ],
  },
  { id: "user-custom", label: "Copy Link", type: "normal" },
];
const mappedLink = bridge.showContextMenu(linkMenu);
assert.equal(mappedLink[0].label, "Копировать ссылку");
assert.equal(mappedLink[1].label, "Открыть в");
assert.equal(mappedLink[1].items[0].label, "Открыть на боковой панели");
assert.equal(mappedLink[1].items[1].label, "Открыть во встроенном браузере");
assert.equal(mappedLink[1].items[2].label, "Настройки ссылок");
assert.equal(mappedLink[2].label, "Copy Link", "Unknown id must stay untouched");

const webMenu = [
  { id: "back", label: "Back", type: "normal" },
  { id: "reload", label: "Reload", type: "normal" },
  { id: "comment", label: "Comment", type: "normal" },
  { id: "quote", label: "Quote", type: "normal" },
  { id: "save-image", label: "Save Image", type: "normal" },
];
assert.deepEqual(bridge.showContextMenu(webMenu).map((i) => i.label), [
  "Назад", "Обновить", "Комментировать", "Цитировать", "Сохранить изображение",
]);

console.log(
  `i18n hints passed: ${Object.keys(spec.literals).length} literals, ${spec.templates.length} templates, ${spec.plurals.length} ICU plurals, context menus and protected terms verified.`
);
