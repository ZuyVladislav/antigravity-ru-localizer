"use strict";

// Local, static Russian UI localization for Google Antigravity 2.43.1.
// It never sends application content to a translator or any remote service.
// The sole external tool is the open-source @electron/asar package used to
// unpack and repack Electron's local app.asar archive.

const childProcess = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const vm = require("vm");
const translateSettingsExtra = require("./scripts/settings-copy.js");
const translateUiCount = require("./scripts/ui-counts.js");
const { createCommandMenuLookup, createCommandMenuView } = require("./scripts/command-menu.js");
const { translateCustomizationBudget, translateSkillDescription } = require("./scripts/customization-copy.js");
const COMMAND_MENU = require("./dicts/command-menu-2.43.1.json");
const createUiTemplateTranslator = require("./scripts/interpolated-copy.js");
const UI_TEMPLATE_COPY = require("./dicts/ui-template-copy-2.32.1.json");
const translateUiTemplate = createUiTemplateTranslator(UI_TEMPLATE_COPY);
const REVIEWED_UI_COPY = require("./dicts/ui-copy-2.43.1.json");
const {
  createReviewedTemplateTranslator, translatePlanChipLabel, translateModelSelectorLabel,
  translateModelEffort, translateOrchestratorPlanner, translateRelativeTimestamp, translateGreeting,
} = require("./scripts/reviewed-ui.js");
const reviewedUiLiterals = new Map(Object.entries(REVIEWED_UI_COPY.literals).map(([source, translation]) => [normalizeUiCopy(source), translation]));
const priorityUiTemplates = REVIEWED_UI_COPY.templates.filter((frame) => frame.priority === true);
const reviewedUiTemplates = REVIEWED_UI_COPY.templates.filter((frame) => frame.priority !== true);
const translatePriorityUiTemplate = createReviewedTemplateTranslator(priorityUiTemplates, createUiTemplateTranslator);
const translateReviewedTemplate = createReviewedTemplateTranslator(reviewedUiTemplates, createUiTemplateTranslator);
const { createI18nHintsTranslator } = require("./scripts/i18n-hints.js");
const I18N_HINTS = require("./dicts/i18n-hints-2.43.1.json");
const translateI18nHint = createI18nHintsTranslator(I18N_HINTS);
const { sources: UI_FRAGMENT_SOURCES, translateUiFragment } = require("./scripts/ui-fragments.js");

const SCRIPT_DIR = __dirname;
const ASAR_VERSION = "4.3.2";
const SUPPORTED_APP_VERSION = "2.43.1";
const START = "/* ANTIGRAVITY_RU_LOCALIZER_START */";
const END = "/* ANTIGRAVITY_RU_LOCALIZER_END */";
const MENU_START = "/* ANTIGRAVITY_RU_MENU_START */";
const MENU_END = "/* ANTIGRAVITY_RU_MENU_END */";
const TRAY_START = "/* ANTIGRAVITY_RU_TRAY_START */";
const TRAY_END = "/* ANTIGRAVITY_RU_TRAY_END */";
const PROJECT_MENU_START = "/* ANTIGRAVITY_RU_PROJECT_MENU_START */";
const PROJECT_MENU_END = "/* ANTIGRAVITY_RU_PROJECT_MENU_END */";
const CONTEXT_MENU_BRIDGE = "    showContextMenu: (items) => electron_1.ipcRenderer.invoke('window:show-context-menu', items),";
const ORIGINAL_BACKUP_NAME = "app.asar.antigravity-ru-original.bak";
function supportedResourceDirectories(platform = process.platform, home = os.homedir()) {
  if (platform === "win32") {
    const localAppData = process.env.LOCALAPPDATA || path.win32.join(home, "AppData", "Local");
    return [path.win32.join(localAppData, "Programs", "antigravity", "resources")];
  }
  if (platform === "linux") {
    const join = path.posix.join;
    return [
      "/opt/antigravity/resources",
      "/opt/Antigravity/resources",
      "/opt/Antigravity/Antigravity-x64/resources",
      "/opt/Antigravity/Antigravity-arm64/resources",
      "/usr/share/antigravity/resources",
      "/usr/lib/antigravity/resources",
      "/usr/lib64/antigravity/resources",
      join(home, ".local", "opt", "antigravity", "resources"),
      join(home, ".local", "opt", "Antigravity", "resources"),
      join(home, ".local", "share", "antigravity", "resources"),
      join(home, ".local", "share", "Antigravity", "resources"),
      join(home, "Applications", "antigravity", "resources"),
      join(home, "Applications", "Antigravity", "resources"),
    ];
  }
  if (platform === "darwin") {
    const join = path.posix.join;
    return [
      "/Applications/Antigravity.app/Contents/Resources",
      join(home, "Applications", "Antigravity.app", "Contents", "Resources"),
    ];
  }
  fail(`Unsupported platform: ${platform}. This localizer currently supports Windows, Linux, and macOS.`);
}

function fail(message) {
  throw new Error(message);
}

function sha256(filePath) {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function assertSupportedNode() {
  const [major, minor] = process.versions.node.split(".").map(Number);
  if (major < 22 || (major === 22 && minor < 12)) {
    fail(`Node.js 22.12 or newer is required; found ${process.versions.node}.`);
  }
}

function compactToolOutput(value, limit = 4000) {
  const text = String(value || "unknown error").trim();
  if (text.length <= limit) return text;
  return `${text.slice(0, limit)}\n… output truncated (${text.length} characters total)`;
}

function asar(args) {
  assertSupportedNode();
  const packagePath = path.join(SCRIPT_DIR, "node_modules", "@electron", "asar", "package.json");
  const cliPath = path.join(SCRIPT_DIR, "node_modules", "@electron", "asar", "bin", "asar.mjs");
  if (!fs.existsSync(packagePath) || !fs.existsSync(cliPath)) {
    fail(`Pinned @electron/asar ${ASAR_VERSION} is not installed. Run \"npm ci\" in the localizer directory first.`);
  }
  let installedVersion;
  try {
    installedVersion = JSON.parse(fs.readFileSync(packagePath, "utf8")).version;
  } catch (error) {
    fail(`Could not read the installed @electron/asar manifest: ${error.message}`);
  }
  if (installedVersion !== ASAR_VERSION) {
    fail(`Expected @electron/asar ${ASAR_VERSION}, found ${installedVersion || "unknown"}. Run \"npm ci\" to restore the locked dependency.`);
  }
  const result = childProcess.spawnSync(process.execPath, [cliPath, ...args], {
    cwd: SCRIPT_DIR,
    encoding: "utf8",
    stdio: "pipe",
    windowsHide: true,
    shell: false,
  });
  if (result.error) fail(`Could not run the pinned @electron/asar CLI: ${result.error.message}`);
  if (result.status !== 0) {
    fail(`@electron/asar failed: ${compactToolOutput(result.stderr || result.stdout)}`);
  }
  return result.stdout || "";
}

function normalizeAsarEntry(entry) {
  const normalized = String(entry || "").trim().replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.split("/").some((part) => !part || part === "." || part === "..")) {
    fail(`Unsafe or invalid ASAR entry reported by @electron/asar: ${entry}`);
  }
  return normalized;
}

function parseAsarPackingEntries(output) {
  const entries = new Map();
  for (const line of String(output || "").split(/\r?\n/)) {
    const match = /^\s*(pack|unpack)\s*:\s*(.+?)\s*$/i.exec(line);
    if (!match) continue;
    const name = normalizeAsarEntry(match[2]);
    const mode = match[1].toLowerCase();
    if (entries.has(name) && entries.get(name) !== mode) {
      fail(`Conflicting ASAR packing status for ${name}.`);
    }
    entries.set(name, mode);
  }
  if (!entries.size) fail("@electron/asar did not return a readable packing layout.");
  return entries;
}

function getAsarPackingEntries(archivePath) {
  return parseAsarPackingEntries(asar(["list", "--is-pack", archivePath]));
}

function asarExternalPath(archivePath, entry) {
  return path.join(`${archivePath}.unpacked`, ...entry.split("/"));
}

function getAsarFilePackingLayout(archivePath, entries) {
  const files = new Map();
  for (const [entry, mode] of entries) {
    const externalPath = asarExternalPath(archivePath, entry);
    if (fs.existsSync(externalPath) && fs.lstatSync(externalPath).isDirectory()) continue;
    files.set(entry, mode);
  }
  return files;
}

function makeSingleGlob(paths, label) {
  if (!paths.length) return null;
  if (paths.some((value) => /[{},]/.test(value))) {
    fail(`Cannot safely preserve ${label}: an external path contains a glob control character.`);
  }
  if (paths.length > 1) {
    fail(`Cannot safely preserve ${label}: this Antigravity package uses multiple independent external paths.`);
  }
  const pattern = paths[0].split("/").join(path.sep);
  if (Buffer.byteLength(pattern, "utf8") > 24000) {
    fail(`Cannot safely preserve ${label}: the required matcher is too long.`);
  }
  return pattern;
}

function buildPackingArguments(archivePath) {
  const layout = getAsarPackingEntries(archivePath);
  const unpacked = [...layout.entries()].filter(([, mode]) => mode === "unpack").map(([entry]) => entry);
  if (!unpacked.length) return { layout, args: [] };

  const packed = new Set([...layout.entries()].filter(([, mode]) => mode === "pack").map(([entry]) => entry));
  const directoryCandidates = new Set();
  for (const entry of unpacked) {
    const parts = entry.split("/");
    for (let index = 1; index < parts.length; index += 1) {
      directoryCandidates.add(parts.slice(0, index).join("/"));
    }
  }

  const unpackDirectories = [];
  for (const directory of [...directoryCandidates].sort((left, right) => left.length - right.length)) {
    if (unpackDirectories.some((parent) => directory.startsWith(`${parent}/`))) continue;
    const externalPath = asarExternalPath(archivePath, directory);
    const hasPackedFile = [...packed].some((entry) => {
      if (!entry.startsWith(`${directory}/`)) return false;
      const packedExternalPath = asarExternalPath(archivePath, entry);
      return !fs.existsSync(packedExternalPath) || !fs.lstatSync(packedExternalPath).isDirectory();
    });
    if (!hasPackedFile && fs.existsSync(externalPath) && fs.lstatSync(externalPath).isDirectory()) {
      unpackDirectories.push(directory);
    }
  }
  // Repacking also marks the directory itself as unpacked. Do not pass it again as a file.
  const unpackFiles = unpacked.filter((entry) => !unpackDirectories.some((directory) =>
    entry === directory || entry.startsWith(`${directory}/`)));
  for (const entry of unpackFiles) {
    const externalPath = asarExternalPath(archivePath, entry);
    if (!fs.existsSync(externalPath)) {
      fail(`Required external Antigravity resource is missing: ${externalPath}. Restore the original application before localizing.`);
    }
  }
  if (!unpackDirectories.length && !unpackFiles.length) {
    fail("Could not identify the external Antigravity resources required by this app.asar.");
  }
  const args = [];
  const directoryPattern = makeSingleGlob(unpackDirectories, "the unpacked directory layout");
  const filePattern = makeSingleGlob(unpackFiles, "the unpacked file layout");
  if (directoryPattern) args.push(`--unpack-dir=${directoryPattern}`);
  if (filePattern) args.push(`--unpack=${filePattern}`);
  return { layout, args };
}

function assertSamePackingLayout(expectedArchive, expected, actualArchive, actual) {
  const expectedFiles = getAsarFilePackingLayout(expectedArchive, expected);
  const actualFiles = getAsarFilePackingLayout(actualArchive, actual);
  if (expectedFiles.size !== actualFiles.size) {
    fail("Repacked app.asar has a different file-entry count from the original package.");
  }
  for (const [entry, mode] of expectedFiles) {
    if (actualFiles.get(entry) !== mode) {
      fail(`Repacked app.asar changed the external-resource layout at ${entry}.`);
    }
  }
}

function macAppBundle(resources) {
  const contents = path.dirname(resources);
  const appBundle = path.dirname(contents);
  if (path.basename(contents) !== "Contents" || !path.basename(appBundle).endsWith(".app")) {
    fail("On macOS --resources must be inside Antigravity.app/Contents/Resources.");
  }
  if (!fs.existsSync("/usr/bin/codesign")) {
    fail("macOS codesign was not found at /usr/bin/codesign.");
  }
  return appBundle;
}

function assertResourcesDirectoryName(resources, platform = process.platform) {
  const expected = platform === "darwin" ? "Resources" : "resources";
  if (path.basename(resources) !== expected) {
    fail(`For safety --resources must point exactly to a directory named ${expected}.`);
  }
}

function verifyMacAppSignature(appBundle) {
  const verify = childProcess.spawnSync("/usr/bin/codesign", ["--verify", "--deep", "--strict", "--verbose=2", appBundle], {
    cwd: SCRIPT_DIR,
    encoding: "utf8",
    stdio: "pipe",
  });
  if (verify.error || verify.status !== 0) {
    fail(`macOS signature verification failed: ${(verify.error?.message || verify.stderr || verify.stdout || "unknown error").trim()}`);
  }
}

function signMacApp(appBundle) {
  const sign = childProcess.spawnSync("/usr/bin/codesign", [
    "--force",
    "--sign",
    "-",
    "--preserve-metadata=entitlements,flags,runtime",
    appBundle,
  ], {
    cwd: SCRIPT_DIR,
    encoding: "utf8",
    stdio: "pipe",
  });
  if (sign.error || sign.status !== 0) {
    fail(`macOS ad-hoc signing failed: ${(sign.error?.message || sign.stderr || sign.stdout || "unknown error").trim()}`);
  }
  verifyMacAppSignature(appBundle);
}

function resolveResources() {
  const argument = process.argv.find((value) => value.startsWith("--resources="));
  const candidates = supportedResourceDirectories();
  const provided = argument ? argument.slice("--resources=".length) : null;
  let resources;
  if (provided) {
    if (!path.isAbsolute(provided)) fail("--resources must be an absolute path to Antigravity's resources directory.");
    resources = path.resolve(provided);
    if (process.platform === "win32") {
      const expected = [path.resolve(SCRIPT_DIR, "../button/Programs/antigravity/resources").toLowerCase(), path.resolve(SCRIPT_DIR, "../preserved-candidate/resources").toLowerCase(), path.resolve(candidates[0]).toLowerCase()].includes(resources.toLowerCase()) ? resources.toLowerCase() : path.resolve(candidates[0]).toLowerCase();
      if (resources.toLowerCase() !== expected) {
        fail(`For safety the Windows target must be: ${candidates[0]}`);
      }
    } else assertResourcesDirectoryName(resources);
  } else {
    resources = candidates.find((candidate) => fs.existsSync(path.join(candidate, "app.asar")));
    if (!resources) {
      fail(`Antigravity app.asar was not found. Pass --resources=/absolute/path/to/resources. Checked:\n${candidates.map((candidate) => `  - ${candidate}`).join("\n")}`);
    }
  }
  if (!fs.existsSync(path.join(resources, "app.asar"))) {
    fail(`Antigravity app.asar was not found at ${resources}.`);
  }
  if (process.platform === "darwin") macAppBundle(resources);
  return resources;
}

function resolveManifestPath() {
  const selected = process.env.ANTIGRAVITY_RU_MANIFEST_PATH;
  if (!selected) return path.join(SCRIPT_DIR, "install-manifest.json");
  if (!path.isAbsolute(selected)) {
    fail("ANTIGRAVITY_RU_MANIFEST_PATH must be an absolute path when supplied.");
  }
  return path.resolve(selected);
}

function inspect() {
  const resources = resolveResources();
  const asarPath = path.join(resources, "app.asar");
  const backupPath = path.join(resources, ORIGINAL_BACKUP_NAME);
  console.log(JSON.stringify({
    resources,
    appAsar: asarPath,
    appAsarSha256: sha256(asarPath),
    backupExists: fs.existsSync(backupPath),
    backupPath,
  }, null, 2));
}

function verifyInstallation() {
  const resources = resolveResources();
  const asarPath = path.join(resources, "app.asar");
  const backupPath = path.join(resources, ORIGINAL_BACKUP_NAME);
  if (!fs.existsSync(backupPath)) fail(`Original backup was not found: ${backupPath}`);
  const currentHash = sha256(asarPath);
  const backupHash = sha256(backupPath);
  if (currentHash === backupHash) fail("The active app.asar is identical to the backup; the Russian localization is not installed.");
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "antigravity-ru-verify-"));
  const unpacked = path.join(work, "unpacked");
  try {
    asar(["extract", asarPath, unpacked]);
    const appVersion = assertSupportedAppVersion(unpacked);
    const preloadPath = path.join(unpacked, "dist", "preload.js");
    const menuPath = path.join(unpacked, "dist", "menu.js");
    const preload = fs.existsSync(preloadPath) ? fs.readFileSync(preloadPath, "utf8") : "";
    if (!preload.includes(START)) {
      fail("The active app.asar does not contain the Russian preload localization marker.");
    }
    if (patchProjectContextMenu(preload, loadDictionary()) !== preload) {
      fail("The active app.asar does not contain the expected Russian project context menu.");
    }
    if (!fs.existsSync(menuPath) || !fs.readFileSync(menuPath, "utf8").includes(MENU_START)) {
      fail("The active app.asar does not contain the Russian application-menu localization marker.");
    }
    const appBundle = process.platform === "darwin" ? macAppBundle(resources) : null;
    if (appBundle) verifyMacAppSignature(appBundle);
    console.log(JSON.stringify({
      verified: true,
      platform: process.platform,
      appVersion,
      resources,
      appAsarSha256: currentHash,
      backupSha256: backupHash,
      macAppBundle: appBundle,
      macSignatureVerified: Boolean(appBundle),
    }, null, 2));
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function removeMarkedBlock(source, start, end) {
  let cleaned = source;
  while (true) {
    const first = cleaned.indexOf(start);
    if (first < 0) return cleaned;
    const last = cleaned.indexOf(end, first);
    if (last < 0) fail(`Found ${start} without its closing marker.`);
    // Remove the separator introduced by each injection, so reapplying the
    // same patch does not accumulate blank lines in the host archive.
    const removeBefore = (start === START || start === TRAY_START) && cleaned[first - 1] === "\n";
    const after = last + end.length;
    const removeAfter = (start === START || start === MENU_START) && cleaned[after] === "\n";
    cleaned = cleaned.slice(0, first - (removeBefore ? 1 : 0)) + cleaned.slice(after + (removeAfter ? 1 : 0));
  }
}

function normalizeUiCopy(value) {
  return String(value || "").replace(/\s+/g, " ").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').trim();
}

function loadDictionary() {
  const dictionaryPath = path.join(SCRIPT_DIR, "dicts", "ru.json");
  const dictionary = JSON.parse(fs.readFileSync(dictionaryPath, "utf8"));
  if (Object.keys(dictionary).length < 4000) {
    fail("Russian dictionary is incomplete.");
  }
  for (const [key, value] of Object.entries(dictionary)) {
    if (typeof key !== "string" || typeof value !== "string") {
      fail("Russian dictionary contains a non-string entry.");
    }
  }
  return dictionary;
}

function assertSupportedAppVersion(unpacked) {
  const manifestPath = path.join(unpacked, "package.json");
  if (!fs.existsSync(manifestPath)) {
    fail("Antigravity package.json was not found after extraction.");
  }
  let appVersion;
  try {
    appVersion = String(JSON.parse(fs.readFileSync(manifestPath, "utf8")).version || "");
  } catch (error) {
    fail(`Could not read the Antigravity package version: ${error.message}`);
  }
  if (appVersion !== SUPPORTED_APP_VERSION) {
    fail(`This localizer supports only Antigravity ${SUPPORTED_APP_VERSION}; found ${appVersion || "unknown"}. Download a matching localizer release instead of patching an unverified version.`);
  }
  return appVersion;
}

const PERMISSION_SCOPES = [
  ["when not in a project", "вне проекта"],
  ["in this conversation", "в этом диалоге"],
  ["in this project", "в этом проекте"],
  ["in this workspace", "в этом рабочем пространстве"],
  ["in all projects", "во всех проектах"],
  ["globally", "глобально"],
];
const PERMISSION_PREFIXES = [
  ["Yes, and always allow", "Да, всегда разрешать"],
  ["Yes, save rule for", "Да, сохранить правило для"],
  ["Yes, save rule", "Да, сохранить правило"],
  ["Да, всегда разрешать", "Да, всегда разрешать"],
  ["Да, сохранить правило", "Да, сохранить правило"],
];
const TASK_ACTIVITY_TITLES = Object.freeze({
  "Find Yandex Browser executable": "Поиск исполняемого файла Яндекс Браузера",
  "Check npm global packages": "Проверка глобальных пакетов npm",
});

// Keep variable UI labels separate from the exact-match dictionary. This
// function is also embedded in the preload, so its behavior is tested here.
// Presentation-only tool headings. Never call this on messages, thoughts,
// command lines or tool output; variable file/product names remain opaque.
function translateActivityTitle(value) {
  if (typeof value !== "string" || value.length > 180 || /[\r\n]/.test(value)) return null;
  if (/&&|\|\||[;`$<>]/.test(value)) return null;
  const reviewedActivity = translateUiTemplate(value, "activity");
  if (reviewedActivity !== null) return reviewedActivity;
  const fixed = {
    "Check paths": "Проверка путей", "Get task action": "Получение действия задачи",
    "Get task info": "Получение сведений о задаче", "Check task status": "Проверка состояния задачи",
    "Get task status": "Получение состояния задачи", "Check files": "Проверка файлов",
    "Check processes": "Проверка процессов", "Check services": "Проверка служб",
    "Check logs": "Проверка журналов", "Read logs": "Чтение журналов",
    "Get process info": "Получение сведений о процессе", "Get service info": "Получение сведений о службе",
  };
  if (fixed[value]) return fixed[value];
  // Reviewed noun templates: the slot is an identifier, not arbitrary prose.
  let match = /^(Check|Find|Get) ([A-Za-z0-9][A-Za-z0-9 ._()+&-]{0,70}) (task|files|process|service|status|version|logs)$/.exec(value);
  if (match) {
    const verbs = { Check: "Проверка", Find: "Поиск", Get: "Получение" };
    const nouns = { task: "задачи", files: "файлов", process: "процесса", service: "службы", status: "состояния", version: "версии", logs: "журналов" };
    return `${verbs[match[1]]} ${nouns[match[3]]} ${match[2]}`;
  }
  // Filename/path slots are copied byte for byte, including doubled spaces.
  match = /^(Viewing|Reading|Editing|Read|Find|Search|Tail) (.+)$/.exec(value);
  if (!match) return null;
  const target = match[2];
  if (!/^(?:[A-Za-z]:[\\/]|\.{0,2}[\\/]|[A-Za-z0-9_ .()-]+\.(?:[A-Za-z0-9]{1,12})(?: #[A-Za-z0-9:-]+)?$)/.test(target)) return null;
  const verbs = { Viewing: "Просмотр", Reading: "Чтение", Editing: "Редактирование", Read: "Чтение", Find: "Поиск", Search: "Поиск", Tail: "Просмотр конца файла" };
  return verbs[match[1]] + " " + target;
}

function translateDynamicUiText(value) {
  // Match complete browser import notifications. Preserve domains and profile names verbatim.
  if (typeof value === "string" && value.length <= 2400 && !/[\r\n]/.test(value)) {
    const partial = /^Imported (\d+) cookies? for (\d+) sites?; couldn't import (.{1,900})\.$/.exec(value);
    if (partial) return "Импортировано файлов cookie: " + partial[1] + ". Сайтов: " + partial[2] + ". Не удалось импортировать для " + partial[3] + ".";
    const imported = /^Imported (\d+) cookies? for (.{1,320}?) from (.{1,320}?)\.(?: No cookies found for (.{1,900}) in Chrome\.)?$/.exec(value);
    if (imported) {
      const count = /^(\d+) sites?$/.exec(imported[2]);
      const site = count ? "Сайтов: " + count[1] : "Сайт: " + imported[2];
      return "Импортировано файлов cookie: " + imported[1] + ". " + site + ". Профиль: " + imported[3] + "." +
        (imported[4] ? " В Chrome нет файлов cookie для " + imported[4] + "." : "");
    }
    const failed = /^Couldn't import cookies for (.{1,900})\. Try again\.$/.exec(value);
    if (failed) return "Не удалось импортировать файлы cookie для " + failed[1] + ". Повторите попытку.";
  }
  const pluralRu = (n, one, few, many) => {
    const mod100 = n % 100, mod10 = n % 10;
    if (mod100 >= 11 && mod100 <= 14) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  };
  if (typeof value === "string" && value.startsWith("Waiting on ") && value.length <= 1600 && !/[\r\n]/.test(value)) {
    const waitMatch = /^Waiting on (?:(\d{1,5}) subagents?(?: and (\d{1,5}) background tasks?: (.+))?|(\d{1,5}) background tasks?: (.+))$/.exec(value);
    if (waitMatch) {
      const subN = waitMatch[1] ? Number(waitMatch[1]) : 0;
      const taskN = waitMatch[2] ? Number(waitMatch[2]) : (waitMatch[4] ? Number(waitMatch[4]) : 0);
      const rawTail = waitMatch[3] || waitMatch[5] || "";
      const parts = [];
      if (subN > 0) parts.push(`${subN} ${pluralRu(subN, "субагент", "субагента", "субагентов")}`);
      if (taskN > 0) parts.push(`${taskN} ${pluralRu(taskN, "фоновую задачу", "фоновые задачи", "фоновых задач")}`);
      if (!rawTail) return `Ожидает ${parts.join(" и ")}`;
      const tail = rawTail.replace(/, \+(\d{1,5}) more$/, ", еще +$1");
      return `Ожидает ${parts.join(" и ")}: ${tail}`;
    }
  }
  const queuedAttachments = /^([1-9][0-9]{0,4}) attachment\(s\)$/.exec(value);
  if (queuedAttachments) {
    const n = Number(queuedAttachments[1]);
    return `${n} ${pluralRu(n, "вложение", "вложения", "вложений")}`;
  }
  if (typeof value === "string" && value.length <= 640 && !/[\r\n]/.test(value) &&
      /(?:AI Credit overages\.|AI Credits\. Your (?:5-hour usage limit|plan's baseline quota))/.test(value)) {
    let rest = value;
    const parts = [];
    let qm;
    if ((qm = /^You need (?:at least ([0-9., ]+) |more )AI Credits to send messages\. To continue using (.{1,120}?) now, purchase more AI Credits\.(?: |$)/.exec(rest))) {
      const p1 = qm[1]
        ? `Для отправки сообщений требуется не менее ${qm[1].trim()} ИИ-бонусов.`
        : "Для отправки сообщений требуется больше ИИ-бонусов.";
      const target = qm[2] === "this model" ? "эту модель" : `модель ${qm[2]}`;
      parts.push(`${p1} Чтобы продолжить использовать ${target} сейчас, приобретите больше ИИ-бонусов.`);
      rest = rest.slice(qm[0].length);
    }
    if ((qm = /^Your 5-hour usage limit has been reached\.(?: It will refresh on (.{3,80}?)\.(?= To continue using this model now, enable AI Credit overages\.$|$))?(?: |$)/.exec(rest))) {
      parts.push(qm[1] ? `Достигнут 5-часовой лимит использования. Он обновится ${qm[1]}.` : "Достигнут 5-часовой лимит использования.");
      rest = rest.slice(qm[0].length);
    } else if ((qm = /^Your plan's baseline quota will refresh on (.{3,80}?)\.(?= To continue using this model now, enable AI Credit overages\.$|$)(?: |$)/.exec(rest))) {
      parts.push(`Базовая квота вашего тарифа обновится ${qm[1]}.`);
      rest = rest.slice(qm[0].length);
    }
    if (rest === "To continue using this model now, enable AI Credit overages.") {
      parts.push("Чтобы продолжить использовать эту модель сейчас, включите расход AI-кредитов сверх лимита.");
      rest = "";
    }
    if (parts.length >= 2 && !rest) return parts.join(" ");
  }
  if (typeof value === "string" && value.length <= 320 && !/[\r\n]/.test(value) &&
      /(?:timers|subagents? running|tasks? running|subagents\/tasks running|subagents? blocked|\d+ blocked)$/.test(value)) {
    const segs = value.split(", ");
    const mapped = segs.map((seg) => {
      let m;
      if ((m = /^Waiting for ([1-9][0-9]{0,4}) timers$/.exec(seg))) {
        const n = Number(m[1]);
        return `Ожидает ${n} ${pluralRu(n, "таймер", "таймера", "таймеров")}`;
      }
      if ((m = /^([1-9][0-9]{0,4}) (subagents\/tasks|subagents?|tasks?) running$/.exec(seg))) {
        const n = Number(m[1]);
        const kind = m[2] === "subagents/tasks"
          ? "субагентов/задач"
          : m[2].startsWith("subagent")
            ? pluralRu(n, "субагент", "субагента", "субагентов")
            : pluralRu(n, "задача", "задачи", "задач");
        return `${n} ${kind} в работе`;
      }
      if ((m = /^([1-9][0-9]{0,4}) subagents? blocked$/.exec(seg))) {
        const n = Number(m[1]);
        return `${n} ${pluralRu(n, "субагент", "субагента", "субагентов")} ожидает ответа`;
      }
      if ((m = /^([1-9][0-9]{0,4}) blocked$/.exec(seg))) {
        return `${m[1]} ожидает ответа`;
      }
      return null;
    });
    if (mapped.every(Boolean)) return mapped.join(", ");
  }
  const sidebarCount = /^Show in Sidebar \((\d{1,5})\/(\d{1,5})\)$/.exec(value);
  if (sidebarCount) return "Показать на боковой панели (" + sidebarCount[1] + "/" + sidebarCount[2] + ")";
  const duration = typeof value === "string" && /^Worked for ([0-9 dhms]+)$/.exec(value);
  if (duration) return "Время работы: " + duration[1].replace(/d/g, "д.").replace(/h/g, "ч.").replace(/m/g, "мин.").replace(/s/g, "с.");
  const extraSettingsTranslation = translateSettingsExtra(value);
  if (extraSettingsTranslation) return extraSettingsTranslation;
  const moreSubagents = /^Show ([0-9]{1,5}) more subagents?$/.exec(value);
  if (moreSubagents) return "Показать других субагентов (" + moreSubagents[1] + ")";
  const failedConversation = /^(?:Failed to|Couldn't) (archive|unarchive|delete|restore|revert|update) conversation$/.exec(value);
  if (failedConversation) return "Не удалось " + ({ archive: "архивировать", unarchive: "вернуть из архива", delete: "удалить", restore: "восстановить", revert: "откатить", update: "обновить" })[failedConversation[1]] + " диалог";
  const emptyProjects = /^No (matching|remote) (projects|workspaces)$/.exec(value);
  if (emptyProjects) return "Нет " + (emptyProjects[1] === "matching" ? "подходящих " : "удаленных ") + (emptyProjects[2] === "projects" ? "проектов" : "рабочих пространств");
  let match2290;
  if ((match2290 = /^Show (\d{1,5}) earlier steps$/.exec(value))) return `Показать предыдущие шаги (${match2290[1]})`;
  if ((match2290 = /^Failed to create project: ([^\r\n]{1,240})$/.exec(value))) return `Не удалось создать проект: ${match2290[1]}`;
  if ((match2290 = /^Sign in to ([A-Za-z0-9_.-]{1,80})$/.exec(value))) return `Войти в ${match2290[1]}`;
  if ((match2290 = /^Configure ([A-Za-z0-9_.-]{1,80})$/.exec(value))) return `Настроить ${match2290[1]}`;
  if ((match2290 = /^Low contrast ratio \((\d{1,2}\.\d):1\)\. Text may be hard to read\.$/.exec(value))) return `Низкая контрастность (${match2290[1]}:1). Текст может быть трудно читать.`;
  if ((match2290 = /^Committed to ([A-Za-z0-9_.\/-]{1,180})\.$/.exec(value))) return `Коммит создан в ${match2290[1]}.`;
  if ((match2290 = /^Push (\d{1,5}) commits? to ([A-Za-z0-9_.\/-]{1,180})$/.exec(value))) return `Отправить коммиты (${match2290[1]}) в ${match2290[2]}`;
  if ((match2290 = /^Publish ([A-Za-z0-9_.\/-]{1,180}) to origin$/.exec(value))) return `Опубликовать ${match2290[1]} в origin`;
  if ((match2290 = /^Pushed (\d{1,5}) commits? to ([A-Za-z0-9_.\/-]{1,180})\.$/.exec(value))) return `Отправлено коммитов: ${match2290[1]} в ${match2290[2]}.`;
  if ((match2290 = /^Pushed to ([A-Za-z0-9_.\/-]{1,180})\.$/.exec(value))) return `Отправлено в ${match2290[1]}.`;
  if ((match2290 = /^Published ([A-Za-z0-9_.\/-]{1,180}) to origin\.$/.exec(value))) return `Опубликовано ${match2290[1]} в origin.`;
  if ((match2290 = /^All changes since ([A-Za-z0-9_.\/-]{1,180})$/.exec(value))) return `Все изменения с ${match2290[1]}`;
  const modelShortcut = /^Select model with ((?:(?:Ctrl|Control|Alt|Option|Shift|Cmd|Command|Meta)[+]){1,4}[A-Za-z0-9])$/.exec(value);
  if (modelShortcut) return `Выберите модель сочетанием ${modelShortcut[1]}`;
  // Fixed model-access notice templates; preserve the model name as opaque text.
  const russianNoticeDate = (text) => {
    const notice = /^(January|February|March|April|May|June|July|August|September|October|November|December) ([1-9]|[12][0-9]|3[01]), (20[0-9]{2})$/i.exec(text);
    if (!notice) return null;
    const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const russianMonths = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
    const month = months.findIndex(item => item.toLowerCase() === notice[1].toLowerCase());
    const day = Number(notice[2]);
    const year = Number(notice[3]);
    if (day > new Date(year, month + 1, 0).getDate()) return null;
    return `${day} ${russianMonths[month]} ${year} года`;
  };
  const accessNotice = (text) => {
    const match = /^Third-party model access will no longer be available on your current plan starting on (.+)\.$/.exec(text);
    const date = match && russianNoticeDate(match[1]);
    return date ? `С ${date} на вашем текущем тарифе больше не будет доступа к сторонним моделям.` : null;
  };
  const removalNotice = /^([A-Za-z0-9][A-Za-z0-9 ._()+/&-]{0,99}) will be removed from Antigravity on (.+)\.$/.exec(value);
  if (removalNotice) {
    const date = russianNoticeDate(removalNotice[2]);
    return date ? `Модель ${removalNotice[1]} будет удалена из Antigravity ${date}.` : null;
  }
  const subscribersNotice = /^([A-Za-z0-9][A-Za-z0-9 ._()+/&-]{0,99}) (is|are) (?:(currently|now) )?available (only )?to (Free|Pro|Ultra)(?: and (paid Pro|Pro|Ultra))? plan subscribers\.$/.exec(value);
  if (subscribersNotice) {
    const plans = subscribersNotice[6] === "paid Pro" ? `тарифа ${subscribersNotice[5]} и платного тарифа Pro` : `${subscribersNotice[6] ? "тарифов" : "тарифа"} ${subscribersNotice[5]}${subscribersNotice[6] ? " и " + subscribersNotice[6] : ""}`;
    return `${subscribersNotice[1].replace(/ and /g, " и ")}${subscribersNotice[3] ? " сейчас" : ""} ${subscribersNotice[2] === "are" ? "доступны" : "доступен"}${subscribersNotice[4] ? " только" : ""} пользователям ${plans}.`;
  }
  const accessOnly = accessNotice(value);
  if (accessOnly) return accessOnly;
  const modelNotice = /^([A-Za-z0-9][A-Za-z0-9 ._()+/&-]{0,99}) (is|are) (?:now )?available on paid Pro and Ultra plans\.(?: (Third-party model access will no longer be available on your current plan starting on .+))?$/.exec(value);
  if (modelNotice) {
    const ending = modelNotice[3] ? accessNotice(modelNotice[3]) : "";
    if (modelNotice[3] && !ending) return null;
    const modelName = modelNotice[1].replace(/ and /g, " и ");
    return `${modelName} теперь ${modelNotice[2] === "are" ? "доступны" : "доступен"} на платных тарифах Pro и Ultra.` + (ending ? " " + ending : "");
  }
  if (value === "Thinking..." || value === "Thinking…") return "Думает…";
  if (/^No\s*\(tell the agent what to do instead\)$/i.test(value)) {
    return "Нет (указать агенту другой вариант)";
  }
  if (/^\(tell the agent what to do instead\)$/i.test(value)) {
    return "(указать агенту другой вариант)";
  }
  if (/^tell the agent what to do instead$/i.test(value)) {
    return "указать агенту другой вариант";
  }

  const lowerValue = value.toLowerCase();
  for (const [english, russian] of PERMISSION_SCOPES) {
    if (lowerValue === english) return russian;
  }
  for (const [english, russian] of PERMISSION_PREFIXES) {
    if (lowerValue === english.toLowerCase()) return russian;
    if (!lowerValue.startsWith(english.toLowerCase() + " ")) continue;
    let remainder = value.slice(english.length);
    for (const [scope, translation] of PERMISSION_SCOPES) {
      if (remainder.toLowerCase().endsWith(" " + scope)) {
        remainder = remainder.slice(0, -scope.length) + translation;
        break;
      }
    }
    return russian + remainder;
  }

  let match = /^Show\s+(\d+)\s+breakdowns?$/i.exec(value);
  if (match) return "Показать детализацию (" + match[1] + ")";
  match = /^(\d+)\s+tools?\s+(enabled|disabled)$/i.exec(value);
  if (match) return "Инструментов " + (match[2].toLowerCase() === "enabled" ? "включено: " : "отключено: ") + match[1];
  match = /^([\d][\d.,\s]*)\/\s*([\d][\d.,\s]*)\s+tokens(?:\s+(\([^)]*\)))?$/i.exec(value);
  if (match) {
    const percentage = match[3] ? " " + match[3] : "";
    return match[1].trim() + " / " + match[2].trim() + " токенов" + percentage;
  }

  if (/^Searching web$/i.test(value)) return "Поиск в интернете";
  const activityCounts = /^Exploring ([0-9]+) tasks?, running ([0-9]+) commands?$/i.exec(value);
  if (activityCounts) return `Выполняется: задач — ${activityCounts[1]}; команд — ${activityCounts[2]}`;
  const thoughtDuration = /^(Thought|Thinking) for (.+)$/i.exec(value);
  if (thoughtDuration) {
    const parts = thoughtDuration[2].match(/[0-9]+[ ]*[dhms]/gi);
    if (parts && parts.join(" ").replace(/ /g, "") === thoughtDuration[2].replace(/ /g, "")) {
      const units = { d: "д.", h: "ч.", m: "мин.", s: "с." };
      return (thoughtDuration[1].toLowerCase() === "thinking" ? "Думает: " : "Думал: ") + parts.map((part) => {
        const item = /^([0-9]+)[ ]*([dhms])$/i.exec(part);
        return `${item[1]} ${units[item[2].toLowerCase()]}`;
      }).join(" ");
    }
  }
  const checkedTask = /^Checked task (.+)$/i.exec(value);
  if (checkedTask) return `Проверена задача «${TASK_ACTIVITY_TITLES[checkedTask[1]] || checkedTask[1]}»`;
  const finishedTask = /^(.+) finished$/i.exec(value);
  if (finishedTask) {
    const title = TASK_ACTIVITY_TITLES[finishedTask[1]];
    if (title === "Поиск исполняемого файла Яндекс Браузера") return `${title} завершен`;
    if (title === "Проверка глобальных пакетов npm") return `${title} завершена`;
    if (title) return `Задача «${title}» завершена`;
    return `Задача завершена: ${finishedTask[1]}`;
  }
  match = /^Explored\s+(\d+)\s+search(?:es)?,\s*ran\s+(\d+)\s+commands?$/i.exec(value);
  if (match) return `Выполнено поисковых запросов: ${match[1]}; команд: ${match[2]}`;
  match = /^Explored\s+(\d+)\s+search(?:es)?$/i.exec(value);
  if (match) return `Выполнено поисковых запросов: ${match[1]}`;
  match = /^Exploring\s+(\d+)\s+search(?:es)?$/i.exec(value);
  if (match) {
    const n = Number(match[1]);
    const word = n % 100 >= 11 && n % 100 <= 14 ? "запросов" : n % 10 === 1 ? "запрос" : n % 10 >= 2 && n % 10 <= 4 ? "запроса" : "запросов";
    return `Идет поиск: ${match[1]} ${word}`;
  }
  match = /^Ran\s+(\d+)\s+commands?$/i.exec(value);
  if (match) return `Выполнено команд: ${match[1]}`;
  match = /^Running\s+(\d+)\s+commands?$/i.exec(value);
  if (match) return `Выполняется команд: ${match[1]}`;
  match = /^Running ((?:python(?:\d+(?:\.\d+)*)?|pythonw|pwsh|powershell|cmd|node|npm|npx|bash|sh|zsh|fish|git)(?:\.exe)?(?:[ \t]+[\s\S]*)?)$/i.exec(value);
  if (match) return "Запуск " + match[1];

  match = /^You have used some of your weekly limit, it will fully refresh in (.+?)\.?$/i.exec(value);
  if (match && /^[0-9]+\s+(?:days?|hours?|minutes?|seconds?)(?:(?:,\s*(?:and\s+)?|\s+(?:and\s+)?)[0-9]+\s+(?:days?|hours?|minutes?|seconds?))*$/i.test(match[1])) {
    const units = {
      day: ["день", "дня", "дней"], hour: ["час", "часа", "часов"],
      minute: ["минуту", "минуты", "минут"], second: ["секунду", "секунды", "секунд"],
    };
    const parts = Array.from(match[1].matchAll(/([0-9]+)\s+(day|hour|minute|second)s?/gi), ([, count, unit]) => {
      const n = Number(count);
      const form = n % 100 >= 11 && n % 100 <= 14 ? 2 : n % 10 === 1 ? 0 : n % 10 >= 2 && n % 10 <= 4 ? 1 : 2;
      return `${count} ${units[unit.toLowerCase()][form]}`;
    });
    return "Вы использовали часть недельного лимита. Он полностью восстановится через " + parts.join(", ") + ".";
  }

  match = /^(\d{1,3})% used$/.exec(value);
  if (match) return "Занято " + match[1] + "%";
  match = /^(\d{1,3})% left$/.exec(value);
  if (match) return "Осталось " + match[1] + "%";
  match = /^(\d+[dhms](?: \d+[dhms]){0,2}) left$/.exec(value);
  if (match) {
    const parts = match[1].split(" ");
    const order = { d: 0, h: 1, m: 2, s: 3 };
    const units = { d: "д.", h: "ч.", m: "мин.", s: "с." };
    let prev = -1;
    let valid = true;
    const mapped = parts.map((part) => {
      const item = /^(\d+)([dhms])$/.exec(part);
      if (!item || order[item[2]] <= prev) { valid = false; return ""; }
      prev = order[item[2]];
      return `${item[1]} ${units[item[2]]}`;
    });
    if (valid) return "Осталось " + mapped.join(" ");
  }
  match = /^(Weekly limit|Daily limit|(\d+)([dhms]) limit), resets in (.+)$/.exec(value);
  if (match) {
    const reset = translateDynamicUiText("Resets in " + match[4]);
    if (reset) {
      const prefix = match[1] === "Weekly limit"
        ? "Недельный лимит"
        : match[1] === "Daily limit"
          ? "Дневной лимит"
          : match[2] === "5" && match[3] === "h"
            ? "Лимит на 5 часов"
            : `Лимит на ${match[2]} ${{ d: "д.", h: "ч.", m: "мин.", s: "с." }[match[3]]}`;
      return `${prefix}, ${reset[0].toLowerCase()}${reset.slice(1)}`;
    }
  }
  match = /^(?:Context window (\d{1,3})% full|(\d{1,3})% of the context window used)$/.exec(value);
  if (match) return "Заполнено " + (match[1] || match[2]) + "% окна контекста";
  match = /^Context window about (\d{1,3})% full, compacted since the last response$/.exec(value);
  if (match) return "Заполнено около " + match[1] + "% окна контекста. После последнего ответа контекст был сжат.";
  match = /^Out of quota · resets in (.+)$/.exec(value);
  if (match) {
    const reset = translateDynamicUiText("Resets in " + match[1]);
    if (reset) return "Лимит исчерпан · " + reset.toLowerCase();
  }
  if (value === "Resets in") return "Сброс через";
  match = /^Resets in\s+(.+)$/i.exec(value);
  if (match) {
    if (match[1] === "<1m") return "Сброс менее чем через 1 мин.";
    const parts = match[1].match(/\d+\s*[dhms]/gi);
    if (parts && parts.join(" ").replace(/\s+/g, "") === match[1].replace(/\s+/g, "")) {
      const units = { d: "д.", h: "ч.", m: "мин.", s: "с." };
      return "Сброс через " + parts.map((part) => {
        const item = /^(\d+)\s*([dhms])$/i.exec(part);
        return `${item[1]} ${units[item[2].toLowerCase()]}`;
      }).join(" ");
    }
  }
  return translateUiCount(value);
}

// Known public catalogue descriptions only. Some cards truncate their text
// before it reaches the DOM; show a fixed Russian summary for those entries.
// These mappings never edit a skill's source, instructions, ID or server name.
const CATALOG_DESCRIPTIONS = [
  ...require("./dicts/marketplace-copy-2.32.1.json").flatMap(({ source, aliases = [], translation }) => [source, ...aliases].map(value => [value, translation])),
  ...require("./dicts/catalog-copy-2.32.1.json").filter(item => !item.nameSuffix).map(({ source, translation }) => [source, translation]),
  ...require("./dicts/catalog-delta-2.38.0.json"),
  ["Interactive guide to design and create a scheduled background automation.", "Руководство по созданию фоновых задач по расписанию: ежедневные сводки, еженедельные списки дел и другие повторяющиеся задания. Также открывается командой /automation."],
  ["Manage the separately connected second Gmail account used as a reserve mailbox and for service registrations, security notices, and account recovery.", "Работа с отдельно подключенным вторым Gmail для регистраций в сервисах, уведомлений безопасности и восстановления доступа. Поиск и чтение писем, очистка, метки, архивирование, вложения и подготовка сообщений в указанном втором ящике."],
  ["How to manage and create plugins — namespaced bundles of skills, agents, rules, MCP servers and hooks", "Управление и создание плагинов — комплектов навыков, агентов, правил, серверов MCP и обработчиков, которые устанавливаются, включаются и отключаются вместе. Установка, удаление и создание плагинов; команда /plugin. Для отдельных навыков и правил используйте руководство по кастомизации."],
  ["Build, package, run, and debug UI extensions for Antigravity:", "Создание, сборка, запуск и отладка расширений интерфейса Antigravity: интерактивных веб-панелей в боковой области. Панели обслуживаются отдельным процессом Node.js через встроенный Sidecar SDK."],
  ["Discover UI plugin panels relevant to the current task and surface a one-click pill in chat", "Поиск панелей плагинов, полезных для текущей задачи, и добавление в чат кнопки для открытия панели в боковой области. Также используется после включения новой панели плагина."],
  ["The Cloud Audit Manager remote MCP server allows you to enroll projects, generate audit and scope reports, and check resource enrollment statuses", "Удаленный сервер MCP Cloud Audit Manager позволяет подключать проекты к аудиту, создавать отчеты об аудите и его области и проверять состояние подключения ресурсов."],
  ["Investigate and fix software issues using AI-powered root cause analysis. This MCP server connects to your Antimetal account", "Поиск и исправление проблем программного обеспечения с помощью ИИ-анализа причин. Сервер MCP подключается к аккаунту Antimetal для поиска проблем и чтения отчетов расследования."],
  ["Query and act on your marketing, analytics, CRM, e-commerce, and warehouse data across 325+ connectors", "Запросы и операции с данными маркетинга, аналитики, CRM, интернет-магазинов и хранилищ через более 325 подключений, включая Meta Ads, Google Ads, TikTok Ads, GA4 и HubSpot."],
  ["Query your GitLab SDLC as a knowledge graph. Orbit indexes", "Запросы к данным жизненного цикла разработки в GitLab в виде графа знаний. Orbit объединяет группы, проекты, исходный код, запросы на слияние, сборки, задачи и результаты проверок безопасности."],
  ["Enable Antigravity to deploy apps to Google Cloud Run.", "Развертывание приложений в Google Cloud Run через Antigravity."],
  ["Ask questions. Get answers. The MCP is a server", "Задавайте вопросы о данных PostHog прямо в редакторе: сервер MCP выполняет запросы и возвращает ответы без SQL и панелей с графиками. Например: сколько уникальных пользователей зарегистрировалось за последние 7 дней по дням; создать A/B-тест страницы цен с оценкой переходов к оплате; найти 5 самых частых ошибок проекта за неделю."],
  ["Search and reference over 600,000 real-world app", "Поиск и использование более 600 000 экранов реальных приложений, пользовательских сценариев и шаблонов интерфейса Mobbin прямо в инструментах ИИ."],
  ["Build, edit, deploy, and manage full-stack web apps with Lovable,", "Создание, редактирование, развертывание и управление веб-приложениями с Lovable на естественном языке. Подключение клиента ИИ к проектам и рабочим пространствам, отправка заданий агенту Lovable, просмотр изменений кода и дерева файлов, чтение и запись знаний проекта, управление базами Postgres и подключениями."],
  ["Let your agents talk to your Splunk data.", "Работа агентов с данными Splunk: задавайте обычным языком вопросы о сбоях, их причинах и изменениях. Агенты ищут события, находят полезные сохраненные поиски и справочники и составляют запросы SPL."],
  ["The Wiz MCP Server connects multiple security data sources", "Сервер MCP Wiz объединяет источники данных безопасности в единое представление для расследования, реагирования на инциденты и устранения проблем. Доступ к облачным ресурсам, конфигурациям и проблемам безопасности с учетом бизнес-контекста помогает выбирать приоритетные меры защиты."],
  ["The GKE remote MCP server provides read write access", "Удаленный сервер MCP GKE предоставляет доступ для чтения и записи ресурсов Kubernetes в GKE. Агент ИИ может изучать и наблюдать за вашей средой."],
  ["The Dart and Flutter MCP server exposes", "Сервер MCP Dart и Flutter предоставляет совместимым клиентам ИИ-помощников действия инструментов разработки Dart и Flutter."],
  ["The Firebase Model Context Protocol (MCP) Server gives", "Сервер Firebase Model Context Protocol (MCP) позволяет инструментам разработки с ИИ работать с вашими проектами Firebase и кодом приложения."],
  ["The Genkit Model Context Protocol (MCP) Server gives", "Сервер Genkit Model Context Protocol (MCP) позволяет инструментам разработки с ИИ создавать, отлаживать и изучать приложение Genkit."],
  ["The gopls Model Context Protocol (MCP) server provides", "Сервер gopls Model Context Protocol (MCP) предоставляет инструменты семантического анализа кода, текущей диагностики и преобразования кода Go."],
  ["Interact with your BigQuery data using natural language.", "Работа с данными BigQuery на естественном языке: безопасное подключение к наборам данных, поиск, просмотр метаданных таблиц, выполнение SQL, прогнозирование временных рядов и анализ вклада факторов прямо из инструментов ИИ."],
  ["The AlloyDB for PostgreSQL remote MCP server lets", "Удаленный сервер MCP AlloyDB for PostgreSQL предоставляет инструменты управления кластерами, экземплярами и пользователями AlloyDB, создания и восстановления резервных копий, импорта и экспорта данных и выполнения SQL из сред разработки и платформ агентов ИИ."],
  ["The Bigtable Admin remote MCP server lets", "Удаленный сервер MCP Bigtable Admin позволяет управлять ресурсами Bigtable."],
  ["Manage Google Cloud resources with gcloud and bq CLI tools", "Управление ресурсами Google Cloud с помощью инструментов командной строки gcloud и bq в удаленной изолированной среде."],
  ["The Cloud SQL remote MCP server lets", "Удаленный сервер MCP Cloud SQL предоставляет инструменты управления экземплярами и пользователями Cloud SQL, создания и восстановления резервных копий, импорта и экспорта данных и выполнения SQL из сред разработки и платформ агентов ИИ."],
  ["The Spanner remote MCP server lets", "Удаленный сервер MCP Spanner предоставляет инструменты создания ресурсов Spanner, управления ими и выполнения запросов из сред разработки и платформ агентов ИИ."],
  ["The Apigee API hub remote MCP server lets", "Удаленный сервер MCP Apigee API hub позволяет на естественном языке создавать, читать, обновлять, удалять и искать API, версии, спецификации, операции, развертывания, атрибуты, внешние API и зависимости, зарегистрированные в вашем API hub."],
  ["Connect your AI assistants to Looker business intelligence.", "Подключение ИИ-помощников к аналитике Looker: запросы на естественном языке, запуск сохраненных Looks, создание панелей и управление ими, проверка состояния экземпляра Looker."],
  ["Connect your AI assistants to the Knowledge Catalog", "Подключение ИИ-помощников к Knowledge Catalog (прежнее название — Dataplex). Поиск ресурсов данных, получение подробных метаданных, включая схемы и владельцев, и изучение типов аспектов распределенных данных."],
  ["The MCP Toolbox for Databases is an open-source MCP server", "MCP Toolbox for Databases — сервер MCP с открытым исходным кодом для упрощения и защиты разработки инструментов работы с базами данных."],
  ["Interact with your Oracle Database data using natural language.", "Работа с данными Oracle Database на естественном языке: безопасное подключение к базам, выполнение SQL, просмотр схем таблиц и диагностика проблем производительности прямо из инструментов ИИ."],
  ["The Dev Mode MCP Server brings Figma directly", "Сервер MCP Dev Mode предоставляет агентам ИИ данные и контекст дизайна Figma для генерации кода по файлам дизайна прямо в рабочем процессе."],
  ["The GitHub MCP Server is a Model Context Protocol", "Сервер GitHub Model Context Protocol (MCP) обеспечивает интеграцию с API GitHub для автоматизации и взаимодействия разработчиков и инструментов с GitHub."],
  ["The Google Home Developer MCP server allows", "Сервер MCP Google Home Developer позволяет искать сведения в документации Google Home и спецификациях OpenThread и Matter."],
  ["Manage your Neon backend with the Neon MCP Server:", "Управление серверной частью Neon через сервер MCP Neon: Lakebase Postgres, ветвление, Object Storage, Functions и AI Gateway."],
  ["The Stripe Model Context Protocol server allows", "Сервер Stripe Model Context Protocol позволяет работать с API Stripe через вызовы функций. Протокол предоставляет инструменты для взаимодействия с разными сервисами Stripe."],
  ["Interact with Redis key-value stores", "Работа с хранилищами пар «ключ — значение» Redis."],
  ["A Model Context Protocol server for interacting with MongoDB Atlas.", "Сервер Model Context Protocol для работы с MongoDB Atlas."],
  ["Official Notion MCP Server that allows", "Официальный сервер MCP Notion для работы с рабочими пространствами, страницами, базами данных и комментариями через API Notion."],
  ["Official Linear.app MCP Server for interacting", "Официальный сервер MCP Linear.app для работы с проектами, задачами и рабочими процессами Linear."],
  ["An MCP server implementation that integrates the Perplexity Sonar API", "Сервер MCP с интеграцией API Perplexity Sonar для исследования информации во всем интернете в реальном времени."],
  ["Official PayPal MCP Server that allows", "Официальный сервер MCP PayPal для работы с API PayPal: обработка платежей, управление транзакциями и операции с аккаунтом."],
  ["The Heroku Platform MCP Server enables", "Сервер MCP Heroku Platform позволяет языковым моделям просматривать ресурсы Heroku Platform, управлять приложениями, дополнениями, базами данных и другими ресурсами и выполнять операции с ними."],
  ["The Pinecone MCP Server enables AI tools", "Сервер MCP Pinecone позволяет инструментам ИИ искать документацию Pinecone, настраивать индексы, генерировать код с учетом конфигурации индекса, добавлять и обновлять данные и выполнять поиск в индексах."],
  ["Connect your Supabase projects to AI assistants.", "Подключение проектов Supabase к ИИ-помощникам: управление таблицами, получение конфигурации, выполнение SQL, управление edge-функциями и работа со схемой базы данных."],
  ["The Prisma MCP Server enables AI tools", "Сервер MCP Prisma позволяет инструментам ИИ работать с Prisma для создания баз данных Postgres и управления ими."],
  ["The Locofy MCP Server enables Locofy.ai code", "Сервер MCP Locofy позволяет интегрировать и расширять код Locofy.ai в вашей IDE."],
  ["Airweave lets agents search any app.", "Airweave позволяет агентам выполнять поиск в любом приложении."],
  ["Atlassian MCP Server for interacting with Atlassian products.", "Сервер MCP Atlassian для работы с продуктами Atlassian."],
  ["Interact with your Harness account using natural language.", "Работа с аккаунтом Harness на естественном языке: изучение и управление конвейерами CI/CD, запусками, сервисами, средами, подключениями, флагами функций, облачными расходами, результатами проверок безопасности, экспериментами отказоустойчивости и другими ресурсами Harness."],
  ["SonarQube MCP Server enables AI assistants", "Сервер MCP SonarQube позволяет ИИ-помощникам работать с экземплярами SonarQube: анализировать качество кода, управлять проектами и выполнять операции с проверками качества."],
  ["Netlify MCP Server enables AI assistants", "Сервер MCP Netlify позволяет ИИ-помощникам управлять сайтами, развертываниями, доменами и другими рабочими процессами веб-разработки в Netlify."],
  ["A Model Context Protocol server that provides structured thinking", "Сервер Model Context Protocol для структурированного обдумывания и рассуждения в диалогах с языковыми моделями."],
  ["Sonatype MCP server for interacting with", "Сервер MCP Sonatype для работы с платформой управления зависимостями и анализа безопасности Sonatype."],
  ["The Google Maps Platform Code Assist MCP server provides", "Сервер MCP Google Maps Platform Code Assist предоставляет ИИ-помощнику актуальную официальную документацию Google Maps Platform, примеры кода и рекомендации. Официальные источники помогают генерировать более точный, надежный и полезный код."],
  ["This MCP server provides your LLM with docs and examples", "Сервер MCP предоставляет языковой модели документацию и примеры подключения трассировки приложений ИИ к Arize AX, а также доступ к поддержке Arize. Подключение к IDE или языковой модели дает готовые примеры и рекомендации по трассировке."],
  ["The Postman MCP Server connects Postman to AI tools,", "Сервер MCP Postman подключает Postman к инструментам ИИ: доступ к рабочим пространствам, управление коллекциями и средами, проверка API и автоматизация рабочих процессов на естественном языке."],
  ["The Stitch MCP server enables AI assistants", "Сервер MCP Stitch позволяет ИИ-помощникам создавать интерфейсы по тексту и изображениям и получать сведения о проектах и экранах Stitch. Подробнее: https://stitch.withgoogle.com/docs."],
  ["The Google Developer Knowledge MCP server gives", "Сервер MCP Google Developer Knowledge позволяет инструментам разработки с ИИ искать официальную документацию Google и получать сведения о Firebase, Google Cloud, Android, Maps и других продуктах. Прямое подключение к официальной библиотеке обеспечивает актуальный контекст для кода и рекомендаций."],
  ["The ClickHouse MCP server enables agents", "Сервер MCP ClickHouse обеспечивает безопасную работу агентов с базами ClickHouse: выполнение SQL, изучение данных, просмотр сведений о резервных копиях и оплате через единый интерфейс для аналитики."],
  ["Perform a range of infrastructure management tasks, including:", "Управление инфраструктурой Google Compute Engine: экземплярами виртуальных машин (VM), группами экземпляров и шаблонами, дисками и снимками; получение сведений о резервировании ресурсов и обязательствах."],
  ["Access enterprise mobility data using natural language queries", "Доступ к данным корпоративных мобильных устройств через запросы на естественном языке: сведения о парке устройств, автоматический аудит соответствия политикам и включение данных управления устройствами в автоматизированные рабочие процессы."],
  ["Search your Google Cloud projects using natural language.", "Поиск проектов Google Cloud на естественном языке."],
  ["Discover, manage, and audit organization policies and custom constraints", "Поиск, управление и аудит политик организации и пользовательских ограничений ресурсов Google Cloud на естественном языке."],
  ["Create, inspect, restrict, and manage the lifecycle of API keys", "Создание, просмотр, ограничение и управление жизненным циклом ключей API в проектах Google Cloud на естественном языке."],
  ["Perform searches on ingested data in Google-owned data stores.", "Поиск по загруженным данным в хранилищах Google."],
  ["Interact with documents stored in a Firestore database", "Работа с документами в базе данных Firestore на естественном языке."],
  ["Access resources in the Cloud Logging platform", "Доступ к ресурсам платформы Cloud Logging на естественном языке."],
  ["Manage clusters for Managed Service for Apache Kafka and Kafka Connect", "Управление кластерами Managed Service for Apache Kafka и Kafka Connect на естественном языке."],
  ["Access resources in the Cloud Monitoring platform", "Доступ к ресурсам платформы Cloud Monitoring на естественном языке."],
  ["Manage Pub/Sub resources and publish messages.", "Управление ресурсами Pub/Sub и публикация сообщений. Создание, просмотр списков, получение, обновление и удаление тем, подписок и снимков Pub/Sub; публикация сообщений в темы."],
  ["The Cloud Quotas MCP server allows", "Сервер MCP Cloud Quotas позволяет просматривать выделенные квоты, запрашивать их увеличение и управлять конфигурациями Quota Adjuster."],
  ["Access Personalized Service Health events impacting Google Cloud", "Доступ на естественном языке к событиям Personalized Service Health, которые затрагивают продукты и сервисы Google Cloud, используемые вашими проектами."],
  ["The Unified Maintenance MCP server allows", "Сервер MCP Unified Maintenance позволяет находить и запрашивать сведения о запланированном обслуживании ресурсов Google Cloud с перерывами в работе."],
  ["Interact with your Neo4j graph database using natural language.", "Работа с графовой базой Neo4j на естественном языке: прямое подключение к экземпляру Neo4j, изучение схемы графа, выполнение Cypher для чтения и записи, просмотр узлов, связей и путей из инструментов ИИ."],
  ["Author, run, and maintain mabl end-to-end tests", "Создание, запуск и сопровождение сквозных тестов mabl из инструментов ИИ. Подключение к рабочим пространствам mabl, генерация и изменение тестов, облачные и локальные запуски, диагностика с ИИ и просмотр результатов в разных средах. Запуски и доказательства сохраняются в mabl для аудита и контроля соответствия."],
  ["Connect your Miro boards to AI assistants.", "Подключение досок Miro к ИИ-помощникам: поиск и сводки, создание и обновление стикеров, фигур, рамок и соединителей, генерация диаграмм Mermaid и работа с комментариями с соблюдением существующих прав доступа Miro."],
  ["Search the live web and extract content from URLs", "Поиск актуальной информации в интернете и извлечение содержимого URL прямо в Antigravity. Parallel предоставляет агенту подходящие результаты поиска и читаемый текст страниц. Начать можно бесплатно, ключ API не требуется."],
  ["The Grafana Cloud MCP server is a remotely hosted", "Удаленный сервер Grafana Cloud Model Context Protocol (MCP) подключает внешних агентов ИИ к данным Grafana Cloud. Совместимые клиенты могут запрашивать метрики, журналы и другие данные наблюдаемости без локальной установки."],
  ["Give your agent real-time web search and content retrieval.", "Поиск в интернете и получение содержимого в реальном времени для вашего агента. Сервер MCP подключается к поисковому API Exa: веб-поиск, полный текст страниц в Markdown и многошаговое исследование для составления и дополнения списков из инструментов ИИ."],
  ["Use natural language to find hosts, review detections, search events,", "Поиск узлов, просмотр обнаружений, поиск событий и другие операции безопасности в Falcon на естественном языке. CrowdStrike MCP безопасно подключает приложения ИИ к возможностям платформы Falcon через Model Context Protocol (MCP)."],
  ["Interact with your Vercel projects using natural language.", "Работа с проектами Vercel на естественном языке: поиск документации, изучение проектов и развертываний, анализ журналов сборки и развертывания, безопасное управление поддерживаемыми ресурсами Vercel."],
  ["Connect to FactSet AI-Ready Data to search and read", "Подключение к FactSet AI-Ready Data для поиска и чтения финансовых данных профессионального уровня на естественном языке. Доступ к показателям компаний, прогнозам, мировым ценам, структуре владения, сделкам M&A, долговому капиталу, цепочкам поставок, фондам/ETF и неструктурированным материалам."],
  ["Stand up matters, shape workspace schema, govern access,", "Создание дел, настройка схем рабочих пространств, управление доступом и анализ использования RelativityOne. Безопасное подключение для поиска материалов, создания и изменения дел, рабочих пространств и клиентов, управления правами пользователей и групп и подготовки отчетов на естественном языке."],
  ["Connect to Daloopa to discover companies, series,", "Подключение к Daloopa для поиска компаний и рядов данных, получения показателей компаний и котировок, поиска финансовых документов. Проверенные финансовые данные и KPI из отчетности SEC, презентаций инвесторам и отчетов о результатах с указанием источников."],
  ["Search and retrieve real-time financial and stock market data from Finnhub", "Поиск и получение финансовых и биржевых данных Finnhub в реальном времени на естественном языке. Доступ к котировкам, историческим свечам OHLCV, профилям компаний, финансовой отчетности, расшифровкам обсуждений результатов, прогнозам и целевым ценам аналитиков, документам SEC, составу ETF и фондов, валютам, криптовалютам и экономическим показателям."],
  ["Search and retrieve comprehensive financial and corporate data from S&P Global", "Поиск и получение финансовых и корпоративных данных S&P Global на естественном языке. Подключение к S&P Global Market Intelligence через Kensho: профили компаний, идентификаторы CUSIP и ISIN, финансовая отчетность, исторические цены акций, капитализация, расшифровки обсуждений результатов, сделки M&A, раунды финансирования, прогнозы аналитиков и сведения о руководителях."],
  ["Explore deep global markets data and financial analytics from LSEG", "Данные мировых рынков и финансовая аналитика LSEG (London Stock Exchange Group). Подключение к LSEG Financial Analytics (LFA) для оценки облигаций и фьючерсов, анализа кривых доходности и кредитных кривых, валютных стратегий FX, оценки опционов и их чувствительности, получения прогнозов IBES, показателей компаний, исторических цен и макроэкономических данных."],
  ["Bring Harvey's legal intelligence into your AI tools", "Юридические возможности Harvey в инструментах ИИ: общие правовые вопросы, анализ документов проектов Vault и поиск по специализированным источникам юридических знаний."],
  ["Search Guidepoint's expert network for interview transcripts,", "Поиск расшифровок интервью в сети экспертов Guidepoint, просмотр отобранных мероприятий и личного расписания. Управление участием: регистрация, запрос одобрения или отмена участия в предстоящих мероприятиях Guidepoint из инструментов ИИ."],
  ["Access institutional-grade financial data in your AI tools,", "Финансовые данные профессионального уровня в инструментах ИИ: фундаментальные показатели, коэффициенты, KPI, сегменты, скорректированные метрики, отчетность SEC, обсуждения результатов и рыночные котировки через несколько минут после публикации результатов."],
  ["Connect with your Docusign account using natural language.", "Работа с аккаунтом Docusign на естественном языке: поиск пакетов документов, шаблонов и документов, чтение сведений и метаданных, создание и обновление пакетов, запуск или отмена экземпляров рабочих процессов из инструментов ИИ."],
  ["LegalZoom's MCP connector gives users instant access", "Подключение MCP LegalZoom предоставляет в диалоге сведения о юридических продуктах, рекомендации по регистрации бизнеса и консультации юристов по запросу."],
  ["Search and retrieve documents from your NetDocuments repository", "Поиск и получение документов из NetDocuments на естественном языке. Безопасный поиск документов и писем, фильтрация по метаданным и чтение содержимого и сведений с соблюдением действующих прав и правил управления NetDocuments."],
  ["Interact with your iManage Work platform using natural language.", "Работа с iManage Work на естественном языке: подключение к аккаунту, поиск рабочих пространств, папок и документов, просмотр профилей документов и истории версий, чтение содержимого и управление юридическими рабочими процессами и знаниями."],
  ["Search and manage Salesforce records from your Salesforce remote MCP server.", "Поиск и управление записями через удаленный сервер MCP Salesforce. Подключение к экземпляру Salesforce, поиск по объектам (SOSL), выполнение SOQL, изучение схем объектов и связанных записей, создание, обновление и удаление записей."],
  ["Civil legal guidance for people navigating court without a lawyer.", "Образовательные рекомендации для самостоятельного ведения гражданских дел в судах США во всех 50 штатах: первоначальная оценка дела, расчет процессуальных сроков и выбор следующих шагов по приоритету из инструментов ИИ."],
  ["Intelligent DevSecOps automation for your development workflow,", "Автоматизация DevSecOps на естественном языке. Подключение агента Antigravity к более чем 150 инструментам DevOps через MCP: проверки безопасности, генерация конвейеров, аудит соответствия и документация из IDE. Анализ исходного кода выполняется локально; на портал возвращаются только структурированные результаты."],
  ["Forge is an AI-powered platform that automates", "Forge автоматизирует начальное планирование разработки «Day 0», которое обычно требует недель встреч и согласований. Предоставляет агенту ИИ связывание проектов и репозиториев, получение материалов PRD/BRD и архитектуры, управление заданиями, автоматизацию коммитов и PR и инструменты конвейеров CI/CD."],
  ["Bring Endor Labs security into your AI tools.", "Безопасность Endor Labs в инструментах ИИ: проверка зависимости перед добавлением пакета, поиск уязвимостей и вредоносного кода в открытых зависимостях, поиск случайно сохраненных секретов в истории Git, статический анализ SAST и проверки изменений кода с ИИ."],
  ["The Canva MCP server enables AI assistants", "Сервер MCP Canva предоставляет ИИ-помощникам инструменты дизайна Canva: создание и редактирование дизайнов, управление материалами и брендами, поиск в библиотеке, экспорт и комментарии. Возможности доступны на естественном языке через уже используемые инструменты ИИ."],
  ["Enable Antigravity to control and inspect a live Chrome browser,", "Управление открытым браузером Chrome и его изучение через Antigravity с возможностями Chrome DevTools для надежной автоматизации, подробной отладки и анализа производительности."],
];

// Variable values remain opaque. These templates run only in tooltip attributes,
// tooltip containers, and notification cards, never ordinary navigation titles.
function translateScopedUiText(value, allowActionPrefixes = true, allowGenericPrefixes = true) {
  if (value.length > 1200 || /[\r\n]/.test(value)) return null;
  if (allowActionPrefixes) {
    const wrap = /^Toggle Word Wrap([^\r\n]{0,100})$/.exec(value);
    if (wrap) return "Переключить перенос строк" + wrap[1];
    if (value === "Filter skills and rules: All") return "Фильтр навыков и правил: Все";
  }
  const prefixes = [
    ["Searching as ", "Поиск от имени "],
    ["Where the agent runs, current: ", "Среда агента, текущая: "],
    ["Remove context from ", "Удалить контекст из "],
    ["Agent permissions preset: ", "Набор разрешений агента: "],
    ["Couldn't save base branch: ", "Не удалось сохранить базовую ветку: "],
    ["Branch, current: ", "Ветка, текущая: "],
    ["Unmute ", "Включить звук: "],
    ["Mute ", "Выключить звук: "],
    ["Adding ", "Добавление: "],
    ["Blocked: ", "Заблокировано: "],
    ["Details for ", "Сведения о "],
    ["Plugins in ", "Плагины в "],
    ["Delete side question: ", "Удалить дополнительный вопрос: "],
    ["Open Subagent: ", "Открыть субагента: "],
    ["Edit side question title: ", "Изменить название дополнительного вопроса: "],
    ["Send ", "Отправить: "],
    ["Restart ", "Перезапустить: "],
    ["Pause ", "Приостановить: "],
    ["Resume ", "Возобновить: "],
    ["See ", "См. "],
    ["More actions for ", "Другие действия для "], ["Review permissions for ", "Проверить разрешения для "],
    ["Fix with Agent: ", "Исправить с помощью агента: "], ["Auth code for ", "Код авторизации для "],
    ["Authorization code for ", "Код авторизации для "], ["Secret for a new ", "Секрет для нового аккаунта: "],
    ["Secret for ", "Секрет для "], ["Filter skills and rules: ", "Фильтр навыков и правил: "],
    ["Adding plugins from ", "Добавление плагинов из "], ["Opens external link: ", "Открывает внешнюю ссылку: "],
    ["View Diff for ", "Посмотреть изменения: "], ["Cost summary: ", "Сводка расходов: "],
    ["Searched for files: ", "Поиск файлов: "], ["Shared with: ", "Доступ предоставлен: "],
    ["Agent permissions preset selector, current: ", "Набор разрешений агента, текущий: "],
    ["Select model, current: ", "Выбор модели, текущая: "], ["Select harnesses, current: ", "Выбор сред выполнения, текущие: "],
    ["Select modes, current: ", "Выбор режимов, текущие: "], ["Select project, current: ", "Выбор проекта, текущий: "],
    ["Select workspace, current: ", "Выбор рабочей области, текущая: "], ["Environment: ", "Среда: "],
    ["Send now: ", "Отправить сейчас: "], ["Use custom repository: ", "Использовать другой репозиторий: "],
    ["Unmount workspace ", "Отключить рабочую область "], ["Remount workspace ", "Переподключить рабочую область "],
    ["Delete workspace ", "Удалить рабочую область "], ["Refresh credentials for ", "Обновить авторизацию для "],
    ["Open conversation ", "Открыть диалог "], ["New ", "Создать: "], ["Set up ", "Настроить "],
    ["Install ", "Установить "], ["Configure ", "Настроить "], ["Toggle ", "Переключить "],
    ["Open ", "Открыть "], ["Close ", "Закрыть "], ["Remove ", "Удалить "], ["Delete ", "Удалить "],
    ["Enable ", "Включить "], ["Edit ", "Изменить "], ["Add ", "Добавить "], ["View ", "Посмотреть "],
    ["Unpin ", "Открепить "], ["Maximize ", "Развернуть "], ["Copy ", "Скопировать "],
    ["Triggered ", "Запущено: "], ["All changes since ", "Все изменения с "],
    ["Work locally on ", "Работать локально: "], ["Worktree from ", "Рабочая копия из "],
    ["Navigate up to parent: ", "Перейти к родительскому элементу: "],
    ["Edit comment: ", "Изменить комментарий: "], ["Aux pane ", "Дополнительная панель "],
    ["System Prompt: ", "Системная инструкция: "], ["Tool Definition: ", "Описание инструмента: "],
    ["Execution Run: ", "Запуск: "], ["Invocation: ", "Вызов: "],
    ["Failed to create ", "Не удалось создать "], ["Failed to archive ", "Не удалось архивировать "],
    ["Failed to delete ", "Не удалось удалить "], ["See more ", "Показать другие "],
  ];
  // Specific templates must precede broad action prefixes.
  let match;
  if ((match = /^Coordinator (.+)$/.exec(value))) return `Координатор: ${{running:"выполняется",paused:"приостановлен",idle:"ожидание",completed:"завершен",failed:"ошибка",stopped:"остановлен"}[match[1]] || match[1]}`;
  if ((match = /^Hey (.+), what should we build today\?$/.exec(value))) return `Привет, ${match[1]}, что создадим сегодня?`;

  if ((match = /^Help us improve (.+)\.$/.exec(value))) return `Помогите улучшить ${match[1]}.`;
  if ((match = /^Showing first ([0-9]+) references$/.exec(value))) return `Показаны первые ссылки: ${match[1]}`;
  if ((match = /^View ([0-9]+) help(?: items)?$/.exec(value))) return `Показать справку (${match[1]})`;
  if ((match = /^Generating (.+) name took > 7 seconds$/.exec(value))) return `Создание названия ${match[1]} заняло более 7 секунд`;
  if ((match = /^Using default (.+) name$/.exec(value))) return `Используется название ${match[1]} по умолчанию`;
  if ((match = /^Creating project (.+) took > 7 seconds$/.exec(value))) return `Создание проекта ${match[1]} заняло более 7 секунд`;
  if ((match = /^Couldn't switch to (.+)$/.exec(value))) return `Не удалось переключиться на ${match[1]}`;
  if ((match = /^Branch (.+) no longer exists$/.exec(value))) return `Ветка ${match[1]} больше не существует`;
  if ((match = /^Voice [Ss]peed, (.+)$/.exec(value))) return `Скорость речи: ${match[1]}`;
  if ((match = /^Best of N \((.+)\)$/.exec(value))) return `Лучший из N (${match[1]})`;
  if ((match = /^(?:Hey (.+)!|Hi (.+)\.)$/.exec(value))) return `Привет, ${match[1] || match[2]}.`;
  if ((match = /^Run (.+) now$/.exec(value))) return `Запустить ${match[1]} сейчас`;
  if ((match = /^See ([0-9]+) more (files)$/.exec(value))) return `Показать еще (${match[1]}): ${{files:"файлы",items:"элементы",references:"ссылки"}[match[2]] || match[2]}`;

  if ((match = /^Open ([^\r\n]{1,200}) skill$/.exec(value))) return `Открыть навык «${match[1]}»`;
  if ((match = /^Source ([1-9][0-9]*)$/.exec(value))) return `Источник ${match[1]}`;
  if ((match = /^Make ([^\r\n]{1,160}?) the default ([^\r\n]{1,100}) account$/.exec(value))) return `Использовать аккаунт ${match[1]} по умолчанию для ${match[2]}`;
  if ((match = /^No cloud plugins found for "(.+)"\.$/.exec(value))) return `Облачные плагины по запросу «${match[1]}» не найдены.`;
  if ((match = /^Switch environment \(([^\r\n]{1,160})\)$/.exec(value))) return `Переключить среду (${match[1]})`;
  if ((match = /^Turn ([1-9][0-9]*) of ([1-9][0-9]*)$/.exec(value))) return `Ход ${match[1]} из ${match[2]}`;
  if ((match = /^Unable to search @([A-Za-z0-9._-]{1,120})$/.exec(value))) return `Не удалось выполнить поиск @${match[1]}`;
  if ((match = /^(Section|Tool) ([1-9][0-9]*)$/.exec(value))) return `${match[1] === "Section" ? "Раздел" : "Инструмент"} ${match[2]}`;
  if ((match = /^Secret for a new (.+) account$/.exec(value))) return `Секрет для нового аккаунта ${match[1]}`;
  if ((match = /^Agents created by this (plugin|bundle|automation) run in a dedicated (project|workspace) with its own permissions\. You can change the permissions in the \2 settings page\.$/.exec(value))) return `Агенты, созданные ${({plugin:"этим плагином",bundle:"этим набором",automation:"этой автоматизацией"})[match[1]]}, работают ${match[2]==="project"?"в отдельном проекте":"в отдельной рабочей области"} со своими разрешениями. Разрешения можно изменить в настройках ${match[2]==="project"?"проекта":"рабочей области"}.`;
  if ((match = /^When toggled on, (.+) collects usage data to help Google enhance performance and features\.$/.exec(value))) return `При включении ${match[1]} собирает данные об использовании, чтобы помочь Google улучшать производительность и функции.`;
  if ((match = /^Receive product updates, tips, and promotions from Google (.+) via email\.$/.exec(value))) return `Получать новости, советы и специальные предложения Google ${match[1]} по электронной почте.`;
  if ((match = /^Changes the base URL (on each extension page|for marketplace search results)\. You must restart (.+) to use the new marketplace after changing this value\.$/.exec(value))) return `Изменяет базовый адрес ${match[1]==="on each extension page"?"страниц расширений":"результатов поиска в каталоге"}. После изменения перезапустите ${match[2]}, чтобы использовать новый каталог.`;
  if ((match = /^When toggled on, (.+) will use your AI credits to fulfill model requests once you're out of model quota\. \1 will always use your model quota first before using AI credits\.$/.exec(value))) return `При включении ${match[1]} использует кредиты ИИ для запросов к моделям после исчерпания лимита. Сначала всегда расходуется лимит модели, затем кредиты ИИ.`;
  if ((match = /^Cannot add folder: "(.+)" is not a valid folder location\.$/.exec(value))) return `Не удалось добавить папку: «${match[1]}» не является допустимым путем к папке.`;
  if ((match = /^Cannot add folder with unparseable URI: (.+)$/.exec(value))) return `Не удалось добавить папку: не удалось разобрать адрес ${match[1]}`;
  if ((match = /^This (project|workspace) overrides your global permission settings\.$/.exec(value))) return `${match[1]==="project"?"Этот проект":"Эта рабочая область"} переопределяет глобальные разрешения.`;
  if ((match = /^Agent settings and permissions for conversations outside of (projects|workspaces)\.$/.exec(value))) return `Настройки и разрешения агента для диалогов вне ${match[1]==="projects"?"проектов":"рабочих областей"}.`;
  if ((match = /^Manage (project|workspace) (resources|folders), agent settings, and permissions\.$/.exec(value))) return `Управление ${match[2]==="resources"?"ресурсами":"папками"} ${match[1]==="project"?"проекта":"рабочей области"}, настройками и разрешениями агента.`;
  if ((match = /^No (accounts|plugins|skills|rules|agents|servers|tasks) (matching your search|configured\.)$/.exec(value))) return `Нет ${match[2]==="configured."?"настроенных ":""}${({accounts:"аккаунтов",plugins:"плагинов",skills:"навыков",rules:"правил",agents:"агентов",servers:"серверов",tasks:"задач"})[match[1]]}${match[2]==="configured."?".":", соответствующих поиску"}`;
  if ((match = /^(Couldn't|Failed to) (delete|archive|unarchive|fork|rename) conversation$/.exec(value))) return `Не удалось ${({delete:"удалить",archive:"архивировать",unarchive:"восстановить из архива",fork:"создать ответвление",rename:"переименовать"})[match[2]]} диалог`;
  if ((match = /^The (.+) MCP server requires configuration parameters before it can be started\.$/.exec(value))) return `Для запуска сервера MCP ${match[1]} необходимо задать параметры подключения.`;
  if ((match = /^Install folder "(.+)" is already in use$/.exec(value))) return `Папка установки «${match[1]}» уже используется`;
  if ((match = /^Add ([0-9]+) plugins? from (.+)$/.exec(value))) return `Добавить плагины (${match[1]}) из ${match[2]}`;
  if ((match = /^Add all · ([0-9]+)$/.exec(value))) return `Добавить все (${match[1]})`;
  if ((match = /^(Enabled|Started|Restarted|Deleted) "(.+)"\.$/.exec(value))) return `${({Enabled:"Включено",Started:"Запущено",Restarted:"Перезапущено",Deleted:"Удалено"})[match[1]]}: «${match[2]}».`;
  if ((match = /^Created automation "(.+)"\.$/.exec(value))) return `Создана автоматизация «${match[1]}».`;
  if ((match = /^Refreshed credentials for "(.+)"\.$/.exec(value))) return `Авторизация для «${match[1]}» обновлена.`;
  if ((match = /^Failed to (start|update|save|delete|refresh credentials for) "(.+)"\.?$/.exec(value))) return `${({start:"Не удалось запустить",update:"Не удалось обновить",save:"Не удалось сохранить",delete:"Не удалось удалить","refresh credentials for":"Не удалось обновить авторизацию для"})[match[1]]} «${match[2]}».`;
  if ((match = /^Failed to (.+?): (.+)$/.exec(value))) {
    const actions = {"save configuration":"сохранить настройки","remove agent":"удалить агента","save project Google3 configuration":"сохранить настройки проекта Google3","resolve folder":"определить папку","save project":"сохранить проект","save project settings":"сохранить настройки проекта","save project permissions":"сохранить разрешения проекта","save settings":"сохранить настройки","create project":"создать проект","save project branch":"сохранить ветку проекта","unarchive project":"восстановить проект из архива","select workspace":"выбрать рабочую область","create workspace":"создать рабочую область"};
    if (actions[match[1]]) return `Не удалось ${actions[match[1]]}: ${match[2]}`;
  }
  if ((match = /^See ([0-9]+) more(?: (skills|rules|agents|plugins))?$/.exec(value))) return `Показать еще (${match[1]})${match[2]?" — "+({skills:"навыки",rules:"правила",agents:"агенты",plugins:"плагины"})[match[2]]:""}`;
  if ((match = /^See more (skills|rules|agents|plugins)$/.exec(value))) return `Показать другие ${({skills:"навыки",rules:"правила",agents:"агенты",plugins:"плагины"})[match[1]]}`;
  if ((match = /^(Unnamed Agent|Rule|Conversation|Navigate to step|Go to slide|Go to page) ([0-9]+)$/.exec(value))) return `${({"Unnamed Agent":"Агент без имени","Rule":"Правило","Conversation":"Диалог","Navigate to step":"Перейти к шагу","Go to slide":"Перейти к слайду","Go to page":"Перейти к странице"})[match[1]]} ${match[2]}`;
  if ((match = /^Question ([0-9]+) of ([0-9]+)$/.exec(value))) return `Вопрос ${match[1]} из ${match[2]}`;
  if ((match = /^Marked ([0-9]+) conversations as read$/.exec(value))) return `Диалогов отмечено прочитанными: ${match[1]}`;
  if ((match = /^(Load older messages|No more older messages), showing ([0-9]+) of ([0-9]+)$/.exec(value))) return `${match[1]==="Load older messages"?"Загрузить более ранние сообщения":"Более ранних сообщений нет"}; показано ${match[2]} из ${match[3]}`;
  if ((match = /^Scroll to: (.+) on page ([0-9]+)$/.exec(value))) return `Перейти к «${match[1]}» на странице ${match[2]}`;
  if ((match = /^Page ([0-9]+) failed to load$/.exec(value))) return `Не удалось загрузить страницу ${match[1]}`;
  if ((match = /^(Unfold|Fold) lines ([0-9]+)-([0-9]+)$/.exec(value))) return `${match[1] === "Unfold" ? "Развернуть" : "Свернуть"} строки ${match[2]}–${match[3]}`;
  if ((match = /^Label for ([^\r\n]{1,180})$/.exec(value))) return `Метка для ${match[1]}`;
  if ((match = /^Sign in to ([^\r\n]{1,180}) on this computer$/.exec(value))) return `Войти в ${match[1]} на этом компьютере`;
  if ((match = /^Sign in to ([^\r\n]{1,180}) in the cloud$/.exec(value))) return `Войти в ${match[1]} в облаке`;
  if ((match = /^Account this MCP server uses: ([^\r\n]{1,180})$/.exec(value))) return `Аккаунт этого сервера MCP: ${match[1]}`;
  if ((match = /^More for ([^\r\n]{1,180})$/.exec(value))) return `Дополнительные действия для ${match[1]}`;
  if ((match = /^Low contrast ratio \(([0-9]+(?:\.[0-9]+)?):1\)\. Text may be hard to read\.$/.exec(value))) return `Низкая контрастность (${match[1]}:1). Текст может быть трудно читать.`;
  if ((match = /^Trajectory not found \((displayed|not displayed)\)\.$/.exec(value))) return `Траектория не найдена (${match[1] === "displayed" ? "отображалась" : "не отображалась"}).`;
  if ((match = /^Open the (.+) plugin$/.exec(value))) return `Открыть плагин ${match[1]}`;
  if ((match = /^Creating workspace "(.+)"\.\.\.$/.exec(value))) return `Создание рабочей области «${match[1]}»…`;
  if ((match = /^Searched for "(.+)"$/.exec(value))) return `Поиск «${match[1]}»`;
  if ((match = /^For (.+), telemetry is force disabled\.$/.exec(value))) return `Для ${match[1]} телеметрия принудительно отключена.`;
  if ((match = /^Sign in to use (.+)!$/.exec(value))) return `Войдите, чтобы использовать ${match[1]}!`;
  if ((match = /^Sign in to ([^\r\n]{1,180})$/.exec(value))) return `Войти в ${match[1]}`;
  if ((match = /^Manage (.+) app settings\.$/.exec(value))) return `Управление настройками приложения ${match[1]}.`;
  if ((match = /^Reset ([0-9]+) overrides?$/.exec(value))) return `Сбросить переопределения (${match[1]})`;
  if ((match = /^(Add new|Confirm add) (.+) item$/.exec(value))) return `${match[1]==="Add new"?"Добавить новый элемент":"Подтвердить добавление элемента"}: ${match[2]}`;
  if ((match = /^All (task|automation)s run as Flash\.$/.exec(value))) return `Все ${match[1]==="task"?"задачи":"автоматизации"} выполняются с моделью Flash.`;
  if ((match = /^Edit (project|workspace) name$/.exec(value))) return `Изменить название ${match[1]==="project"?"проекта":"рабочей области"}`;
  if ((match = /^Duplicate (project|workspace) name$/.exec(value))) return `Такое название ${match[1]==="project"?"проекта":"рабочей области"} уже используется`;
  if ((match = /^View (image|video|audio) ([0-9]+)$/.exec(value))) return `Открыть ${({image:"изображение",video:"видео",audio:"аудио"})[match[1]]} ${match[2]}`;
  if ((match = /^User uploaded media ([0-9]+)$/.exec(value))) return `Медиафайл пользователя ${match[1]}`;
  if ((match = /^Copy entire (.+) JSON$/.exec(value))) return `Скопировать весь JSON: ${match[1]}`;
  if ((match = /^Artifacts \(([0-9]+) Files for Conversation\)$/.exec(value))) return `Артефакты (файлов диалога: ${match[1]})`;
  if ((match = /^Debug Mode (Enabled|Disabled)$/.exec(value))) return `Режим отладки ${match[1]==="Enabled"?"включен":"выключен"}`;
  if ((match = /^Unused capacity: ([0-9 ,]+) tokens$/.exec(value))) return `Неиспользованный объем: ${match[1]} токенов`;
  if ((match = /^View ([0-9]+) side questions?$/.exec(value))) return `Показать дополнительные вопросы (${match[1]})`;
  if ((match = /^(Subagents|Terminal|Changes Overview) \((.+)\)$/.exec(value))) return `${({Subagents:"Субагенты",Terminal:"Терминал","Changes Overview":"Обзор изменений"})[match[1]]} (${match[2]})`;
  if ((match = /^Build with (.+) Plugins$/.exec(value))) return `Разработка с плагинами ${match[1]}`;
  if ((match = /^Configure ([^\r\n]{1,180}), values missing$/.exec(value))) return `Настроить ${match[1]}: не все параметры заполнены`;
  if ((match = /^(Reconnect|Disconnect) ([^\r\n]{1,180})$/.exec(value))) return `${match[1] === "Reconnect" ? "Переподключить" : "Отключить"} ${match[2]}`;
  if ((match = /^Cancel Questionnaire and Stop the Agent \(([^\r\n]{1,40})\)$/.exec(value))) return `Отменить опрос и остановить агента (${match[1]})`;
  if ((match = /^App view for ([^\r\n]{1,180})$/.exec(value))) return `Панель приложения для ${match[1]}`;
  if ((match = /^Open URL in system browser: ([^\r\n]{1,2000})$/.exec(value))) return `Открыть адрес в системном браузере: ${match[1]}`;
  if ((match = /^(Suggested sending|Error sending|Sending) (input|termination request) to command$/.exec(value))) return `${({"Suggested sending":"Предложена отправка", "Error sending":"Ошибка отправки", "Sending":"Отправка"})[match[1]]} ${match[2] === "input" ? "ввода" : "запроса завершения"} команде`;
  if ((match = /^Chunk ([0-9]+)$/.exec(value))) return `Фрагмент ${match[1]}`;
  if ((match = /^(Generating with|Generated with|Generate with) ([^\r\n]{1,160}) 🍌$/.exec(value))) return `${({"Generating with":"Создание с помощью", "Generated with":"Создано с помощью", "Generate with":"Создать с помощью"})[match[1]]} ${match[2]} 🍌`;
  if ((match = /^Sort and filter conversations \(([0-9]+) active\)$/.exec(value))) return `Сортировка и фильтр диалогов (активных: ${match[1]})`;
  if ((match = /^Go to turn ([0-9]+) of ([0-9]+)$/.exec(value))) return `Перейти к ходу ${match[1]} из ${match[2]}`;
  if ((match = /^No (plugin|agent|server|skill|rule|project) found for$/.exec(value))) return `Не найден ${({plugin:"плагин",agent:"агент",server:"сервер",skill:"навык",rule:"правило",project:"проект"})[match[1]]} для`;
  if (!allowActionPrefixes) return null;
  const toolToggle = /^(Enable|Disable) ([^\r\n]{1,240}) tool for ([^\r\n]{1,160})$/.exec(value);
  if (toolToggle) return (toolToggle[1] === "Enable" ? "Включить" : "Отключить") + " инструмент «" + toolToggle[2] + "» для «" + toolToggle[3] + "»";
  if (!allowGenericPrefixes) return null;
  for (const [source, translation] of prefixes.sort((a,b)=>b[0].length-a[0].length)) if (value.startsWith(source) && value.length > source.length) return translation + value.slice(source.length);
  return null;
}

const NAMED_CATALOG_DESCRIPTIONS = require("./dicts/catalog-copy-2.32.1.json").filter(item => item.nameSuffix);
function translateCatalogDescription(value) {
  for (const item of NAMED_CATALOG_DESCRIPTIONS) {
    if (!value.startsWith(item.source)) continue;
    const end = value.indexOf(item.nameSuffix, item.source.length);
    if (end < 0 || !/^[A-Za-z][A-Za-z '-]{0,79}$/.test(value.slice(item.source.length, end))) continue;
    const tail = value.slice(end + item.nameSuffix.length);
    if (!tail || /^(?: |\.\.\.|…)/.test(tail)) return item.translation;
  }
  for (const [source, translated] of CATALOG_DESCRIPTIONS) {
    if (value === source || value.startsWith(source + " ") || value.startsWith(source + "...") || value.startsWith(source + "…")) return translated;
  }
  return null;
}

// Ambiguous labels belong only to the application's activity headers. In
// particular, the model mode named Thinking must retain its original spelling.
function translateActivityStatus(value) {
  if (typeof value !== "string") return null;
  value = value.trim();
  if (value === "Thinking") return "Думает";
  const exit = /^([·•] ?)?Exited with code(?: (-?[0-9]+)(\.)?)?$/.exec(value);
  if (exit) return `${exit[1] || ""}Завершено с кодом${exit[2] ? " " + exit[2] : ""}${exit[3] || ""}`;
  // Only the finite tool-group summary grammar emitted by Antigravity 2.32.1.
  // This function runs exclusively in activity headers, including animation slots.
  const parts = value.split(", ");
  if (!parts.length || parts.length > 3) return null;
  const result = [];
  let previousKind = -1;
  for (let index = 0; index < parts.length; index++) {
    const part = parts[index];
    let kind, translated, match;
    if (index === 0 && (match = /^Explored(?: (file|files|artifact|artifacts))?$/.exec(part))) {
      kind = 0;
      translated = { file: "Изучен файл", files: "Изучены файлы", artifact: "Изучен артефакт", artifacts: "Изучены артефакты" }[match[1]] || "Изучение завершено";
    } else if ((match = /^(Ran|ran) (command|commands)$/.exec(part)) && match[1] === (index ? "ran" : "Ran")) {
      kind = 1;
      translated = match[2] === "command" ? "Выполнена команда" : "Выполнены команды";
    } else if ((match = /^(Edited|edited)(?: (file|files|artifact|artifacts))?$/.exec(part)) && match[1] === (index ? "edited" : "Edited")) {
      kind = 2;
      translated = { file: "Изменен файл", files: "Изменены файлы", artifact: "Изменен артефакт", artifacts: "Изменены артефакты" }[match[2]] || "Редактирование завершено";
    } else return null;
    if (kind <= previousKind) return null;
    previousKind = kind;
    result.push(index ? translated[0].toLowerCase() + translated.slice(1) : translated);
  }
  return result.join(", ");
}

function makePreloadScript(dictionary) {
  const dictionaryJson = JSON.stringify(dictionary);
  return `${START}
(() => {
  "use strict";
  // Only exact fixed-interface labels are translated. User prompts, model
  // responses, source code, terminals, editors, and browser content are kept.
  const dictionary = ${dictionaryJson};
  const localCommandMenu = typeof location !== "undefined" && typeof window !== "undefined" &&
    location.protocol === "http:" && location.hostname === "127.0.0.1" && location.port &&
    window.top === window && (typeof isRemoteWindow === "undefined" || !isRemoteWindow);
  const lookupCommandMenu = localCommandMenu
    ? (${createCommandMenuLookup.toString()})(${JSON.stringify(COMMAND_MENU)}) : null;
  const refreshCommandMenu = lookupCommandMenu ? (${createCommandMenuView.toString()})(lookupCommandMenu) : null;
  const translateCustomizationBudget = ${translateCustomizationBudget.toString()};
  const translateSkillDescription = ${translateSkillDescription.toString()};
  const normalize = ${normalizeUiCopy.toString()};
  const exact = new Map(Object.entries(dictionary).map(([key, value]) => [normalize(key), value]));
  const lower = new Map(Object.entries(dictionary).map(([key, value]) => [normalize(key).toLowerCase(), value]));
  const blockedTags = new Set(["SCRIPT", "STYLE", "CODE", "PRE", "INPUT", "TEXTAREA", "SVG", "CANVAS", "SYMBOL", "PATH"]);
  const blockedClasses = ["monaco-editor", "editor-container", "terminal", "output-view", "debug-console", "code-view", "artifact-container", "suggest-widget", "chat-message", "assistant-message", "user-message", "conversation-message", "cursor-edit", "markdown", "prose"];
  const blockedSelectors = ["[contenteditable='true']", "[data-testid='user-input-step']", "[data-testid='planner-response-text']", "[data-testid='setup-script-output']", "[data-ag-localization-skip]", "[data-message-id]", "[data-turn-id]", "[data-testid*='message']", "article", "pre", "code", "textarea", "input"];
  const markdownRoot = "[data-markdown-root]";
  const markdownNotices = "[data-testid='toast-notification'], [data-testid='nux-card']";
  const chatResponse = "[data-testid='agent-response'], [data-session-message-id]";
  const blockedDescendants = [...blockedSelectors, markdownRoot].join(", ");
  const markdownTableMenu = "[data-testid='markdown-table-menu']";
  const markdownScrollLabel = "[aria-label='Scrollable table']";
  const sessionControls = [
    "button[data-testid='session-copy-thread-link']",
    "button[data-testid='session-reaction-details-toggle']",
    "li[data-testid='session-reaction-overflow']",
    "div[data-testid='session-message-quote-block'][data-quote-unloaded='true']",
  ].join(", ");
  const historyButton = "[data-testid='load-older-messages-button']";
  const queueCard = "[data-testid='queued-messages-card']";
  const queueDragOverlay = "[data-testid='queued-message-drag-overlay']";
  const queueList = "[data-testid='queued-messages-list']";
  const queueRow = "div[data-queued-msg-id]";
  const queueAction = "button[data-queued-action]";
  const queueDecorators = "[data-testid='queued-decorators']";
  const queuePlaceholder = "span.text-muted-foreground.line-clamp-2";
  const queueTitle = "[data-testid='queued-messages-title']";
  const queueStatus = "[data-testid='queued-messages-status']";
  const queueToggle = "[data-testid='queued-messages-expand-button']";
  const queueHidden = "span.sr-only[data-find-ignore='true']";
  const queueTextControls = [queueTitle, queueStatus, queueHidden, queuePlaceholder].join(", ");
  const queueControls = [queueCard, queueTitle, queueStatus, queueToggle, queueHidden, queueRow, queueAction, queuePlaceholder, queueDecorators].join(", ");
  const userMessageToolbar = "[data-testid='user-message-actions']";
  const messageToolbar = "[data-testid='cascade-system-message-toolbar'], " + userMessageToolbar;
  const messageToolbarTime = "span[data-screenshot-volatile='true'][data-tooltip-id]";
  const messageToolbarLabels = new Map([
    ["Copy", "Копировать"],
    ["Copied", "Скопировано"],
    ["Good response", "Хороший ответ"],
    ["Bad response", "Плохой ответ"],
    ["Fork Conversation", "Разветвить диалог"],
    ["Creating Fork...", "Создание форка..."],
    ["Insert into main conversation", "Вставить в основной диалог"],
    ["Unarchive the main conversation to insert", "Верните основной диалог из архива, чтобы вставить"],
    ["Undo to this point", "Отменить до этого момента"],
    ["Cannot revert this message", "Невозможно откатить это сообщение"],
    ["Cannot revert a message that is still being sent", "Нельзя отменить сообщение, которое еще отправляется"],
    ["Cannot revert to a message that was cleared to save space", "Нельзя отменить изменения до сообщения, которое было очищено для экономии места"],
    ["Cannot revert a message sent while the agent was running", "Нельзя отменить сообщение, отправленное во время работы агента"],
    ["Cannot revert messages before or at the point where Best of N mode was triggered", "Невозможно откатить сообщения до или в момент запуска режима Best of N"],
    ["Cannot revert messages from before this conversation was forked", "Нельзя отменить сообщения, отправленные до ответвления этого разговора"],
    ["Cannot revert messages with artifact comments", "Невозможно откатить сообщения с комментариями к артефактам"],
    ["Cannot revert messages with file diff comments", "Невозможно откатить сообщения с комментариями к диффам файлов"],
    ["Cannot revert messages with file comments", "Невозможно откатить сообщения с комментариями к файлам"],
  ]);

  const PERMISSION_SCOPES = ${JSON.stringify(PERMISSION_SCOPES)};
  const PERMISSION_PREFIXES = ${JSON.stringify(PERMISSION_PREFIXES)};
  const TASK_ACTIVITY_TITLES = ${JSON.stringify(TASK_ACTIVITY_TITLES)};
  const translateSettingsExtra = ${translateSettingsExtra.toString()};
  const translateUiCount = ${translateUiCount.toString()};
  const createUiTemplateTranslator = ${createUiTemplateTranslator.toString()};
  const translateUiTemplate = createUiTemplateTranslator(${JSON.stringify(UI_TEMPLATE_COPY)});
  const reviewedUiLiterals = new Map(${JSON.stringify([...reviewedUiLiterals])});
  const createReviewedTemplateTranslator = ${createReviewedTemplateTranslator.toString()};
  const translatePriorityUiTemplate = createReviewedTemplateTranslator(${JSON.stringify(priorityUiTemplates)}, createUiTemplateTranslator);
  const translateReviewedTemplate = createReviewedTemplateTranslator(${JSON.stringify(reviewedUiTemplates)}, createUiTemplateTranslator);
  const createI18nHintsTranslator = ${createI18nHintsTranslator.toString()};
  const translateI18nHint = createI18nHintsTranslator(${JSON.stringify(I18N_HINTS)});
  const translatePlanChipLabel = ${translatePlanChipLabel.toString()};
  const translateModelSelectorLabel = ${translateModelSelectorLabel.toString()};
  const translateModelEffort = ${translateModelEffort.toString()};
  const translateOrchestratorPlanner = ${translateOrchestratorPlanner.toString()};
  const translateRelativeTimestamp = ${translateRelativeTimestamp.toString()};
  const translateGreeting = ${translateGreeting.toString()};
  const stockImageLabels = new Set([
    "Enlarged media", "Selected element preview", "Artifact image", "image for comment",
    "image for artifact level comment", "Selected region", "Browser screenshot", "Mermaid diagram",
  ]);
  const UI_FRAGMENT_SOURCES = new Set(${JSON.stringify(UI_FRAGMENT_SOURCES)});
  const translateUiFragment = ${translateUiFragment.toString()};
  const translateDynamicUiText = ${translateDynamicUiText.toString()};
  const translateActivityTitle = ${translateActivityTitle.toString()};
  const translateActivityStatus = ${translateActivityStatus.toString()};
  const translateScopedUiText = ${translateScopedUiText.toString()};
  const CATALOG_DESCRIPTIONS = ${JSON.stringify(CATALOG_DESCRIPTIONS)};
  const NAMED_CATALOG_DESCRIPTIONS = ${JSON.stringify(NAMED_CATALOG_DESCRIPTIONS)};
  const translateCatalogDescription = ${translateCatalogDescription.toString()};
  const permissionTitles = new Map([
    ["Allow checking Docker contexts and Postgres service path?", "Разрешить проверку контекстов Docker и пути к службе PostgreSQL?"],
  ]);
  const translatePermissionText = (value) => {
    const normalized = normalize(value);
    if (permissionTitles.has(normalized)) return permissionTitles.get(normalized);
    if (/^Allow\\s+.+\\?$/i.test(normalized)) return "Разрешить действие агента?";
    if (/^Yes, allow this time$/i.test(normalized)) return "Да, разрешить сейчас";
    if (/^No\\s*\\(tell the agent what to do instead\\)$/i.test(normalized)) return "Нет (указать агенту другой вариант)";
    if (/^Submit\\s+([↵⏎])$/i.test(normalized)) return "Отправить " + normalized.slice(-1);
    const templates = [
      [/^Yes, and always allow\\s+(.+?)\\s+in this conversation$/i, "Да, всегда разрешать $1 в этом диалоге"],
      [/^Yes, and always allow\\s+(.+?)\\s+when not in a project$/i, "Да, всегда разрешать $1 вне проекта"],
      [/^Yes, and always allow\\s+(.+?)\\s+in this project$/i, "Да, всегда разрешать $1 в этом проекте"],
      [/^Yes, and always allow\\s+(.+?)\\s+in all projects$/i, "Да, всегда разрешать $1 во всех проектах"],
      [/^Yes, and always allow\\s+(.+)$/i, "Да, всегда разрешать $1"],
    ];
    for (const [pattern, replacement] of templates) {
      if (pattern.test(normalized)) return normalized.replace(pattern, replacement);
    }
    return null;
  };
  // Short pieces surrounding icons are fixed UI text only inside notification cards.
  const notificationFragments = new Map([
    ["Search conversations with", "Ищите диалоги с помощью"],
    ["in the top left.", "в левом верхнем углу."],
    ["View archived in the sidebar (", "Архивные диалоги доступны в боковой панели ("],
    ["menu).", "меню)."],
  ]);
  const planHintFragments = new Map([
    ["Type", "Нажмите"],
    ["and select", "и выберите"],
    ["to have the agent generate a plan.", "чтобы агент составил план."],
  ]);
  const isPlanHintUi = (node) => {
    let current = node && node.nodeType === Node.ELEMENT_NODE ? node : node && node.parentElement;
    while (current) {
      if (current.matches("[data-testid='plan-command-fyi-alert']")) return true;
      current = current.parentElement;
    }
    return false;
  };
  const isNotificationUi = (node) => {
    let current = node && node.nodeType === Node.ELEMENT_NODE ? node : node && node.parentElement;
    while (current) {
      if (current.matches("[data-testid='nux-card']") || current.matches("[data-testid='toast-notification']") || current.matches("[role='tooltip']") || current.matches("[role='alert']") || current.matches("[role='status']")) return true;
      current = current.parentElement;
    }
    return false;
  };
  const translationFor = (value, notificationUi = false, planHintUi = false, attributeUi = false) => {
    const normalized = normalize(value);
    if (!normalized) return null;
    if (planHintUi && planHintFragments.has(normalized)) return planHintFragments.get(normalized);
    if (reviewedUiLiterals.has(normalized)) return reviewedUiLiterals.get(normalized);
    // A reviewed complete description wins over broad action prefixes such as Connect.
    const catalogTranslation = translateCatalogDescription(normalized);
    if (catalogTranslation) return catalogTranslation;
    const dynamicTranslation = translateDynamicUiText(String(value || "").trim()) || translateDynamicUiText(normalized);
    if (dynamicTranslation) return dynamicTranslation;
    const raw = String(value || "").trim();
    const scoped = notificationUi || attributeUi;
    const permissionTranslation = translatePermissionText(normalized);
    if (permissionTranslation) return permissionTranslation;
    return (notificationUi && notificationFragments.get(normalized))
      || exact.get(normalized) || lower.get(normalized.toLowerCase())
      || translatePriorityUiTemplate(raw, scoped) || translateScopedUiText(raw, scoped, false)
      || translateUiTemplate(raw) || translateReviewedTemplate(raw, scoped)
      || translateI18nHint(raw, scoped) || translateScopedUiText(raw, scoped) || null;
  };
  const isBlocked = (node, allowFormFieldAttributes = false, allowMarkdownControl = false, queue = null) => {
    const notificationUi = isNotificationUi(node);
    const target = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
    let current = target;
    const isAncestor = (ancestor, descendant) => {
      for (let p = descendant?.parentElement; p; p = p.parentElement) if (p === ancestor) return true;
      return false;
    };
    const isUserToolbar = Boolean(queue && queue.matches(userMessageToolbar));
    while (current) {
      if (current.nodeType !== Node.ELEMENT_NODE) return true;
      const isTargetFormField = allowFormFieldAttributes && current === target && /^(INPUT|TEXTAREA)$/.test(current.tagName);
      if (blockedTags.has(current.tagName) && !isTargetFormField) return true;
      if (current.getAttribute("translate") === "no") return true;
      // CustomMarkdown renders chat content as well as stock notice copy.
      if (!allowMarkdownControl && current.matches(markdownRoot) &&
          (!current.closest(markdownNotices) || current.closest(chatResponse))) return true;
      if (refreshCommandMenu && current.getAttribute("role") === "option" &&
          current.closest('[data-mention-menu][role="listbox"]')) {
        // Navigation categories still use the standard UI dictionary.
        const category = current.querySelector("[data-testid='menu-category-row']");
        if (!category || category.querySelector("[data-ag-public-command-ru]")) return true;
      }
      if (blockedSelectors.some((selector) => {
        if (isTargetFormField && (selector === "input" || selector === "textarea")) return false;
        if (selector === "[data-testid*='message']" && current.matches(historyButton)) return false;
        // Only the dedicated protected-control passes can ignore their own known message wrapper nodes.
        if (queue && selector === "[data-testid*='message']" && (current === target || current === queue ||
            (queue.matches(queueCard) && current.matches(queueList) && current.closest(queueCard) === queue))) return false;
        if (isUserToolbar && selector === "[data-testid='user-input-step']" && isAncestor(current, queue)) return false;
        return current.matches(selector);
      })) return true;
      const classes = typeof current.className === "string" ? current.className : "";
      if (classes.split(/\\s+/).includes("font-mono")) {
        for (let owner = current.parentElement; owner; owner = owner.parentElement) {
          if (owner.getAttribute("data-testid") === "run-command-step") return true;
        }
      }
      const inUserMessageToolbar = isUserToolbar && (current === queue || isAncestor(current, queue) || isAncestor(queue, current));
      if (blockedClasses.some((className) => classes.includes(className) &&
          !(notificationUi && (className === "markdown" || className === "prose")) &&
          !(inUserMessageToolbar && className === "user-message"))) return true;
      current = current.parentElement;
    }
    return false;
  };
  const isActivityTitleUi = (node) => {
    let current = node && (node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement);
    let header = null;
    while (current) {
      // Rendered command and file-name spans are never translation targets.
      const classes = typeof current.className === "string" ? current.className : "";
      if (classes.split(/\\s+/).includes("font-mono")) return false;
      if (current.tagName === "BUTTON" && current.getAttribute("data-testid") === "tool-group-collapsible") return true;
      if (current.tagName === "DIV" && current.getAttribute("data-testid") === "ephemeral-tool-status") return true;
      if (current.getAttribute("data-testid") === "thinking-collapsible-trigger") return true;
      // The compact (non-verbose) thinking indicator has no test id in 2.25.
      if (current.tagName === "DIV" && ["tabular-nums", "min-h-8", "select-none", "text-muted-foreground", "rounded-lg", "text-left", "gap-1.5"].every(token => classes.split(/\\s+/).includes(token))) return true;
      if (current.tagName === "DIV" && ["rounded-t-lg", "-m-1", "mb-0.5", "transition-colors", "border-border", "bg-muted"].every(token => classes.split(/\\s+/).includes(token))) return true;
      if (classes.includes("min-h-8") && classes.includes("select-none")) header = current;
      if (current.getAttribute("data-testid") === "run-command-step") return !!header && current.children[0] === header;
      current = current.parentElement;
    }
    return false;
  };
  const translateText = (node) => {
    if (!node || isBlocked(node)) return;
    const source = node.nodeValue;
    const parent = node.parentElement;
    const classes = typeof parent?.className === "string" ? parent.className.split(/\\s+/) : [];
    const timestamp = parent?.tagName === "SPAN" && parent.getAttribute("data-screenshot-volatile") === "true" &&
      parent.getAttribute("data-tooltip-id") && classes.includes("whitespace-nowrap") && classes.includes("cursor-default");
    const sidebarTime = parent?.tagName === "SPAN" && parent.getAttribute("data-screenshot-volatile") === "true" &&
      classes.includes("min-w-4") && classes.includes("tabular-nums") && classes.includes("text-right");
    const testId = parent?.getAttribute("data-testid");
    const modelControl = parent?.parentElement?.parentElement;
    const controlId = modelControl?.getAttribute("data-testid");
    const secondaryModelLabel = parent?.tagName === "SPAN" && classes.includes("opacity-70");
    const triggerDetail = secondaryModelLabel && controlId === "model-selector-trigger" &&
      parent.parentElement.firstElementChild === parent;
    const planner = testId === "model-selector-orchestrator-model" ||
      (triggerDetail && modelControl.getAttribute("data-model-label")?.startsWith("Orchestrator "));
    const effort = (["model-selector-effort-option", "orchestrator-picker-effort"].includes(testId) &&
      parent.hasAttribute("data-effort")) || triggerDetail ||
      (secondaryModelLabel && (controlId === "orchestrator-picker-row" ||
        parent.previousElementSibling?.getAttribute("data-testid") === "model-selector-effort-group"));
    const gptMedium = source.trim() === "GPT-OSS 120B (Medium)" &&
      parent?.closest(":is([data-testid='model-selector-item'], [data-testid='model-selector-trigger'])[data-model-label='GPT-OSS 120B (Medium)']");
    const contextFragment = (source.trim() === "Free" || source.trim() === "of") &&
      parent?.closest?.("[data-testid='context-usage-panel']") && (source.trim() === "Free" ? "Свободно" : "из");
    const contextual = contextFragment || (timestamp || sidebarTime ? translateRelativeTimestamp(source.trim(), Boolean(timestamp)) :
      planner ? translateOrchestratorPlanner(source.trim()) :
      gptMedium ? "GPT-OSS 120B (" + translateModelEffort("Medium") + ")" :
      effort ? translateModelEffort(source.trim()) :
      parent?.closest?.("[data-testid='home-greeting']") || (parent?.tagName === "P" && classes.includes("entrance-step"))
        ? translateGreeting(source.trim()) : null);
    if (contextual) {
      node.nodeValue = (source.match(/^\\s*/) || [""])[0] + contextual + (source.match(/\\s*$/) || [""])[0];
      return;
    }
    if (UI_FRAGMENT_SOURCES.has(source.trim()) || /^in [^\\r\\n]{1,80}$/.test(source.trim())) {
      const contexts = [];
      let parent = node.parentElement;
      for (let depth = 0; parent && depth < 5; depth++, parent = parent.parentElement) {
        if (["BODY", "HTML"].includes(parent.tagName)) break;
        if (typeof parent.querySelectorAll === "function" && parent.querySelectorAll(blockedDescendants).length) break;
        const text = typeof parent.textContent === "string" ? parent.textContent : "";
        if (text.length > 1800) break;
        const controls = [];
        for (const testId of ["automation-model-value", "sidecar-project-link"]) {
          if (typeof parent.querySelectorAll === "function" && parent.querySelectorAll("[data-testid='" + testId + "']").length) controls.push(testId);
        }
        contexts.push({ text, testId: parent.getAttribute("data-testid"), controls });
      }
      const fragment = translateUiFragment(source.trim(), contexts);
      if (fragment !== null) {
        node.nodeValue = (source.match(/^\\s*/) || [""])[0] + fragment + (source.match(/\\s*$/) || [""])[0];
        return;
      }
    }
    const translated = translateCustomizationBudget(source.trim(), parent) ||
      (lookupCommandMenu && translateSkillDescription(source.trim(), parent, lookupCommandMenu)) ||
      (isActivityTitleUi(node) && (translateActivityStatus(source.trim()) || translateActivityTitle(source.trim()))) ||
      translationFor(source, isNotificationUi(node), isPlanHintUi(node));
    if (!translated || translated === source) return;
    const leading = (source.match(/^\\s*/) || [""])[0];
    const trailing = (source.match(/\\s*$/) || [""])[0];
    const replacement = leading + translated + trailing;
    if (replacement !== source) node.nodeValue = replacement;
  };
  const translateAttributes = (element) => {
    const isFormField = element && /^(INPUT|TEXTAREA)$/.test(element.tagName);
    if (!element || isBlocked(element, isFormField)) return;
    if (element.getAttribute("data-testid") === "model-selector-panel") {
      const popup = element.closest('[role="menu"]');
      if (popup?.classList.contains("max-w-80") && popup.classList.contains("!w-max")) {
        popup.style.minWidth = "min(16rem, calc(100vw - 16px))";
        popup.style.maxWidth = "min(24rem, calc(100vw - 16px))";
      }
    }
    const activityUi = isActivityTitleUi(element);
    for (const attribute of ["placeholder", "aria-placeholder", "title", "aria-label", "aria-description", "data-placeholder", "data-tooltip",
      ...(element.tagName === "IMG" ? ["alt"] : []), ...(activityUi ? ["data-slot-in", "data-slot-out"] : [])]) {
      if (isFormField && attribute !== "placeholder" && attribute !== "aria-placeholder") continue;
      const source = element.getAttribute(attribute);
      if (attribute === "alt") {
        const translated = stockImageLabels.has(source) ? reviewedUiLiterals.get(source) :
          /^(?:Enlarged media: |Artifact image |User uploaded media |Image: )/.test(source)
            ? translateReviewedTemplate(source, true) : null;
        if (translated) element.setAttribute(attribute, translated);
        continue;
      }
      const planLabel = attribute === "aria-label" && element.getAttribute("data-testid") === "step-plan-chip"
        ? translatePlanChipLabel(source, element.getAttribute("aria-expanded")) : null;
      const modelLabel = attribute === "aria-label" && element.getAttribute("data-testid") === "model-selector-trigger"
        ? translateModelSelectorLabel(source, element.getAttribute("data-model-label"), translationFor) : null;
      const displayedMessages = attribute === "aria-label" && element.matches(historyButton) && typeof source === "string"
        ? /^(.*), showing ([0-9]+) of ([0-9]+)$/.exec(source) : null;
      const historyLabel = displayedMessages && translationFor(displayedMessages[1]);
      const translated = planLabel || modelLabel ||
        (historyLabel && historyLabel.replace(/[.…]$/, "") + ". Показано " + displayedMessages[2] + " из " + displayedMessages[3]) ||
        (activityUi && (translateActivityStatus(source) || translateActivityTitle(source))) || translationFor(source, false, false, true);
      if (translated && translated !== source) element.setAttribute(attribute, translated);
    }
  };
  // Never walk the queue as general UI. Its rows contain unsent user input.
  const translatePrefixedLabel = (value, exactSource, exactRu, prefixSource, prefixRu) => {
    if (typeof value !== "string") return null;
    if (value === exactSource) return exactRu;
    if (prefixSource && value.startsWith(prefixSource)) return prefixRu + value.slice(prefixSource.length);
    return null;
  };
  const translateQueueCancelButton = (button) => {
    if (!button || button.tagName !== "BUTTON" || button.hasAttribute("data-queued-action")) return;
    if (!button.closest(queueDecorators)) return;
    if (button.closest("[translate='no'], [data-ag-localization-skip], [contenteditable='true'], " + markdownRoot + ", [data-message-id], [data-turn-id], .assistant-message, .markdown, .prose, .terminal, .editor-container, pre, code, article")) return;
    const label = button.getAttribute("aria-label");
    const translated = translatePrefixedLabel(
      label, "Cancel Sending Message", "Отменить отправку сообщения",
      "Cancel sending message: ", "Отменить отправку сообщения: "
    );
    if (translated && translated !== label) button.setAttribute("aria-label", translated);
  };
  const translateQueueControl = (element) => {
    if (element.matches(queueDecorators)) {
      for (const button of element.querySelectorAll("button")) translateQueueCancelButton(button);
    } else if (element.tagName === "BUTTON" && !element.hasAttribute("data-queued-action") && element.closest(queueDecorators)) {
      translateQueueCancelButton(element);
      return;
    }
    const card = element.closest(queueCard);
    const overlay = !card ? element.closest(queueDragOverlay) : null;
    const queueContainer = card || overlay;
    if (!queueContainer) return;
    if (card && card.getAttribute("role") !== "region") return;
    if (element.closest("[data-queued-text-clip]") || isBlocked(element, false, false, queueContainer)) return;
    if (element.tagName === "SPAN" && element.matches(queuePlaceholder)) {
      if (card && !element.closest(queueRow)) return;
      const node = element.firstChild;
      if (node?.nodeType === Node.TEXT_NODE && !node.nextSibling) {
        const value = node.nodeValue;
        const translated = value === "Empty message" ? exact.get("Empty message") :
          /^[1-9][0-9]* (?:comments?|attachment\(s\))$/.test(value) ? translationFor(value, false, false, true) : null;
        if (translated && translated !== value) node.nodeValue = translated;
      }
      return;
    }
    if (!card) return;
    if (element.tagName === "DIV" && element.matches(queueRow) && element.closest(queueList)) {
      const label = element.getAttribute("aria-label");
      const translated = translatePrefixedLabel(label, "Reorder", "Изменить порядок", "Reorder: ", "Изменить порядок: ");
      if (translated && translated !== label) element.setAttribute("aria-label", translated);
      return;
    }
    if (element.tagName === "BUTTON" && element.matches(queueAction) && element.closest(queueDecorators) && element.closest(queueRow)) {
      const action = element.getAttribute("data-queued-action");
      const label = element.getAttribute("aria-label");
      const translated = action === "send-now"
        ? translatePrefixedLabel(label, "Send Now", "Отправить сейчас", "Send now: ", "Отправить сейчас: ")
        : action === "edit"
          ? translatePrefixedLabel(label, "Edit", "Изменить", "Edit: ", "Изменить: ")
          : action === "delete"
            ? translatePrefixedLabel(label, "Delete", "Удалить", "Delete: ", "Удалить: ")
            : null;
      if (translated && translated !== label) element.setAttribute("aria-label", translated);
      return;
    }
    if (element.closest("[data-queued-msg-id]")) return;
    if (element === card || (element.tagName === "BUTTON" && element.matches(queueToggle))) {
      const label = element.getAttribute("aria-label");
      const expected = element === card ? label === "Queued messages" :
        label === "Collapse queued messages" || label === "Expand queued messages";
      const translated = expected && translationFor(label);
      if (translated) element.setAttribute("aria-label", translated);
      return;
    }
    if (element.tagName !== "SPAN") return;
    const title = element.matches(queueTitle);
    const status = element.matches(queueStatus);
    const compact = element.matches(queueHidden) && !element.getAttribute("data-testid") &&
      element.parentElement.querySelector(queueTitle) && element.parentElement.querySelector("[data-testid='queued-messages-count']");
    if (!title && !status && !compact) return;
    const translate = value => {
      if (title) return value === "Queued Messages" && exact.get(value);
      if (value === "Sends after agent finishes working") return exact.get(value);
      if (status && value?.startsWith("Waiting on ")) return translationFor(value, false, false, true);
    };
    const node = element.firstChild;
    if (node?.nodeType === Node.TEXT_NODE && !node.nextSibling) {
      const translated = translate(node.nodeValue);
      if (translated && translated !== node.nodeValue) node.nodeValue = translated;
    }
    const tooltip = status && element.getAttribute("title");
    const translated = tooltip && translate(tooltip);
    if (translated && translated !== tooltip) element.setAttribute("title", translated);
  };
  const translateMessageToolbarItem = (element, toolbar) => {
    if (!element || isBlocked(element, false, false, toolbar)) return;
    if (element.tagName === "SPAN" && element.matches(messageToolbarTime)) {
      const node = element.firstChild;
      if (node?.nodeType === Node.TEXT_NODE && !node.nextSibling) {
        const source = node.nodeValue;
        const translated = translateRelativeTimestamp(source.trim(), true);
        if (translated && translated !== source) {
          node.nodeValue = (source.match(/^\\s*/) || [""])[0] + translated + (source.match(/\\s*$/) || [""])[0];
        }
      }
      return;
    }
    if (element.tagName === "BUTTON") {
      const label = element.getAttribute("aria-label");
      const translated = messageToolbarLabels.get(label);
      if (translated && translated !== label) element.setAttribute("aria-label", translated);
    }
  };
  const translateMessageToolbar = (element) => {
    const toolbar = element.closest(messageToolbar);
    if (!toolbar) return;
    if (element === toolbar) {
      for (const item of toolbar.querySelectorAll("button, " + messageToolbarTime)) {
        translateMessageToolbarItem(item, toolbar);
      }
      return;
    }
    translateMessageToolbarItem(element, toolbar);
  };
  // Translate only known controls embedded in protected content.
  const scanProtectedLabels = (root) => {
    if (root?.nodeType === Node.TEXT_NODE && root.parentElement?.matches(queueTextControls + ", " + messageToolbarTime)) root = root.parentElement;
    if (!root || root.nodeType !== Node.ELEMENT_NODE || typeof root.querySelectorAll !== "function") return;
    const candidates = [root, ...root.querySelectorAll(
      "[data-testid='user-message-document-chip'], img[alt], " + markdownTableMenu + ", " + markdownScrollLabel + ", " + sessionControls + ", " + queueControls + ", " + messageToolbar + ", " + messageToolbarTime
    )];
    for (const element of candidates) {
      if (!element || element.nodeType !== Node.ELEMENT_NODE) continue;
      if (element.matches(queueControls) || (element.tagName === "BUTTON" && element.closest(queueDecorators))) {
        translateQueueControl(element);
        continue;
      }
      if (element.matches(messageToolbar) || element.matches(messageToolbarTime) ||
          (element.tagName === "BUTTON" && element.closest(messageToolbar))) {
        translateMessageToolbar(element);
        continue;
      }
      if (element.matches(sessionControls)) {
        if (element.closest(markdownRoot + ", [contenteditable='true'], [data-ag-localization-skip], [translate='no']")) continue;
        const id = element.getAttribute("data-testid");
        if (id === "session-copy-thread-link") {
          const label = element.getAttribute("aria-label");
          if (label === "Copy thread link" || label === "Thread link copied") {
            element.setAttribute("aria-label", reviewedUiLiterals.get(label));
          }
        } else {
          const container = id === "session-message-quote-block" ? element.firstElementChild : element;
          const node = container?.firstChild;
          if (node?.nodeType !== Node.TEXT_NODE || node.nextSibling) continue;
          const source = node.nodeValue;
          const translated = id === "session-message-quote-block"
            ? source === "Quoted message" && reviewedUiLiterals.get(source)
            : translationFor(source, true);
          if (translated && translated !== source) node.nodeValue = translated;
        }
        continue;
      }
      if (element.matches(markdownTableMenu) || element.matches(markdownScrollLabel)) {
        const source = element.getAttribute("aria-label");
        const isTableMenu = element.tagName === "BUTTON" && element.matches(markdownTableMenu) &&
          (source === "Table options" || source === "Copied to clipboard");
        const isTableRegion = source === "Scrollable table" && element.getAttribute("role") === "region" &&
          typeof element.className === "string" && element.className.split(/\\s+/).includes("md-table-scroll");
        if ((isTableMenu || isTableRegion) && element.closest(markdownRoot) && !isBlocked(element, false, true)) {
          const translated = exact.get(source);
          if (translated && translated !== source) element.setAttribute("aria-label", translated);
        }
        continue;
      }
      if (element.tagName !== "IMG" && !element.matches("[data-testid='user-message-document-chip']")) continue;
      let parent = element, inUserMessage = false, forbidden = false;
      while (parent) {
        const classes = typeof parent.className === "string" ? parent.className : "";
        if (classes.includes("user-message") || parent.matches("[data-testid='user-message']")) inUserMessage = true;
        if (blockedTags.has(parent.tagName) || parent.getAttribute("translate") === "no" || parent.matches(markdownRoot) || parent.matches("[contenteditable='true']") || parent.matches("[data-ag-localization-skip]") || parent.matches("[data-testid*='assistant-message']") || ["assistant-message", "markdown", "prose", "terminal", "editor-container"].some(name => classes.includes(name))) forbidden = true;
        parent = parent.parentElement;
      }
      if (!inUserMessage || forbidden) continue;
      if (element.tagName === "BUTTON" && element.getAttribute("data-testid") === "user-message-document-chip") {
        const source = element.getAttribute("aria-label");
        if (source && /^Open [^\\r\\n]{1,200}$/.test(source)) element.setAttribute("aria-label", "Открыть " + source.slice(5));
      } else if (element.tagName === "IMG" && element.parentElement?.tagName === "BUTTON") {
        const source = element.getAttribute("alt"), tooltip = element.parentElement.getAttribute("data-tooltip-id") || "";
        const media = /^User uploaded media ([0-9]+)$/.exec(source || ""), index = /-img-([0-9]+)$/.exec(tooltip);
        if (media && index && Number(media[1]) === Number(index[1]) + 1) element.setAttribute("alt", "Медиафайл пользователя " + media[1]);
      }
    }
  };
  const scan = (root) => {
    if (!root || !document.documentElement) return;
    scanProtectedLabels(root);
    const owner = root.ownerDocument || document;
    const walker = owner.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (node.nodeType === Node.ELEMENT_NODE && isBlocked(node)) {
          const isFormField = /^(INPUT|TEXTAREA)$/.test(node.tagName);
          if (!isFormField || isBlocked(node, true)) return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let node = walker.currentNode;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) translateText(node);
      else if (node.nodeType === Node.ELEMENT_NODE) {
        translateAttributes(node);
        if (node.shadowRoot) scan(node.shadowRoot);
      }
      node = walker.nextNode();
    }
  };
  let scheduled = false;
  const pendingRoots = new Set();
  const schedule = (root) => {
    if (!root || root.isConnected === false) return;
    scanProtectedLabels(root);
    const isFormField = root.nodeType === Node.ELEMENT_NODE && /^(INPUT|TEXTAREA)$/.test(root.tagName);
    if (isBlocked(root, isFormField)) return;
    pendingRoots.add(root);
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      const roots = Array.from(pendingRoots);
      pendingRoots.clear();
      for (const changedRoot of roots) {
        if (changedRoot.isConnected !== false) scan(changedRoot);
      }
    }, 16);
  };
  const handleMutations = (mutations) => {
    for (const mutation of mutations) {
      if (refreshCommandMenu && mutation.type === "characterData") refreshCommandMenu(mutation.target);
      if (refreshCommandMenu && mutation.attributeName === "aria-label" &&
          mutation.target.matches('[role="option"]')) refreshCommandMenu(mutation.target);
      if (mutation.type === "childList") {
        if (refreshCommandMenu) {
          if (mutation.target.closest?.('[data-mention-menu][role="listbox"]')) refreshCommandMenu(mutation.target);
          else for (const added of mutation.addedNodes) refreshCommandMenu(added);
        }
        for (const added of mutation.addedNodes) schedule(added);
      } else if (mutation.type === "characterData" && mutation.target.parentElement?.matches(sessionControls)) {
        schedule(mutation.target.parentElement);
      } else schedule(mutation.target);
    }
  };
  const observe = () => {
    if (refreshCommandMenu) refreshCommandMenu(document.documentElement);
    new MutationObserver(handleMutations).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["title", "aria-label", "aria-description", "alt", "placeholder", "aria-placeholder", "data-placeholder", "data-tooltip", "data-slot-in", "data-slot-out"] });
    schedule(document.documentElement);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", observe, { once: true });
  else observe();
})();

${END}`;
}

function patchProjectContextMenu(content, dictionary) {
  const start = content.indexOf(PROJECT_MENU_START);
  const end = content.indexOf(PROJECT_MENU_END);
  let clean = content;
  if (start !== -1 || end !== -1) {
    if (start < 0 || end < start || start !== content.lastIndexOf(PROJECT_MENU_START) ||
        end !== content.lastIndexOf(PROJECT_MENU_END)) {
      fail("The project context-menu localization markers are inconsistent.");
    }
    clean = content.slice(0, start) + CONTEXT_MENU_BRIDGE + content.slice(end + PROJECT_MENU_END.length);
  }
  const bridge = clean.indexOf(CONTEXT_MENU_BRIDGE);
  if (bridge < 0 || bridge !== clean.lastIndexOf(CONTEXT_MENU_BRIDGE)) {
    fail(`Antigravity ${SUPPORTED_APP_VERSION} native context-menu bridge was not found uniquely.`);
  }
  const entries = [
    ["copy", "Copy Project Name"],
    ["settings", "Project Settings"],
    ["reveal", "Show in File Explorer"],
    ["reveal", "Reveal in Finder"],
    ["reveal", "Show in File Manager"],
    ["delete", "Delete Project"],
  ];
  const translations = Object.fromEntries(entries.map(([id, source]) => {
    if (!dictionary[source]) fail(`Missing project context-menu translation: ${source}`);
    return [`${id}:${source}`, dictionary[source]];
  }));
  const sharedMenuTranslations = {
    "copy-link:Copy Link": "Копировать ссылку",
    "copy-selection:Copy": "Копировать",
    "copy-selection:Copy Selection": "Копировать выделенное",
    "open-in-preview:Open in Side Panel": "Открыть на боковой панели",
    "open-in-builtin-browser:Open in Built-in Browser": "Открыть во встроенном браузере",
    "open-in-external-browser:Open in External Browser": "Открыть во внешнем браузере",
    "link-context-menu-open-in:Open In": "Открыть в",
    "link-context-menu-open-settings:Link Settings": "Настройки ссылок",
    "link-context-menu-open-settings:Settings": "Настройки",
    "open-image-in-new-tab:Open Image in New Tab": "Открыть изображение в новой вкладке",
    "save-image:Save Image": "Сохранить изображение",
    "copy-image-address:Copy Image Address": "Копировать адрес изображения",
    "cut:Cut": "Вырезать",
    "copy:Copy": "Копировать",
    "paste:Paste": "Вставить",
    "select-all:Select All": "Выделить все",
    "comment:Comment": "Комментировать",
    "quote:Quote": "Цитировать",
    "back:Back": "Назад",
    "forward:Forward": "Вперед",
    "reload:Reload": "Обновить",
  };
  const injection = `${PROJECT_MENU_START}
    showContextMenu: (items) => {
      // The native menu is rendered by Electron and is outside the DOM localizer.
      if (Array.isArray(items)) {
        const isProjectMenu = items.some((item) => item?.id === "copy" && item.label === "Copy Project Name");
        const projectMap = ${JSON.stringify(translations)};
        const sharedMap = ${JSON.stringify(sharedMenuTranslations)};
        const mapList = (list) => {
          let changed = false;
          const mapped = list.map((item) => {
            if (!item || typeof item !== "object") return item;
            let next = item;
            if ((item.type === "normal" || item.type === "submenu" || !item.type) && typeof item.label === "string" && typeof item.id === "string") {
              const key = item.id + ":" + item.label;
              const translated = (isProjectMenu && Object.hasOwn(projectMap, key))
                ? projectMap[key]
                : (Object.hasOwn(sharedMap, key) ? sharedMap[key] : null);
              if (translated && translated !== item.label) {
                next = { ...next, label: translated };
                changed = true;
              }
            }
            if (Array.isArray(next.items)) {
              const sub = mapList(next.items);
              if (sub !== next.items) {
                next = { ...next, items: sub };
                changed = true;
              }
            }
            if (Array.isArray(next.submenu)) {
              const sub = mapList(next.submenu);
              if (sub !== next.submenu) {
                next = { ...next, submenu: sub };
                changed = true;
              }
            }
            return next;
          });
          return changed ? mapped : list;
        };
        items = mapList(items);
      }
      return electron_1.ipcRenderer.invoke('window:show-context-menu', items);
    },
${PROJECT_MENU_END}`;
  return clean.slice(0, bridge) + injection + clean.slice(bridge + CONTEXT_MENU_BRIDGE.length);
}

function patchMenu(content) {
  const cleaned = removeMarkedBlock(content, MENU_START, MENU_END);
  const target = "electron_1.Menu.setApplicationMenu(menu);";
  if (!cleaned.includes(target)) fail(`Antigravity ${SUPPORTED_APP_VERSION} menu insertion point was not found.`);
  const translations = {
    File: "Файл", Edit: "Правка", View: "Вид", Window: "Окно", Help: "Справка",
    "New Window": "Новое окно", "Create Project": "Создать проект", "Command Palette": "Палитра команд",
    Docs: "Документация", "Check for Updates": "Проверить обновления", "Toggle Developer Tools": "Инструменты разработчика",
    Undo: "Отменить", Redo: "Повторить", Cut: "Вырезать", Copy: "Копировать", Paste: "Вставить", "Select All": "Выделить все",
    Minimize: "Свернуть", Maximize: "Развернуть", Close: "Закрыть", Zoom: "Масштаб", "Reset Zoom": "Сбросить масштаб", "Actual Size": "Фактический размер",
    "Zoom In": "Увеличить", "Zoom Out": "Уменьшить", "Toggle Full Screen": "Полный экран", Version: "Версия",
    "About Antigravity": "О программе Antigravity", Services: "Службы", "Hide Antigravity": "Скрыть Antigravity",
    "Hide Others": "Скрыть остальные", "Show All": "Показать все", "Quit Antigravity": "Выйти из Antigravity", Quit: "Выйти",
    "Connect to WSL": "Подключиться к WSL", "Reopen Locally": "Открыть локально",
  };
  const injection = `${MENU_START}
const antigravityRuMenu = ${JSON.stringify(translations)};
function localizeAntigravityMenu(items) {
  for (const item of items || []) {
    const source = item.label || "";
    const mnemonic = source.match(/&([a-zA-Z])/);
    const clean = source.replace("&", "");
    const versionMatch = /^Version ([0-9]+(?:\\.[0-9]+){1,3}(?:[-+][A-Za-z0-9.-]+)?)$/.exec(clean);
    const translated = antigravityRuMenu[clean] || antigravityRuMenu[source] || (versionMatch && "Версия " + versionMatch[1]);
    if (translated) item.label = translated + (mnemonic ? " (&" + mnemonic[1] + ")" : "");
    if (item.submenu && item.submenu.items) localizeAntigravityMenu(item.submenu.items);
  }
}
localizeAntigravityMenu(menu.items);
${MENU_END}`;
  return cleaned.replace(target, `${injection}\n${target}`)
    .replace("return { label: 'Connect to WSL', submenu };", "return { label: 'Подключиться к WSL', submenu };")
    .replace("return { label: 'Reopen Locally', click: () => relaunchWithWslDistro('') };", "return { label: 'Открыть локально', click: () => relaunchWithWslDistro('') };");
}

function patchTray(content) {
  let patched = removeMarkedBlock(content, TRAY_START, TRAY_END);
  const translations = {
    "No agents running": "Нет запущенных агентов",
    "Open Antigravity": "Открыть Antigravity",
    Quit: "Выйти",
    "Connect to WSL": "Подключиться к WSL",
    "Reopen Locally": "Открыть локально",
    "Review in Hub": "Открыть в Hub",
    "Stop all desktop agents": "Остановить всех агентов на рабочем столе",
  };
  const createTarget = /function createTray\(actions(?:,\s*onClick)?\) \{/;
  if (createTarget.test(patched)) {
    patched = patched.replace(createTarget, (target) => `${target}\n${TRAY_START}\nconst antigravityRuTray = ${JSON.stringify(translations)};\nfor (const item of actions || []) if (antigravityRuTray[item.label]) item.label = antigravityRuTray[item.label];\n${TRAY_END}`);
  }
  const insertTarget = "function insertTrayMenuItem(position, options) {";
  if (patched.includes(insertTarget)) {
    patched = patched.replace(insertTarget, `${insertTarget}\n${TRAY_START}\nconst antigravityRuTrayDynamic = ${JSON.stringify(translations)};\nif (options && antigravityRuTrayDynamic[options.label]) options.label = antigravityRuTrayDynamic[options.label];\n${TRAY_END}`);
  }
  return patched.replace(/countItem\.label\s*=\s*\([\s\S]*?' running';/g, "countItem.label = count > 0 ? `${count} агентов запущено` : 'Нет запущенных агентов';");
}

function replaceOptionalFiles(unpacked) {
  const staticReplacements = [
    ["dist/loadingOverlay.js", "<div class=\"text\">Loading Antigravity</div>", "<div class=\"text\">Загрузка Antigravity</div>"],
    // These strings are also the updater's action keys. Localize the enum so
    // the displayed label and its action still refer to the same key.
    ["dist/updater.js", 'MenuUpdateStep["CheckForUpdates"] = "Check for Updates";', 'MenuUpdateStep["CheckForUpdates"] = "Проверить обновления";'],
    ["dist/updater.js", 'MenuUpdateStep["CheckingForUpdates"] = "Checking for Updates...";', 'MenuUpdateStep["CheckingForUpdates"] = "Проверка обновлений…";'],
    ["dist/updater.js", 'MenuUpdateStep["DownloadingUpdate"] = "Downloading Update...";', 'MenuUpdateStep["DownloadingUpdate"] = "Скачивание обновления…";'],
    ["dist/updater.js", 'MenuUpdateStep["RestartToUpdate"] = "Restart to Update";', 'MenuUpdateStep["RestartToUpdate"] = "Перезапуск для обновления";'],
    ["dist/updater.js", "title: 'Check for Updates',", "title: 'Проверить обновления',"],
    ["dist/updater.js", "message: 'No updates available',", "message: 'Нет доступных обновлений',"],
    ["dist/provisionSplash.js", "<div>Setting up WSL: ${escapeHtml(distro)}</div>", "<div>Настройка WSL: ${escapeHtml(distro)}</div>"],
    ["dist/wsl.js", "onStatus?.('Downloading the Antigravity binary\\u2026');", "onStatus?.('Скачивание Antigravity\\u2026');"],
    ["dist/wsl.js", "onStatus?.(`Installing into ${distro}\\u2026`);", "onStatus?.(`Установка в ${distro}\\u2026`);"],
    ["dist/main.js", "await electron_1.dialog.showErrorBox('WSL setup failed', msg);", "await electron_1.dialog.showErrorBox('Ошибка настройки WSL', msg);"],
    ["dist/main.js", "await electron_1.dialog.showErrorBox('Binary not found', msg);", "await electron_1.dialog.showErrorBox('Исполняемый файл не найден', msg);"],
    ["dist/main.js", "await electron_1.dialog.showErrorBox('Startup failed', msg);", "await electron_1.dialog.showErrorBox('Ошибка запуска', msg);"],
    ["dist/main.js", "title: 'WSL distro not found',", "title: 'Дистрибутив WSL не найден',"],
    ["dist/main.js", 'message: `The WSL distro "${WSL_DISTRO}" is no longer installed.`,', 'message: `Дистрибутив WSL «${WSL_DISTRO}» больше не установлен.`,'],
    ["dist/main.js", "detail: 'Antigravity opened on Windows instead.',", "detail: 'Antigravity запущен локально в Windows.',"],
    ["dist/main.js", "label: 'New Window',", "label: 'Новое окно',"],
    ["dist/main.js", "buttons: ['Cancel', 'Quit'],", "buttons: ['Отмена', 'Выйти'],"],
    ["dist/main.js", "title: 'Confirm Quit',", "title: 'Выход из Antigravity',"],
    ["dist/main.js", "message: 'Are you sure you want to quit?',", "message: 'Выйти из Antigravity?',"],
    ["dist/main.js", "detail: 'There may be agents or background tasks running.',", "detail: 'Агенты и фоновые задачи могут еще выполняться.',"],
    ["dist/computer/computerTray.js", "'An agent needs your confirmation'", "'Агенту нужно ваше подтверждение'"],
    ["dist/computer/computerTray.js", "'An agent needs your permission'", "'Агенту нужно ваше разрешение'"],
    ["dist/computer/desktopTrayController.js", "label: 'Review in Hub'", "label: 'Открыть в Hub'"],
    ["dist/computer/desktopTrayController.js", "label: 'Stop all desktop agents'", "label: 'Остановить всех агентов на рабочем столе'"],
    ["dist/webviewBrowser.js", "title: 'Clipboard access',", "title: 'Доступ к буферу обмена',"],
    ["dist/webviewBrowser.js", "detail: 'Only allow clipboard access if you expect this site to paste text or data.',", "detail: 'Разрешайте доступ к буферу обмена, только если ожидаете вставку текста или данных на этом сайте.',"],
    ["dist/webviewPopupSecurity.js", "label: 'Connection info…',", "label: 'Сведения о подключении…',"],
    ["dist/webviewPopupSecurity.js", "title: 'Connection info',", "title: 'Сведения о подключении',"],
    ["dist/ipcHandlers.js", "message: 'Folder is on the Windows filesystem',", "message: 'Папка находится в файловой системе Windows',"],
    ["dist/ipcHandlers.js", "title: 'Open workspace',", "title: 'Открыть рабочую область',"],
    ["dist/ipcHandlers.js", "title: 'Open workspaces',", "title: 'Открыть рабочие области',"],
    ["dist/ipcHandlers.js", "title: 'Select Download Folder',", "title: 'Выберите папку для загрузок',"],
  ];
  for (const [relativePath, source, replacement] of staticReplacements) {
    const filePath = path.join(unpacked, relativePath);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(filePath, content.replace(source, replacement), "utf8");
  }
}

function install() {
  const resources = resolveResources();
  const asarPath = path.join(resources, "app.asar");
  const backupPath = path.join(resources, ORIGINAL_BACKUP_NAME);
  const appBundle = process.platform === "darwin" ? macAppBundle(resources) : null;
  const dictionary = loadDictionary();
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "antigravity-ru-"));
  const unpacked = path.join(work, "unpacked");
  const packed = path.join(work, "app.asar");
  try {
    const packing = buildPackingArguments(asarPath);
    asar(["extract", asarPath, unpacked]);
    const preloadPath = path.join(unpacked, "dist", "preload.js");
    const appVersion = assertSupportedAppVersion(unpacked);
    if (!fs.existsSync(preloadPath)) fail(`Antigravity ${SUPPORTED_APP_VERSION} preload.js was not found after extraction.`);
    const installedPreload = fs.readFileSync(preloadPath, "utf8");
    const preload = patchProjectContextMenu(removeMarkedBlock(installedPreload, START, END), dictionary);
    const alreadyLocalized = installedPreload.includes(START);
    if (!alreadyLocalized) {
      // An Antigravity update replaces app.asar. Refresh the rollback copy from
      // that new pristine archive instead of restoring a stale previous-version backup.
      fs.copyFileSync(asarPath, backupPath);
    } else if (!fs.existsSync(backupPath)) {
      fail("The installed archive is already localized, but its original backup is missing. Reinstall Antigravity before patching it again.");
    }
    const originalHash = sha256(backupPath);
    fs.writeFileSync(preloadPath, `${preload}\n${makePreloadScript(dictionary)}\n`, "utf8");
    const menuPath = path.join(unpacked, "dist", "menu.js");
    if (!fs.existsSync(menuPath)) fail(`Antigravity ${SUPPORTED_APP_VERSION} menu.js was not found after extraction.`);
    fs.writeFileSync(menuPath, patchMenu(fs.readFileSync(menuPath, "utf8")), "utf8");
    const trayPath = path.join(unpacked, "dist", "tray.js");
    if (fs.existsSync(trayPath)) fs.writeFileSync(trayPath, patchTray(fs.readFileSync(trayPath, "utf8")), "utf8");
    replaceOptionalFiles(unpacked);
    asar(["pack", unpacked, packed, ...packing.args]);
    assertSamePackingLayout(asarPath, packing.layout, packed, getAsarPackingEntries(packed));
    if (fs.statSync(packed).size < 1000000) fail("Repacked app.asar is unexpectedly small.");
    fs.copyFileSync(packed, asarPath);
    if (appBundle) {
      try {
        signMacApp(appBundle);
      } catch (error) {
        fs.copyFileSync(backupPath, asarPath);
        try {
          signMacApp(appBundle);
        } catch (rollbackError) {
          fail(`macOS signing failed and the original app.asar was restored, but its signature could not be restored automatically: ${rollbackError.message}`);
        }
        throw error;
      }
    }
    const manifest = {
      product: "Google Antigravity",
      expectedVersion: SUPPORTED_APP_VERSION,
      actualVersion: appVersion,
      alreadyLocalized,
      localizedAt: new Date().toISOString(),
      resources,
      originalSha256: originalHash,
      localizedSha256: sha256(asarPath),
      staticDictionaryEntries: Object.keys(dictionary).length,
      dataHandling: "Local static UI mapping only; no application data sent to a translation service.",
      externalResourceLayout: "Preserved and verified against the original app.asar before replacement.",
      rollback: path.join(resources, ORIGINAL_BACKUP_NAME),
      macAppBundle: appBundle,
    };
    fs.writeFileSync(resolveManifestPath(), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    console.log(`Russian UI localization installed. Backup: ${backupPath}`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

function restore() {
  const resources = resolveResources();
  const asarPath = path.join(resources, "app.asar");
  const backupPath = path.join(resources, ORIGINAL_BACKUP_NAME);
  const appBundle = process.platform === "darwin" ? macAppBundle(resources) : null;
  if (!fs.existsSync(backupPath)) fail(`Original backup was not found: ${backupPath}`);
  const backupHash = sha256(backupPath);
  fs.copyFileSync(backupPath, asarPath);
  if (appBundle) signMacApp(appBundle);
  if (sha256(asarPath) !== backupHash) fail("The restored app.asar does not match the original backup.");
  console.log(`Restored the original Antigravity app.asar from ${backupPath}`);
}

function selfTestPreloadDom(injected) {
  const activityCopy = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "dicts", "ui-activity-fixtures.json"), "utf8"));
  const reviewedCopy = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "dicts", "ui-copy-fixtures.json"), "utf8"));
  const dynamicCopy = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "dicts", "ui-dynamic-fixtures.json"), "utf8"));
  const toolGroupCopy = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "dicts", "tool-group-summaries-2.32.1.json"), "utf8"));
  if (toolGroupCopy.appVersion !== "2.32.1" || toolGroupCopy.cases.length !== 107) fail("Tool-group summary fixtures are missing or incomplete.");
  for (const item of toolGroupCopy.cases) {
    if (translateActivityStatus(item.source) !== item.expected) fail("Tool-group summary mismatch: " + item.source);
    // MCc leaves a final space when the edited resource kind is empty.
    if (/^(?:Edited)$|, edited$/.test(item.source) && translateActivityStatus(item.source + " ") !== item.expected) fail("Raw tool-group summary mismatch: " + item.source);
  }
  for (const source of toolGroupCopy.unchanged) if (translateActivityStatus(source) !== null) fail("Unknown tool-group summary was changed: " + source);
  if (dynamicCopy.some(row => row.length !== 2 && !(row.length === 3 && row[2] === "activity-status"))) fail("Unknown dynamic fixture scope; review it instead of skipping it.");
  if (reviewedCopy.appVersion !== "2.32.1" || reviewedCopy.cases.length < 400) fail("Reviewed UI copy inventory is missing or incomplete.");
  // Execute the actual generated preload against a minimal DOM fixture.
  // The fixture contains no application data and requires no browser process.
  const Node = { ELEMENT_NODE: 1, TEXT_NODE: 3 };
  const NodeFilter = { SHOW_ELEMENT: 1, SHOW_TEXT: 4, FILTER_ACCEPT: 1, FILTER_REJECT: 2 };
  let document;
  const jobs = [];
  const scannedRoots = [];
  let mutationCallback;
  let observing = false;
  let observedAttributes = [];
  let pendingMutations = [];
  const emitMutation = (record) => {
    if (!observing) return;
    if (record.type === "attributes" && !observedAttributes.includes(record.attributeName)) return;
    pendingMutations.push(record);
    if (pendingMutations.length === 1) jobs.push(() => {
      const records = pendingMutations;
      pendingMutations = [];
      mutationCallback(records);
    });
  };
  const element = (tag, attributes = {}, children = []) => {
    const node = {
      nodeType: Node.ELEMENT_NODE, tagName: tag.toUpperCase(),
      className: attributes.class || "", children, attributes: { ...attributes },
      parentElement: null, ownerDocument: document,
      get firstChild() { return this.children[0] || null; },
      querySelector(selector) { return this.querySelectorAll(selector)[0] || null; },
      hasAttribute(name) { return Object.prototype.hasOwnProperty.call(this.attributes, name); },
      getAttribute(name) { return this.attributes[name] ?? null; },
      get textContent() { return this.children.map(child => child.nodeType === Node.TEXT_NODE ? child.nodeValue : child.textContent).join(""); },
      setAttribute(name, value) {
        this.attributes[name] = value;
        emitMutation({ type: "attributes", target: this, attributeName: name });
      },
      querySelectorAll(selector) {
        const alternatives = selector.split(",").map(item => item.trim());
        const result = [];
        const visit = child => {
          if (child.nodeType !== Node.ELEMENT_NODE) return;
          if (alternatives.some(item => item === "img[alt]" ? child.tagName === "IMG" && child.getAttribute("alt") !== null : child.matches(item))) result.push(child);
          for (const nested of child.children || []) visit(nested);
        };
        for (const child of this.children || []) visit(child);
        return result;
      },
      closest(selectors) {
        const alternatives = selectors.split(",").map(item => item.trim());
        for (let node = this; node; node = node.parentElement) {
          if (alternatives.some(selector => node.matches(selector))) return node;
        }
        return null;
      },
      matches(selector) {
        if (selector.includes(",")) return selector.split(",").some(item => this.matches(item.trim()));
        const compound = /^([a-z0-9-]*)((?:\.[a-z0-9_-]+)*)((?:\[[\w-]+(?:(?:\*?=)'[^']*')?\])*)$/i.exec(selector);
        if (!compound || !selector) throw new Error("Unsupported DOM fixture selector: " + selector);
        const [, tag, classes, attrs] = compound;
        if (tag && tag.toLowerCase() !== this.tagName.toLowerCase()) return false;
        if (classes) {
          const present = this.className.split(/\s+/);
          for (const cls of classes.slice(1).split(".")) if (!present.includes(cls)) return false;
        }
        if (attrs) {
          for (const [, name, op, expected] of attrs.matchAll(/\[([\w-]+)(?:(\*?=)'([^']*)')?\]/g)) {
            const actual = this.getAttribute(name);
            if (!op) { if (actual === null) return false; }
            else if (actual === null || (op === "*=" ? !actual.includes(expected) : actual !== expected)) return false;
          }
        }
        return true;
      },
    };
    for (const child of children) child.parentElement = node;
    return node;
  };
  const text = (value) => ({ nodeType: Node.TEXT_NODE, parentElement: null, ownerDocument: document, writes: 0,
    get nodeValue() { return value; },
    set nodeValue(next) {
      value = next;
      this.writes++;
      emitMutation({ type: "characterData", target: this });
    },
  });
  document = {
    readyState: "complete",
    createTreeWalker(root, _whatToShow, filter) {
      scannedRoots.push(root);
      const nodes = [root];
      const visit = (node) => {
        if (filter.acceptNode(node) === NodeFilter.FILTER_REJECT) return;
        nodes.push(node);
        for (const child of node.children || []) visit(child);
      };
      for (const child of root.children || []) visit(child);
      let index = 0;
      return { currentNode: root, nextNode() { return nodes[++index] || null; } };
    },
  };
  const uiLabel = text("Changes to third-party model access");
  const uiCount = text("24 tools enabled");
  const quotaRefresh = text("You have used some of your weekly limit, it will fully refresh in 4 days, 19 hours.");
  const spacedBrandLabels = [" Firebase ", "\nChrome DevTools\t"].map(text);
  const spacedUiLabel = text("  Model \n");
  const activityLabels = [
    ["Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Opus 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Opus 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Sonnet 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["GPT-OSS 120B is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "GPT-OSS 120B теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Opus 5.5 and Sonnet 5.5 are available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Opus 5.5 и Sonnet 5.5 теперь доступны на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Running commands", "Выполняются команды"],
    ["Use Global Settings", "Использовать глобальные настройки"],
    ["Fix with Agent", "Исправить с помощью агента"],
    ["Notice", "Уведомление"],
    ["Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Sonnet 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Running python -c \"print('fixture')\"", "Запуск python -c \"print('fixture')\""],
    ["Running python -c \"print('two  spaces')\"", "Запуск python -c \"print('two  spaces')\""],
    ["Exploring 2 tasks, running 5 commands", "Выполняется: задач — 2; команд — 5"],
    ["Thought for 16s", "Думал: 16 с."],
    ["Thinking for 13s", "Думает: 13 с."],
    ["Thinking for 1m 2s", "Думает: 1 мин. 2 с."],
    ["Thought for 1m 2s", "Думал: 1 мин. 2 с."],
    ["Checked task Find Yandex Browser executable", "Проверена задача «Поиск исполняемого файла Яндекс Браузера»"],
    ["Find Yandex Browser executable finished", "Поиск исполняемого файла Яндекс Браузера завершен"],
    ["Checked task Check npm global packages", "Проверена задача «Проверка глобальных пакетов npm»"],
    ["Check npm global packages finished", "Проверка глобальных пакетов npm завершена"],
    ["Thinking...", "Думает…"],
    ["Thinking…", "Думает…"],
  ].map(([source, expected]) => ({ node: text(source), expected }));
  const splitPlan = [text("and select"), text("plan"), text("to have the agent generate a plan.")];
  const searchNotificationTitle = text("Search Across Conversations");
  const splitSearchNotification = [text("Search conversations with "), text(" in the top left."), text("View archived in the sidebar ("), text(" menu).")];
  const searchIcons = [element("svg", {}, [element("path", { d: "search-icon" })]), element("svg", {}, [element("path", { d: "filter-icon" })])];
  const notificationCode = text("Search Across Conversations");
  const notificationPrivateText = text("Search Across Conversations");
  const unknownNotification = text("A new notification not included in the fixed local dictionary.");
  const fragmentOutsideNotification = text("menu).");
  const markdownToast = text("Changes to third-party model access");
  const chatPlatform = text("Windows");
  const chatFork = text("Fork");
  const chatRevert = text("Revert");
  const chatNestedNotice = text("Model");
  const chatLink = element("a", { title: "Fork", "aria-label": "Scrollable table" }, [text("Windows")]);
  const tableMenu = element("button", { "data-testid": "markdown-table-menu", "aria-label": "Table options" });
  const tableRegion = element("div", { class: "md-table-scroll", role: "region", "aria-label": "Scrollable table" }, [
    element("table", {}, [element("thead", {}, [element("tr", {}, [element("th", {}, [chatPlatform])])])]),
  ]);
  const protectedTableMenu = element("button", { "data-testid": "markdown-table-menu", "aria-label": "Table options", translate: "no" });
  const chatMarkdown = element("div", { "data-markdown-root": "" }, [
    tableMenu, tableRegion, protectedTableMenu, chatLink,
    element("strong", {}, [chatFork]),
    element("span", { role: "status" }, [chatRevert]),
  ]);
  const forkAction = text("Fork");
  const windowsLabel = text("Windows");
  const description = text(CATALOG_DESCRIPTIONS[3][0] + " interactive web panels...");
  const catalogueCards = CATALOG_DESCRIPTIONS.flatMap(([source, expected]) =>
    [source, source + " More information.", source + "...", source + "…"].map(value => ({ node: text(value), expected })));
  const unknownDescription = text("Unknown MCP server description with new capabilities.");
  const preservedModels = ["Medium", "Thinking", "Economy", "High accuracy", "Flash", "Flash Lite"].map(text);
  const preservedNames = ["Windsor.ai", "Cloud Run", "ui-extension"].map(text);
  const protectedText = [];
  const protectedContainers = [];
  for (const [tag, attributes] of [
    ["pre", {}], ["code", {}], ["article", {}],
    ["div", { class: "chat-message" }], ["div", { class: "user-message" }],
    ["div", { class: "assistant-message markdown" }], ["div", { class: "prose" }],
    ["div", { class: "monaco-editor" }], ["div", { class: "terminal" }],
    ["div", { "data-message-id": "fixture-message" }], ["div", { "data-turn-id": "fixture-turn" }],
    ["div", { "data-testid": "user-input-step" }], ["div", { "data-ag-localization-skip": "" }],
    ["div", { class: "cursor-edit group relative text-secondary-foreground pl-2" }],
    ["div", { "data-testid": "planner-response-text" }],
    ["div", { contenteditable: "true" }], ["div", { translate: "no" }],
  ]) {
    const leaves = [text("Model"), text("Fast"), text("24 tools enabled"), text("Search Across Conversations"), text("Search conversations with "), text("Close other tabs"), text("You have used some of your weekly limit, it will fully refresh in 4 days, 19 hours."), ...CATALOG_DESCRIPTIONS.map(([source]) => text(source + "..."))];
    leaves.push(text("Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("Opus 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("GPT-OSS 120B is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("Opus 5.5 and Sonnet 5.5 are available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("Notice"), text("Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026."), text("Use Global Settings"), text("Fix with Agent"), text("Running commands"), text("Running python -c \"print('fixture')\""));
    if (attributes.class === "assistant-message markdown") {
      leaves.push(text("Playwright isn't installed. Identified the Yandex Browser executable path."));
      leaves.push(text("python -m pip show playwright"));
    }
    const streamedWords = ["New", "Tool", "Input", "Rules", "Now", "Read", "Send", "Status", "Plan"].map(text);
    protectedText.push(...[...leaves, ...streamedWords].map(node => ({ node, original: node.nodeValue })));
    const nestedNotificationText = text("Search Across Conversations");
    protectedText.push({ node: nestedNotificationText, original: nestedNotificationText.nodeValue });
    protectedContainers.push(element(tag, attributes, [...leaves, ...streamedWords.map(node => element("span", {}, [node])), element("div", { "data-testid": "nux-card" }, [element("div", { class: "markdown prose" }, [nestedNotificationText])])]));
  }
  const input = element("input", { placeholder: "Search MCP servers by name", title: "Model", "aria-label": "Model", value: "Model" });
  input.value = "User-entered Model";
  const textarea = element("textarea", { placeholder: "Describe the bug you encountered...", value: "Model" });
  textarea.value = "User-entered Medium";
  const protectedInput = element("input", { placeholder: "Search MCP servers by name" });
  const auditedCopy = reviewedCopy.cases.map(item => {
    const label = text(item.source);
    const tooltip = element("button", { title: item.source, "aria-label": item.source });
    const placeholder = element("input", { placeholder: item.source });
    placeholder.value = item.source;
    const notification = text(item.source);
    const protectedMessage = text(item.source);
    const protectedCode = text(item.source);
    return { ...item, label, tooltip, placeholder, notification, protectedMessage, protectedCode,
      container: element("div", {}, [label, tooltip, placeholder,
        element("div", { "data-testid": "toast-notification" }, [element("div", { class: "markdown prose" }, [notification])]),
        element("div", { class: "assistant-message" }, [protectedMessage]), element("code", {}, [protectedCode])]) };
  });
  const planHint = [text("Type"), text("and select"), text("to have the agent generate a plan.")];
  const planCommand = text("plan");
  const planHintOutside = text("Type");
  const auditedDynamic = dynamicCopy.filter(row => !row[2]).map(([source, expected]) => {
    const label = text(source), outside = text(source), protectedMessage = text(source), protectedCode = text(source);
    const attributes = element("button", {title:source,"aria-label":source});
    return {source,expected,label,outside,protectedMessage,protectedCode,attributes,container:element("div", {}, [
      element("div", {role:"tooltip",class:"markdown prose"}, [label]), attributes, outside,
      element("div", {class:"assistant-message"}, [element("div", {role:"tooltip"}, [protectedMessage])]), element("code", {}, [protectedCode])])};
  });
  const activityCopyNodes = activityCopy.map(([source, expected]) => {
    const title = text(source), groupTitle = text(source), output = text(source), command = text(source), message = text(source), outside = text(source);
    const group = element("button", { "data-testid": "tool-group-collapsible", "aria-label": source }, [element("span", { title: source }, [groupTitle])]);
    const header = element("div", { class: "group min-h-8 select-none" }, [element("span", {}, [title]), element("span", { class: "font-mono" }, [command])]);
    const container = element("div", {}, [group, element("div", { "data-testid": "run-command-step" }, [header, element("div", {}, [output])]), element("div", { class: "assistant-message" }, [message]), outside]);
    return { source, expected, title, groupTitle, group, output, command, message, outside, container };
  });
  // Existing general labels (for example Edited) keep their legacy behavior
  // outside headers; the status-only fixture asserts no new general translation.
  const statusOnlySummaries = toolGroupCopy.cases.filter(item => translateAuditedUiCopy(item.source) === null);
  const statusOnlyUnknowns = toolGroupCopy.unchanged.filter(source => translateAuditedUiCopy(source) === null);
  const statusCopy = [...reviewedCopy.activityStatusCases.map(item => [item.source, item.expected]), ...dynamicCopy.filter(row => row[2] === "activity-status"), ...statusOnlySummaries.map(item => [item.source, item.expected]), ...statusOnlyUnknowns.map(source => [source, source])];
  const statusCopyNodes = statusCopy.map(([source, expected]) => {
    const header = text(source), group = text(source), compact = text(source), ephemeral = text(source), thinking = text(source), statusBar = text(source);
    const output = text(source), command = text(source), outside = text(source), model = text(source), thought = text(source);
    const groupButton = element("button", {"data-testid":"tool-group-collapsible", "aria-label":source, "data-slot-in":source, "data-slot-out":source}, [group]);
    const unrelatedSlots = element("span", {"data-slot-in":source, "data-slot-out":source});
    return {source,expected,header,group,compact,ephemeral,thinking,statusBar,output,command,outside,model,thought,groupButton,unrelatedSlots,
      container:element("div", {}, [
        element("div", {"data-testid":"run-command-step"}, [element("div", {class:"min-h-8 select-none"}, [header, element("span", {class:"font-mono"}, [command])]), output]),
        groupButton, element("button", {"data-testid":"thinking-collapsible-trigger"}, [thinking]),
        element("div", {class:"flex w-full items-center gap-1.5 px-2 min-h-8 text-left text-sm rounded-lg text-muted-foreground tabular-nums select-none"}, [compact]),
        element("div", {"data-testid":"ephemeral-tool-status",class:"flex items-center gap-1 w-full text-left px-2 min-h-8 py-1 rounded-lg tabular-nums select-none"}, [ephemeral]),
        element("div", {class:"flex items-center rounded-t-lg border-b px-1.5 py-0.5 -m-1 mb-0.5 text-sm font-medium transition-colors border-border bg-muted"}, [statusBar]),
        element("button", {"data-testid":"model-selector-trigger"}, [model]), unrelatedSlots,
        element("div", {class:"cursor-edit group relative text-secondary-foreground pl-2"}, [element("button", {"data-testid":"thinking-collapsible-trigger"}, [thought])]), outside])};
  });
  const attachmentName = text("Open C:\\Private\\report.txt");
  const attachmentButton = element("button", {"data-testid":"user-message-document-chip", "aria-label":"Open C:\\Private\\report.txt"}, [attachmentName]);
  const mediaImage = element("img", {alt:"User uploaded media 2"});
  const customImage = element("img", {alt:"User uploaded media 3"});
  const assistantImage = element("img", {alt:"User uploaded media 2"});
  const skippedImage = element("img", {alt:"User uploaded media 2", translate:"no"});
  const assistantTestIdImage = element("img", {alt:"User uploaded media 2"});
  const genericMessageImage = element("img", {alt:"User uploaded media 2"});
  const privateMessage = text("Open C:\\Private\\report.txt");
  const opaqueCommandWord = text("source");
  const shortFragments = {
    article: text(" the "), automation: text(" automation. "), conjunction: text("and"),
    counter: text("of"), at: text("at"), on: text("on the"), withModel: text("with"),
    inProject: text("in"), errorArticle: text("An "), destination: text("to"), emptyProjects: text("projects"),
    projectName: text("PRIVATE_project_name"), modelName: text("Gemini 4 Carbon"), untouched: text("with"),
  };
  const secretContainer = element("div", { "data-message-id": "do-not-read" }, [text("PRIVATE_prompt_text")]);
  Object.defineProperty(secretContainer, "textContent", { get() { throw new Error("Fragment localization read private message content"); } });
  const fragmentFixtures = [
    element("p", {}, [text("This project was created for "), shortFragments.article, element("strong", {}, [shortFragments.projectName]), shortFragments.automation]),
    element("p", {}, [element("a", { href: "https://example.invalid/terms" }, [text("Terms of Service")]), shortFragments.conjunction, element("a", {}, [text("Privacy Policy")])]),
    element("span", { "aria-live": "polite" }, [text("Card 1 "), shortFragments.counter, text(" 3")]),
    element("div", {}, [text("Repeat every"), element("span", {}, [shortFragments.at]), text(" 09:00 "), shortFragments.on]),
    element("p", {}, [shortFragments.withModel, element("a", { "data-testid": "automation-model-value" }, [shortFragments.modelName])]),
    element("p", {}, [text("Runs a command "), shortFragments.inProject, element("a", { "data-testid": "sidecar-project-link" }, [text("PRIVATE_workspace")])]),
    element("span", { "data-testid": "new-sidecar-name-exists" }, [shortFragments.errorArticle, text("Automation with this name already exists on this computer. Run it remotely, or go back and rename it.")]),
    element("span", {}, [text("Commit 2 file changes "), shortFragments.destination]),
    element("div", {}, [text("No matching "), shortFragments.emptyProjects]),
    element("div", {}, [element("span", {}, [shortFragments.untouched]), secretContainer]),
  ];
  const attachmentFixture = element("div", {"data-message-id":"user-fixture",class:"user-message"}, [privateMessage, attachmentButton,
    element("button", {"data-tooltip-id":"fixture-img-1"}, [mediaImage]),
    element("button", {"data-tooltip-id":"fixture-img-1"}, [customImage]),
    element("button", {"data-tooltip-id":"fixture-img-1"}, [skippedImage]),
    element("div", {"data-testid":"assistant-message"}, [element("button", {"data-tooltip-id":"fixture-img-1"}, [assistantTestIdImage])]),
    element("div", {class:"assistant-message"}, [element("button", {"data-tooltip-id":"fixture-img-1"}, [assistantImage])])]);
  const planChip = element("button", { "data-testid": "step-plan-chip", "aria-expanded": "true", "aria-label": "Example $1. Hide plan" });
  const unrelatedPlanLabel = element("button", { "aria-expanded": "true", "aria-label": "Example $1. Hide plan" });
  const protectedPlanChip = element("button", { "data-testid": "step-plan-chip", "aria-expanded": "true", "aria-label": "Example $1. Hide plan", translate: "no" });
  // The queue header and its editable rows share a protected "message" ancestor.
  const queueTitle = text("Queued Messages"), queueStatus = text("Sends after agent finishes working");
  const queueCount = text("1"), queueBody = text("Queued Messages"), queueDraft = text("Send Now");
  const queueToggle = element("button", { "data-testid": "queued-messages-expand-button", "aria-label": "Collapse queued messages" });
  const queueSpan = (name, node, attrs = {}) => element("span", { "data-testid": "queued-messages-" + name, ...attrs }, [node]);
  const queueRegion = (children) => element("div", { "data-testid": "queued-messages-card", role: "region", "aria-label": "Queued messages" }, children);
  const queueHidden = text("Sends after agent finishes working");
  const queueOptOut = text("Queued Messages"), queueForeign = text("Queued Messages"), queueNested = text("Queued Messages");
  const queueEmptyLabel = text("Empty message"), queueCommentsLabel = text("3 comments");
  const queueRewindText = text("User rewind summary"), queueClipEmpty = text("Empty message"), queueDraftEmpty = text("Empty message");
  const queueDragEmpty = text("Empty message"), queueDragUser = text("Empty message");
  const queueSendBtn = element("button", { "data-queued-action": "send-now", "aria-label": "Send now: PRIVATE_msg" });
  const queueEditBtn = element("button", { "data-queued-action": "edit", "aria-label": "Edit: PRIVATE_msg" });
  const queueDeleteBtn = element("button", { "data-queued-action": "delete", "aria-label": "Delete" });
  const queueEmptyRow = element("div", { "data-queued-msg-id": "fixture-empty", role: "group", "aria-label": "Reorder: PRIVATE_msg" }, [
    element("div", { class: "flex-1 min-w-0 flex flex-row items-center overflow-hidden" }, [
      element("span", { class: "text-muted-foreground line-clamp-2" }, [queueEmptyLabel]),
      element("span", { class: "text-muted-foreground line-clamp-2" }, [queueCommentsLabel]),
      element("span", { class: "text-muted-foreground line-clamp-2" }, [queueRewindText]),
      element("div", { "data-queued-text-clip": "" }, [element("span", { class: "text-muted-foreground line-clamp-2" }, [queueClipEmpty])]),
    ]),
    element("div", { "data-no-drag": "" }, [
      element("div", { "data-testid": "queued-decorators", "data-no-drag": "" }, [queueSendBtn, queueEditBtn, queueDeleteBtn]),
    ]),
  ]);
  const queueCancelBtn = element("button", { "aria-label": "Cancel sending message: PRIVATE_msg" });
  const queueCancelStep = element("div", { "data-testid": "user-input-step" }, [
    element("div", { "data-testid": "queued-decorators" }, [queueCancelBtn]),
  ]);
  const queueDragOverlayEl = element("div", { "data-testid": "queued-message-drag-overlay", "aria-hidden": "true" }, [
    element("div", { class: "flex-1 min-w-0 flex flex-row items-center" }, [
      element("span", { class: "flex-1 min-w-0 text-muted-foreground line-clamp-2" }, [queueDragEmpty]),
      element("div", { "data-queued-text-clip": "" }, [element("span", { class: "text-muted-foreground line-clamp-2" }, [queueDragUser])]),
    ]),
  ]);
  const toolbarTime = text("3m ago"), toolbarProtectedTime = text("3m ago");
  const toolbarCopyBtn = element("button", { "aria-label": "Copy", "data-tooltip-id": "copy-1" });
  const toolbarGoodBtn = element("button", { "aria-label": "Good response", "data-tooltip-id": "good-1" });
  const toolbarForkBtn = element("button", { "aria-label": "Fork Conversation", "data-tooltip-id": "fork-1" });
  const toolbarCustomBtn = element("button", { "aria-label": "PRIVATE_custom_action" });
  const systemMessageToolbar = element("fieldset", { class: "min-w-0" }, [
    element("div", { "data-testid": "cascade-system-message-toolbar" }, [
      toolbarCopyBtn, toolbarGoodBtn, toolbarForkBtn, toolbarCustomBtn,
      element("span", { "data-screenshot-volatile": "true", "data-tooltip-id": "time-1", class: "text-sm text-muted-foreground select-none px-1 whitespace-nowrap" }, [toolbarTime]),
      element("span", { "data-screenshot-volatile": "true", "data-tooltip-id": "time-2", translate: "no", class: "text-sm text-muted-foreground select-none px-1 whitespace-nowrap" }, [toolbarProtectedTime]),
    ]),
  ]);
  const userToolbarTime = text("1m ago"), userBubbleTime = text("1m ago");
  const userToolbarCopyBtn = element("button", { "aria-label": "Copy", "data-tooltip-id": "copy-user-1" });
  const userToolbarRevertBtn = element("button", { "data-testid": "revert-button", "aria-label": "Undo to this point", "data-tooltip-id": "undo-1" });
  const userMessageStep = element("div", { "data-testid": "user-input-step", class: "flex flex-col w-full group/user-input-step" }, [
    element("div", { class: "flex items-center justify-end gap-1.5 w-full @container/user-message" }, [
      element("div", { "data-testid": "user-message-bubble" }, [element("span", {}, [userBubbleTime])]),
      element("div", { "data-testid": "user-message-actions", class: "flex flex-row items-center can-hover:@max-[660px]/user-message:items-end" }, [
        element("span", { "data-screenshot-volatile": "true", "data-tooltip-id": "timestamp-user-1", class: "text-sm text-muted-foreground select-none px-1 me-1 self-center whitespace-nowrap" }, [userToolbarTime]),
        element("div", { class: "flex flex-row items-center gap-0.5" }, [userToolbarCopyBtn, userToolbarRevertBtn]),
      ]),
    ]),
  ]);
  const boostCommandTooltip = text("Invoke the Boost multi-agent orchestrator for complex tasks.");
  const boostTooltipNode = element("div", { role: "tooltip", class: "compact-tooltip" }, [boostCommandTooltip]);
  const queueStatusElement = queueSpan("status", queueStatus);
  const queue = queueRegion([
    element("div", {}, [queueSpan("title", queueTitle), queueSpan("count", queueCount), queueStatusElement, queueToggle]),
    queueSpan("title", queueOptOut, { translate: "no" }),
    element("div", { "data-testid": "queued-messages-list" }, [
      element("div", { "data-queued-msg-id": "fixture" }, [queueBody, queueSpan("title", queueNested)]),
      queueEmptyRow,
      element("div", { contenteditable: "true" }, [queueDraft, element("span", { class: "text-muted-foreground line-clamp-2" }, [queueDraftEmpty])]),
    ]),
  ]);
  const compactQueue = queueRegion([element("div", {}, [
    queueSpan("title", text("Queued Messages")), queueSpan("count", text("3")),
    element("span", { class: "sr-only select-none", "data-find-ignore": "true" }, [queueHidden]),
  ])]);
  const quotaPanelPercent = text("63% left");
  const quotaPanelWeekly = text("Weekly limit, resets in 1d 4h");
  const quotaPanelFiveHour = text("5h limit, resets in 2h 54m");
  const quotaProtectedPercent = text("63% left");
  const modelQuotaPanel = element("div", { "data-testid": "model-quota-panel" }, [
    element("span", {}, [quotaPanelPercent]),
    element("span", {}, [quotaPanelWeekly]),
    element("span", {}, [quotaPanelFiveHour]),
  ]);
  const root = element("html", {}, [element("body", {}, [
    queue, compactQueue, queueDragOverlayEl, queueCancelStep, systemMessageToolbar, userMessageStep, boostTooltipNode, modelQuotaPanel, element("div", { class: "user-message" }, [quotaProtectedPercent]), element("div", { "data-message-id": "fixture" }, [queueRegion([queueSpan("title", queueForeign)])]),
    planChip, unrelatedPlanLabel, protectedPlanChip,
    element("div", { "data-testid": "agent-response" }, [chatMarkdown,
      element("div", { "data-testid": "toast-notification" }, [
        element("div", { "data-markdown-root": "" }, [chatNestedNotice]),
      ]),
      element("button", {}, [forkAction]),
    ]),
    element("span", {}, [windowsLabel]),
    element("div", { "data-testid": "run-command-step" }, [element("span", { class: "font-mono" }, [opaqueCommandWord])]),
    ...fragmentFixtures,
    attachmentFixture,
    element("div", {"data-message-id":"unknown"}, [element("button", {"data-tooltip-id":"fixture-img-1"}, [genericMessageImage])]),
    ...statusCopyNodes.map(item => item.container),
    ...activityCopyNodes.map(item => item.container),
    element("div", {}, [uiLabel, uiCount, quotaRefresh, ...spacedBrandLabels, spacedUiLabel, ...activityLabels.map(label => label.node), description, ...catalogueCards.map(card => card.node), unknownDescription, splitPlan[0], element("code", {}, [splitPlan[1]]), splitPlan[2], ...preservedModels, ...preservedNames]),
    input, textarea, element("div", { "data-ag-localization-skip": "" }, [protectedInput]), ...protectedContainers,
    element("div", { "data-testid": "nux-card" }, [searchNotificationTitle, element("div", { class: "markdown prose" }, [splitSearchNotification[0], searchIcons[0], splitSearchNotification[1], element("br"), splitSearchNotification[2], searchIcons[1], splitSearchNotification[3], unknownNotification, element("code", {}, [notificationCode]), element("div", { class: "assistant-message" }, [notificationPrivateText])])]),
    element("div", { "data-testid": "toast-notification" }, [element("div", { class: "markdown prose", "data-markdown-root": "" }, [markdownToast])]),
    fragmentOutsideNotification,
    ...auditedCopy.map(item => item.container),
    ...auditedDynamic.map(item => item.container),
    element("div", { "data-testid": "plan-command-fyi-alert" }, [planHint[0], element("code", {}, [text("/")]), planHint[1], element("code", {}, [planCommand]), planHint[2]]),
    planHintOutside,
  ])]);
  document.documentElement = root;
  new vm.Script(injected).runInNewContext({ document, Node, NodeFilter,
    queueMicrotask(callback) { jobs.push(callback); },
    setTimeout(callback, delay) {
      if (!(delay > 0)) fail("Preload DOM test: localization must yield to the renderer event loop");
      jobs.push(callback);
    },
    MutationObserver: class { constructor(callback) { mutationCallback = callback; } observe(_root, options) { observing = true; observedAttributes = options.attributeFilter; } },
  });
  const flush = () => {
    let executed = 0;
    while (jobs.length) {
      if (++executed > 20) fail("Preload DOM test: mutation feedback did not settle");
      jobs.shift()();
    }
  };
  flush();
  const assert = (condition, message) => { if (!condition) fail("Preload DOM test: " + message); };
  assert(queueTitle.nodeValue === "Сообщения в очереди", "queue title stayed in English");
  assert(queueStatus.nodeValue === "Отправка после текущей задачи", "queue status stayed in English");
  assert(queueHidden.nodeValue === queueStatus.nodeValue, "compact queue accessible status");
  assert(queue.getAttribute("aria-label") === "Сообщения в очереди", "queue region accessible label");
  assert(queueToggle.getAttribute("aria-label") === "Свернуть очередь сообщений", "queue collapse control");
  queueToggle.setAttribute("aria-label", "Expand queued messages");
  queueTitle.nodeValue = "Queued Messages";
  queueStatus.nodeValue = "Waiting on Example $1";
  queueStatusElement.setAttribute("title", queueStatus.nodeValue);
  queueCount.nodeValue = "12";
  queueBody.nodeValue = "Sends after agent finishes working";
  flush();
  assert(queueToggle.getAttribute("aria-label") === "Развернуть очередь сообщений", "queue expand control");
  assert(queueTitle.nodeValue === "Сообщения в очереди", "redrawn queue title");
  assert(queueStatus.nodeValue === "Ожидает Example $1" && queueStatusElement.getAttribute("title") === queueStatus.nodeValue, "queue blocker identity");
  queueStatus.nodeValue = "Waiting on 1 background task: Test task";
  queueStatusElement.setAttribute("title", queueStatus.nodeValue);
  flush();
  assert(queueStatus.nodeValue === "Ожидает 1 фоновую задачу: Test task" && queueStatusElement.getAttribute("title") === queueStatus.nodeValue, "queue single background task");
  queueStatus.nodeValue = "Waiting on 2 subagents and 5 background tasks: Task A, Task B, +3 more";
  queueStatusElement.setAttribute("title", queueStatus.nodeValue);
  flush();
  assert(queueStatus.nodeValue === "Ожидает 2 субагента и 5 фоновых задач: Task A, Task B, еще +3" && queueStatusElement.getAttribute("title") === queueStatus.nodeValue, "queue subagents and background tasks");
  queueStatus.nodeValue = "Waiting on 1 subagent";
  queueStatusElement.setAttribute("title", queueStatus.nodeValue);
  flush();
  assert(queueStatus.nodeValue === "Ожидает 1 субагент" && queueStatusElement.getAttribute("title") === queueStatus.nodeValue, "queue single subagent");
  assert(translateDynamicUiText("2 attachment(s)") === "2 вложения", "queued attachments dynamic plural");
  assert(translateDynamicUiText("Waiting for 2 timers, 3 tasks running, 1 blocked") === "Ожидает 2 таймера, 3 задачи в работе, 1 ожидает ответа", "background activity summary dynamic translation");
  assert(translateDynamicUiText("Your plan's baseline quota will refresh on 27.12.2026, 20:11:38. To continue using this model now, enable AI Credit overages.") === "Базовая квота вашего тарифа обновится 27.12.2026, 20:11:38. Чтобы продолжить использовать эту модель сейчас, включите расход AI-кредитов сверх лимита.", "composite baseline quota overages banner");
  assert(translateDynamicUiText("Your 5-hour usage limit has been reached. It will refresh on 27.12.2026, 20:11:38. To continue using this model now, enable AI Credit overages.") === "Достигнут 5-часовой лимит использования. Он обновится 27.12.2026, 20:11:38. Чтобы продолжить использовать эту модель сейчас, включите расход AI-кредитов сверх лимита.", "composite 5h quota overages banner");
  assert(translateDynamicUiText("You need at least 50 AI Credits to send messages. To continue using Claude Sonnet 5.5 now, purchase more AI Credits. Your plan's baseline quota will refresh on 27.12.2026, 20:11:38.") === "Для отправки сообщений требуется не менее 50 ИИ-бонусов. Чтобы продолжить использовать модель Claude Sonnet 5.5 сейчас, приобретите больше ИИ-бонусов. Базовая квота вашего тарифа обновится 27.12.2026, 20:11:38.", "composite low credits plus baseline quota banner");
  assert(queueBody.nodeValue === "Sends after agent finishes working" && queueBody.writes === 1 && queueDraft.writes === 0, "queue content changed");
  assert(queueCount.nodeValue === "12" && queueCount.writes === 1, "queue count changed");
  assert([queueOptOut, queueForeign, queueNested].every(node => node.writes === 0), "queue translation escaped header");
  assert(queueEmptyLabel.nodeValue === "Пустое сообщение" && queueEmptyLabel.writes === 1, "queued empty message placeholder was not translated");
  assert(queueCommentsLabel.nodeValue === "3 комментария" && queueCommentsLabel.writes === 1, "queued comments placeholder was not translated");
  assert(queueDragEmpty.nodeValue === "Пустое сообщение" && queueDragEmpty.writes === 1, "queued drag overlay empty placeholder was not translated");
  assert([queueRewindText, queueClipEmpty, queueDraftEmpty, queueDragUser].every(node => node.writes === 0), "queued placeholder translation changed user text");
  assert(queueEmptyRow.getAttribute("aria-label") === "Изменить порядок: PRIVATE_msg", "queued row reorder label did not preserve message");
  assert(queueSendBtn.getAttribute("aria-label") === "Отправить сейчас: PRIVATE_msg", "queued send-now button label failed");
  assert(queueEditBtn.getAttribute("aria-label") === "Изменить: PRIVATE_msg", "queued edit button label failed");
  assert(queueDeleteBtn.getAttribute("aria-label") === "Удалить", "queued delete button label failed");
  assert(queueCancelBtn.getAttribute("aria-label") === "Отменить отправку сообщения: PRIVATE_msg", "queued cancel button label failed");
  queueEmptyLabel.nodeValue = "Empty message";
  queueEmptyRow.setAttribute("aria-label", "Reorder");
  queueEditBtn.setAttribute("aria-label", "Edit");
  queueDeleteBtn.setAttribute("aria-label", "Delete: PRIVATE_2");
  queueSendBtn.setAttribute("aria-label", "Send Now");
  queueCancelBtn.setAttribute("aria-label", "Cancel Sending Message");
  flush();
  assert(queueEmptyLabel.nodeValue === "Пустое сообщение", "redrawn queued empty placeholder");
  assert(queueEmptyRow.getAttribute("aria-label") === "Изменить порядок", "updated queued reorder label");
  assert(queueEditBtn.getAttribute("aria-label") === "Изменить" && queueDeleteBtn.getAttribute("aria-label") === "Удалить: PRIVATE_2" && queueSendBtn.getAttribute("aria-label") === "Отправить сейчас", "updated queued action labels");
  assert(queueCancelBtn.getAttribute("aria-label") === "Отменить отправку сообщения", "updated queued cancel label");
  assert(toolbarTime.nodeValue === "3 мин. назад" && toolbarTime.writes === 1, "system message toolbar relative time was not translated");
  assert(toolbarProtectedTime.nodeValue === "3m ago" && toolbarProtectedTime.writes === 0, "system message toolbar time bypassed opt-out");
  assert(toolbarCopyBtn.getAttribute("aria-label") === "Копировать" && toolbarGoodBtn.getAttribute("aria-label") === "Хороший ответ" && toolbarForkBtn.getAttribute("aria-label") === "Разветвить диалог", "system message toolbar buttons were not translated");
  assert(toolbarCustomBtn.getAttribute("aria-label") === "PRIVATE_custom_action", "system message toolbar touched unknown button");
  toolbarTime.nodeValue = "just now";
  toolbarCopyBtn.setAttribute("aria-label", "Copied");
  flush();
  assert(toolbarTime.nodeValue === "только что" && toolbarCopyBtn.getAttribute("aria-label") === "Скопировано", "updated system message toolbar state was missed");
  assert(userToolbarTime.nodeValue === "1 мин. назад" && userToolbarTime.writes === 1, "user message toolbar relative time was not translated");
  assert(userBubbleTime.nodeValue === "1m ago" && userBubbleTime.writes === 0, "user message bubble text was unexpectedly translated");
  assert(userToolbarCopyBtn.getAttribute("aria-label") === "Копировать" && userToolbarRevertBtn.getAttribute("aria-label") === "Отменить до этого момента", "user message toolbar buttons were not translated");
  userToolbarTime.nodeValue = "2m ago";
  userToolbarRevertBtn.setAttribute("aria-label", "Cannot revert a message sent while the agent was running");
  flush();
  assert(userToolbarTime.nodeValue === "2 мин. назад" && userToolbarRevertBtn.getAttribute("aria-label") === "Нельзя отменить сообщение, отправленное во время работы агента", "updated user message toolbar state was missed");
  assert(boostCommandTooltip.nodeValue === "Подключает Boost для совместной работы нескольких агентов над сложной задачей.", "built-in slash command tooltip was not translated");
  assert(quotaPanelPercent.nodeValue === "Осталось 63%", "model quota panel percent left was not translated");
  assert(quotaPanelWeekly.nodeValue === "Недельный лимит, сброс через 1 д. 4 ч.", "model quota panel weekly reset was not translated");
  assert(quotaPanelFiveHour.nodeValue === "Лимит на 5 часов, сброс через 2 ч. 54 мин.", "model quota panel 5h reset was not translated");
  assert(quotaProtectedPercent.nodeValue === "63% left" && quotaProtectedPercent.writes === 0, "quota percent translation touched user message");
  assert(attachmentButton.getAttribute("aria-label") === "Открыть C:\\Private\\report.txt", "generated attachment label was not translated");
  assert(mediaImage.getAttribute("alt") === "Медиафайл пользователя 2", "generated media label was not translated");
  assert(privateMessage.nodeValue === "Open C:\\Private\\report.txt" && attachmentName.nodeValue === "Open C:\\Private\\report.txt", "attachment translation changed user text or file name");
  assert(customImage.getAttribute("alt") === "User uploaded media 3" && assistantImage.getAttribute("alt") === "User uploaded media 2", "attachment translation changed unrelated content");
  assert(skippedImage.getAttribute("alt") === "User uploaded media 2" && assistantTestIdImage.getAttribute("alt") === "User uploaded media 2" && genericMessageImage.getAttribute("alt") === "User uploaded media 2", "attachment translation bypassed a protected or unidentified message");
  for (const item of statusCopyNodes) {
    for (const node of [item.header,item.group,item.compact,item.ephemeral,item.thinking,item.statusBar]) assert(node.nodeValue === item.expected, "activity status: " + item.source);
    assert(item.groupButton.getAttribute("aria-label") === item.expected, "activity status accessible name");
    for (const attribute of ["data-slot-in", "data-slot-out"]) {
      assert(item.groupButton.getAttribute(attribute) === item.expected, "animated activity status: " + item.source);
      assert(item.unrelatedSlots.getAttribute(attribute) === item.source, "animated status rule leaked outside its header");
    }
    for (const node of [item.output,item.command,item.outside,item.model,item.thought]) assert(node.nodeValue === item.source, "activity status changed protected or unrelated text: " + item.source);
    assert(item.header.writes <= 1, "activity status translation did not settle");
  }
  statusCopyNodes[0].thinking.nodeValue = "Thinking for 2s";
  statusCopyNodes[0].groupButton.setAttribute("data-slot-in", "Exited with code 2");
  flush();
  assert(statusCopyNodes[0].thinking.nodeValue === "Думает: 2 с.", "streamed thinking status update was missed");
  assert(statusCopyNodes[0].groupButton.getAttribute("data-slot-in") === "Завершено с кодом 2", "animated status attribute update was missed");
  for (const item of activityCopyNodes) {
    assert(item.title.nodeValue === item.expected && item.groupTitle.nodeValue === item.expected, "activity heading: " + item.source);
    assert(item.group.getAttribute("aria-label") === item.expected, "activity accessibility label: " + item.source);
    assert(item.group.children[0].getAttribute("title") === item.expected, "activity tooltip: " + item.source);
    for (const node of [item.output, item.command, item.message, item.outside]) assert(node.nodeValue === item.source, "activity rule leaked into content: " + item.source);
    assert(item.title.writes <= 1 && item.groupTitle.writes <= 1, "activity translation did not settle");
  }
  const changedActivity = activityCopyNodes[0];
  changedActivity.title.nodeValue = "Check paths";
  flush();
  assert(changedActivity.title.nodeValue === "Проверка путей", "updated activity heading was missed");
  assert(uiLabel.nodeValue === "Изменения в доступе к сторонним моделям", "notification translation failed");
  assert(uiCount.nodeValue === "Инструментов включено: 24", "tool count translation failed");
  assert(planChip.getAttribute("aria-label") === "Example $1. Скрыть план", "expanded plan label did not preserve the summary");
  assert(unrelatedPlanLabel.getAttribute("aria-label") === "Example $1. Hide plan" && protectedPlanChip.getAttribute("aria-label") === "Example $1. Hide plan", "plan label escaped its scope");
  assert(quotaRefresh.nodeValue === "Вы использовали часть недельного лимита. Он полностью восстановится через 4 дня, 19 часов.", "weekly quota refresh translation failed");
  assert(spacedBrandLabels.every(node => node.writes === 0), "unchanged brand labels with whitespace were rewritten");
  assert(spacedUiLabel.nodeValue === "  Модель \n" && spacedUiLabel.writes === 1, "localized whitespace label was rewritten repeatedly");
  assert(scannedRoots.filter(node => node === root).length === 1, "localization rescanned the whole document after its own writes");
  for (const label of activityLabels) assert(label.node.nodeValue === label.expected, "agent activity label translation failed: " + label.node.nodeValue);
  assert(description.nodeValue === CATALOG_DESCRIPTIONS[3][1], "known catalogue description translation failed");
  assert(opaqueCommandWord.nodeValue === "source", "A shell command was mistaken for a translated interface label");
  for (const [key, expected] of Object.entries({ article: "  ", automation: " . ", conjunction: "и", counter: "из", at: "в", on: "числа", withModel: "с моделью", inProject: "в", errorArticle: " ", destination: "в", emptyProjects: "проектов", projectName: "PRIVATE_project_name", modelName: "Gemini 4 Carbon", untouched: "with" })) {
    assert(shortFragments[key].nodeValue === expected, "Contextual fragment failed or changed an identifier: " + key + " = " + shortFragments[key].nodeValue);
  }
  for (const card of catalogueCards) assert(card.node.nodeValue === card.expected, "full or truncated catalogue card translation failed");
  assert(unknownDescription.nodeValue === "Unknown MCP server description with new capabilities.", "unknown catalogue description changed");
  assert(splitPlan.map(node => node.nodeValue).join(" ") === "и выберите plan чтобы агент составил план.", "split plan hint translation failed");
  assert(searchNotificationTitle.nodeValue === "Поиск по всем диалогам", "search notification title translation failed");
  assert(splitSearchNotification.map(node => node.nodeValue).join("") === "Ищите диалоги с помощью  в левом верхнем углу.Архивные диалоги доступны в боковой панели ( меню).", "split notification text translation failed");
  assert(searchIcons[0].children[0].getAttribute("d") === "search-icon" && searchIcons[1].children[0].getAttribute("d") === "filter-icon", "notification icons were modified");
  assert(markdownToast.nodeValue === "Изменения в доступе к сторонним моделям", "fixed markdown toast translation failed");
  assert(forkAction.nodeValue === "Создать ветку" && windowsLabel.nodeValue === "Windows", "interface Fork or Windows label is wrong");
  assert(chatPlatform.nodeValue === "Windows" && chatFork.nodeValue === "Fork" && chatRevert.nodeValue === "Revert" && chatNestedNotice.nodeValue === "Model", "stock Markdown response text was translated");
  assert(chatLink.getAttribute("title") === "Fork" && chatLink.getAttribute("aria-label") === "Scrollable table", "Markdown link accessibility text was translated");
  assert(tableMenu.getAttribute("aria-label") === "Параметры таблицы" && tableRegion.getAttribute("aria-label") === "Таблица с прокруткой", "stock Markdown table controls were not translated");
  assert(protectedTableMenu.getAttribute("aria-label") === "Table options", "table control bypassed explicit opt-out");
  chatPlatform.nodeValue = "Model";
  tableMenu.setAttribute("aria-label", "Copied to clipboard");
  flush();
  assert(chatPlatform.nodeValue === "Model" && chatPlatform.writes === 1, "streamed Markdown table content was translated");
  assert(tableMenu.getAttribute("aria-label") === "Скопировано в буфер обмена", "updated table control was not translated");
  assert(notificationCode.nodeValue === "Search Across Conversations" && notificationPrivateText.nodeValue === "Search Across Conversations", "notification context bypassed code/message protection");
  assert(fragmentOutsideNotification.nodeValue === "menu).", "notification fragment escaped its UI context");
  assert(unknownNotification.nodeValue === "A new notification not included in the fixed local dictionary.", "unknown notification was modified");
  for (const item of auditedCopy) {
    assert(item.label.nodeValue === item.expected && item.notification.nodeValue === item.expected, "Reviewed UI copy failed: " + JSON.stringify({source:item.source,expected:item.expected,label:item.label.nodeValue,notification:item.notification.nodeValue}));
    assert(item.tooltip.getAttribute("title") === item.expected && item.tooltip.getAttribute("aria-label") === item.expected && item.placeholder.getAttribute("placeholder") === item.expected, "Reviewed tooltip/placeholder failed: " + item.source);
    assert(item.placeholder.value === item.source && item.protectedMessage.nodeValue === item.source && item.protectedCode.nodeValue === item.source, "Reviewed copy modified protected data: " + item.source);
    assert(item.label.writes <= 1 && item.notification.writes <= 1, "Reviewed copy entered a mutation loop: " + item.source);
  }
  assert(planHint.map(node => node.nodeValue).join(" ") === "Нажмите и выберите чтобы агент составил план.", "Split plan hint failed");
  assert(planCommand.nodeValue === "plan" && planHintOutside.nodeValue === "Тип", "Plan hint escaped its scope or modified the command");
  for (const item of auditedDynamic) {
    assert(item.label.nodeValue === item.expected && item.attributes.getAttribute("title") === item.expected && item.attributes.getAttribute("aria-label") === item.expected, "Variable tooltip failed: " + JSON.stringify({source:item.source,actual:item.label.nodeValue,expected:item.expected}));
    const dictionary = loadDictionary();
    assert(item.outside.nodeValue === (translateDynamicUiText(item.source) || dictionary[item.source] || translateScopedUiText(item.source, false) || item.source), "Action tooltip changed an ordinary title: " + item.source);
    assert(item.protectedMessage.nodeValue === item.source && item.protectedCode.nodeValue === item.source, "Variable tooltip modified protected content: " + item.source);
  }
  assert(splitSearchNotification.every(node => node.writes === 1), "notification translation did not settle after one write");
  for (const entry of protectedText) assert(entry.node.nodeValue === entry.original, "protected message/code text changed");
  const expectedNames = ["Medium", "Thinking", "Economy", "High accuracy", "Flash", "Flash Lite", "Windsor.ai", "Cloud Run", "ui-extension"];
  [...preservedModels, ...preservedNames].forEach((node, index) => assert(node.nodeValue === expectedNames[index], "model/server identifier changed"));
  assert(input.getAttribute("placeholder") === "Поиск серверов MCP по имени", "search placeholder translation failed");
  assert(input.value === "User-entered Model" && input.getAttribute("value") === "Model" && input.getAttribute("title") === "Model" && input.getAttribute("aria-label") === "Model", "form input data or label changed");
  assert(textarea.value === "User-entered Medium" && textarea.getAttribute("value") === "Model", "textarea content changed");
  assert(textarea.getAttribute("placeholder") === "Опишите обнаруженную ошибку...", "feedback placeholder translation failed");
  assert(protectedInput.getAttribute("placeholder") === "Search MCP servers by name", "protected field placeholder changed");
  const inserted = text("7 tools enabled");
  root.children[0].children.push(inserted);
  inserted.parentElement = root.children[0];
  const beforeInsertion = scannedRoots.length;
  mutationCallback([{ type: "childList", target: root.children[0], addedNodes: [inserted] }]);
  flush();
  assert(inserted.nodeValue === "Инструментов включено: 7", "new catalogue content was not translated");
  assert(scannedRoots.slice(beforeInsertion).every(node => node === inserted), "added content triggered a full-document scan");
  const beforeRepeatedChange = scannedRoots.length;
  inserted.nodeValue = "8 tools enabled";
  mutationCallback(Array.from({ length: 10 }, () => ({ type: "characterData", target: inserted })));
  flush();
  assert(inserted.nodeValue === "Инструментов включено: 8", "updated text was not translated");
  assert(scannedRoots.length - beforeRepeatedChange === 2, "repeated mutation records were not coalesced");
  const beforeQuotaChange = scannedRoots.length;
  quotaRefresh.nodeValue = "You have used some of your weekly limit, it will fully refresh in 3 hours, 1 minute.";
  flush();
  assert(quotaRefresh.nodeValue === "Вы использовали часть недельного лимита. Он полностью восстановится через 3 часа, 1 минуту.", "updated weekly quota timer was not translated");
  assert(scannedRoots.slice(beforeQuotaChange).every(node => node === quotaRefresh), "quota timer update triggered a full-document scan");
  const beforeProtectedChange = scannedRoots.length;
  const protectedNode = protectedText[0].node;
  protectedNode.nodeValue = "User-supplied updated content";
  flush();
  assert(scannedRoots.length === beforeProtectedChange, "protected content changes scheduled localization");
  input.setAttribute("placeholder", "Search MCP servers by name");
  flush();
  assert(input.getAttribute("placeholder") === "Поиск серверов MCP по имени", "updated field placeholder was not translated");
  planChip.setAttribute("aria-expanded", "false");
  planChip.setAttribute("aria-label", "Example $2. Show plan");
  flush();
  assert(planChip.getAttribute("aria-label") === "Example $2. Показать план", "collapsed plan label was not translated");
}

function selfTest() {
  const dictionary = loadDictionary();
  const injected = makePreloadScript(dictionary);
  new vm.Script(injected, { filename: "antigravity-ru-preload.js" });
  const windowsResources = supportedResourceDirectories("win32", "C:\\Users\\tester");
  const linuxResources = supportedResourceDirectories("linux", "/home/tester");
  const macResources = supportedResourceDirectories("darwin", "/Users/tester");
  if (windowsResources.length !== 1 || path.win32.basename(windowsResources[0]) !== "resources") {
    fail("Windows resource-directory resolution is invalid.");
  }
  for (const requiredLinuxPath of ["/opt/antigravity/resources", "/opt/Antigravity/Antigravity-x64/resources", "/usr/share/antigravity/resources", "/home/tester/.local/opt/antigravity/resources"]) {
    if (!linuxResources.includes(requiredLinuxPath)) fail(`Linux resource directory is missing: ${requiredLinuxPath}`);
  }
  for (const requiredMacPath of ["/Applications/Antigravity.app/Contents/Resources", "/Users/tester/Applications/Antigravity.app/Contents/Resources"]) {
    if (!macResources.includes(requiredMacPath)) fail(`macOS resource directory is missing: ${requiredMacPath}`);
  }
  assertResourcesDirectoryName("/opt/antigravity/resources", "linux");
  assertResourcesDirectoryName("/Applications/Antigravity.app/Contents/Resources", "darwin");
  let rejectedWrongMacCase = false;
  try {
    assertResourcesDirectoryName("/Applications/Antigravity.app/Contents/resources", "darwin");
  } catch (error) {
    rejectedWrongMacCase = error.message.includes("Resources");
  }
  if (!rejectedWrongMacCase) fail("macOS resource-directory case validation is invalid.");
  if (dictionary["New Conversation"] !== "Новый диалог" || dictionary["No Project"] !== "Без проекта" || dictionary["Model"] !== "Модель" || dictionary["Agent terminated due to error"] !== "Агент остановлен из-за ошибки") {
    fail(`Required Antigravity ${SUPPORTED_APP_VERSION} UI labels are missing from the dictionary.`);
  }
  const screenshotTranslations = [
    ["Running commands", "Выполняются команды"],
    ["Use Global Settings", "Использовать глобальные настройки"],
    ["Fix with Agent", "Исправить с помощью агента"],
    ["Notice", "Уведомление"],
    ["Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Sonnet 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Search Across Conversations", "Поиск по всем диалогам"],
    ["Gemini 3.6 & 3.7 Flash Deprecation", "Скорое отключение Gemini 3.6 и 3.7 Flash"],
    ["Make sure you are using Gemini 3.8 Flash! We will be turning down Gemini 3.6 Flash and Gemini 3.7 Flash shortly.", "Убедитесь, что вы используете Gemini 3.8 Flash. В ближайшее время Gemini 3.6 Flash и Gemini 3.7 Flash будут отключены."],
    ["Changes to third-party model access", "Изменения в доступе к сторонним моделям"],
    ["Opus 5.5 and Sonnet 5.5 are available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Opus 5.5 и Sonnet 5.5 доступны на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Plan Review Policy", "Политика проверки плана"],
    ["Type / and select plan to have the agent generate a plan.", "Нажмите / и выберите команду plan, чтобы агент составил план."],
    ["Close", "Закрыть"],
    ["Notification Settings", "Настройки уведомлений"],
    ["To modify notification settings, open your operating system's system preferences.", "Для изменения настроек уведомлений откройте параметры операционной системы."],
    ["Open System Settings", "Открыть системные настройки"],
    ["Windows Subsystem for Linux", "Подсистема Windows для Linux"],
    ["Run the app against a Linux environment. Connecting relaunches the app into the selected WSL distro.", "Запуск приложения в среде Linux. При подключении приложение перезапустится в выбранном дистрибутиве WSL."],
    ["Other Customizations", "Другие настройки"],
    ["Remote Control Issue", "Проблема с удаленным управлением"],
    ["Describe the bug you encountered...", "Опишите обнаруженную ошибку..."],
    ["Please describe the issue in detail. The more actionable your feedback, the quicker our team can address your request. Some helpful information includes:", "Подробно опишите проблему. Чем точнее будут сведения, тем быстрее команда сможет ее решить. Полезно указать:"],
    ["The breakdown below shows token usage from customizations like rules, skills, and MCP. If a budget is exceeded, large rules are demoted to path pointers and large customizations are excluded automatically.", "Здесь показан расход токенов на настройки: правила, навыки и MCP. При превышении лимита большие правила заменяются ссылками на файлы, а крупные настройки автоматически исключаются."],
  ];
  for (const [source, expected] of screenshotTranslations) {
    if (dictionary[source] !== expected) fail("Screenshot UI translation is missing for " + JSON.stringify(source) + ".");
  }
  if (dictionary.Fast !== "Быстрая") fail("Fast speed badge translation is missing");
  const preserveModelTerms = ["Economy", "High", "Low", "Medium", "Thinking", "high", "low", "medium", "High capability", "High Capability", "High accuracy", "High intelligence", "Flash", "Flash Lite"];
  for (const term of preserveModelTerms) {
    if (Object.prototype.hasOwnProperty.call(dictionary, term)) fail("A model label should remain in English: " + term + ".");
  }
  const dynamicFixtures = [
    ["Gemini 4 Argon is currently available to Ultra plan subscribers.", "Gemini 4 Argon сейчас доступен пользователям тарифа Ultra."],
    ["Gemini Flash is currently available only to Pro plan subscribers.", "Gemini Flash сейчас доступен только пользователям тарифа Pro."],
    ["Opus 5.5 and Sonnet 5.5 are available to Pro and Ultra plan subscribers.", "Opus 5.5 и Sonnet 5.5 доступны пользователям тарифов Pro и Ultra."],
    ["GPT-OSS will be removed from Antigravity on November 2, 2026.", "Модель GPT-OSS будет удалена из Antigravity 2 ноября 2026 года."],
    ["Gemini Flash will be removed from Antigravity on February 29, 2028.", "Модель Gemini Flash будет удалена из Antigravity 29 февраля 2028 года."],
    ["GPT-OSS will be removed from Antigravity on February 29, 2026.", null],
    ["My note: Gemini 4 Argon is currently available to Ultra plan subscribers.", null],
    ["Gemini 4 Argon is currently available to Ultra plan subscribers. Run this command.", null],
    ["Select model with Ctrl+Shift+M", "Выберите модель сочетанием Ctrl+Shift+M"],
    ["Select model with Cmd+M", "Выберите модель сочетанием Cmd+M"],
    ["Select model with run a command", null],
    ["Opus 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026. Run this command.", null],
    ["My note: Third-party model access will no longer be available on your current plan starting on November 2, 2026.", null],
    ["Third-party model access will no longer be available on your current plan starting on February 31, 2026.", null],
    ["Claude Opus 4.6 (Thinking)", null],
    ["GPT-OSS 120B (Medium)", null],
    ["Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Opus 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Opus 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Sonnet 5.5 is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Sonnet 5.5 теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["GPT-OSS 120B is now available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "GPT-OSS 120B теперь доступен на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Opus 5.5 and Sonnet 5.5 are available on paid Pro and Ultra plans. Third-party model access will no longer be available on your current plan starting on November 2, 2026.", "Opus 5.5 и Sonnet 5.5 теперь доступны на платных тарифах Pro и Ultra. С 2 ноября 2026 года на вашем текущем тарифе больше не будет доступа к сторонним моделям."],
    ["Yes, and always allow", "Да, всегда разрешать"],
    ["Yes, and always allow in this conversation", "Да, всегда разрешать в этом диалоге"],
    ["Да, всегда разрешать in this conversation", "Да, всегда разрешать в этом диалоге"],
    ["Yes, and always allow 'corsairs-harbour.ru' in this project", "Да, всегда разрешать 'corsairs-harbour.ru' в этом проекте"],
    ["Yes, save rule for 'corsairs-harbour.ru' globally", "Да, сохранить правило для 'corsairs-harbour.ru' глобально"],
    ["No (tell the agent what to do instead)", "Нет (указать агенту другой вариант)"],
    ["(tell the agent what to do instead)", "(указать агенту другой вариант)"],
    ["Explored 3 searches, ran 9 commands", "Выполнено поисковых запросов: 3; команд: 9"],
    ["Exploring 2 searches", "Идет поиск: 2 запроса"],
    ["Exploring 2 tasks, running 5 commands", "Выполняется: задач — 2; команд — 5"],
    ["Thought for 16s", "Думал: 16 с."],
    ["Thought for 1m 2s", "Думал: 1 мин. 2 с."],
    ["Checked task Find Yandex Browser executable", "Проверена задача «Поиск исполняемого файла Яндекс Браузера»"],
    ["Find Yandex Browser executable finished", "Поиск исполняемого файла Яндекс Браузера завершен"],
    ["Checked task Check npm global packages", "Проверена задача «Проверка глобальных пакетов npm»"],
    ["Check npm global packages finished", "Проверка глобальных пакетов npm завершена"],
    ["Thinking...", "Думает…"],
    ["Thinking…", "Думает…"],
    ["Thinking", null],
    ["Ran 4 commands", "Выполнено команд: 4"],
    ["Running python -c \"print('two  spaces')\"", "Запуск python -c \"print('two  spaces')\""],
    ["Running pwsh -Command \"Write-Output 'fixture'\"", "Запуск pwsh -Command \"Write-Output 'fixture'\""],
    ["Running git status --short", "Запуск git status --short"],
    ["Running python3.12 -V", "Запуск python3.12 -V"],
    ["Running cmd.exe /c echo fixture", "Запуск cmd.exe /c echo fixture"],
    ["My note: Running python -V", null],
    ["Running pythonic analysis", null],
    ["Searching web", "Поиск в интернете"],
    ["Resets in 1d", "Сброс через 1 д."],
    ["Resets in 57m", "Сброс через 57 мин."],
    ["Resets in 1d 2h", "Сброс через 1 д. 2 ч."],
    ["Resets in <1m", "Сброс менее чем через 1 мин."],
    ["63% left", "Осталось 63%"],
    ["0% left", "Осталось 0%"],
    ["100% left", "Осталось 100%"],
    ["45s left", "Осталось 45 с."],
    ["12m left", "Осталось 12 мин."],
    ["2h left", "Осталось 2 ч."],
    ["2h 15m left", "Осталось 2 ч. 15 мин."],
    ["1d 4h 20m left", "Осталось 1 д. 4 ч. 20 мин."],
    ["2m 1h left", null],
    ["Weekly limit, resets in 1d 4h", "Недельный лимит, сброс через 1 д. 4 ч."],
    ["Daily limit, resets in 5h 12m", "Дневной лимит, сброс через 5 ч. 12 мин."],
    ["5h limit, resets in 2h 54m", "Лимит на 5 часов, сброс через 2 ч. 54 мин."],
    ["24h limit, resets in <1m", "Лимит на 24 ч., сброс менее чем через 1 мин."],
    ["My note: 63% left", null],
    ["You have used some of your weekly limit, it will fully refresh in 4 days, 19 hours.", "Вы использовали часть недельного лимита. Он полностью восстановится через 4 дня, 19 часов."],
    ["You have used some of your weekly limit, it will fully refresh in 1 day, 1 hour.", "Вы использовали часть недельного лимита. Он полностью восстановится через 1 день, 1 час."],
    ["You have used some of your weekly limit, it will fully refresh in 2 days, 3 hours.", "Вы использовали часть недельного лимита. Он полностью восстановится через 2 дня, 3 часа."],
    ["You have used some of your weekly limit, it will fully refresh in 5 days, 11 hours.", "Вы использовали часть недельного лимита. Он полностью восстановится через 5 дней, 11 часов."],
    ["You have used some of your weekly limit, it will fully refresh in 21 days, 22 hours.", "Вы использовали часть недельного лимита. Он полностью восстановится через 21 день, 22 часа."],
    ["You have used some of your weekly limit, it will fully refresh in 1 minute", "Вы использовали часть недельного лимита. Он полностью восстановится через 1 минуту."],
    ["You have used some of your weekly limit, it will fully refresh in 14 minutes and 15 seconds.", "Вы использовали часть недельного лимита. Он полностью восстановится через 14 минут, 15 секунд."],
    ["You have used some of your weekly limit, it will fully refresh in 4 days, 19 hours, 1 minute, and 1 second.", "Вы использовали часть недельного лимита. Он полностью восстановится через 4 дня, 19 часов, 1 минуту, 1 секунду."],
    ["You have used some of your weekly limit, it will fully refresh in 0 minutes.", "Вы использовали часть недельного лимита. Он полностью восстановится через 0 минут."],
    ["You have used some of your weekly limit, it will fully refresh in tomorrow.", null],
    ["You have used some of your weekly limit, it will fully refresh in 1 month.", null],
    ["You have used some of your weekly limit, it will fully refresh in 4 days. Run another command.", null],
    ["My note: You have used some of your weekly limit, it will fully refresh in 4 days, 19 hours.", null],
    ["Вы использовали часть недельного лимита. Он полностью восстановится через 4 дня, 19 часов.", null],
    ["Show 1 breakdown", "Показать детализацию (1)"],
    ["Show 3 breakdowns", "Показать детализацию (3)"],
    ["97 / 20 000 tokens (0.5%)", "97 / 20 000 токенов (0.5%)"],
    ["384 / 20,000 tokens (1.9%)", "384 / 20,000 токенов (1.9%)"],
    ["24 tools enabled", "Инструментов включено: 24"],
    ["1 tool enabled", "Инструментов включено: 1"],
    ["2 tools disabled", "Инструментов отключено: 2"],
    ["I explored 3 searches", null],
    ["pwsh -Command docker context ls", null],
    ["python -m pip show playwright", null],
  ];
  for (const [source, expected] of dynamicFixtures) {
    if (translateDynamicUiText(source) !== expected) {
      fail(`Dynamic UI translation failed for ${JSON.stringify(source)}.`);
    }
  }
  for (const [source, expected] of CATALOG_DESCRIPTIONS) {
    if ([source, source + " More information...", source + "...", source + "…"].some(value => translateCatalogDescription(value) !== expected)) {
      fail("Known catalogue description is not translated: " + source);
    }
    if (translateCatalogDescription("User note: " + source) !== null || translateCatalogDescription(source + "Unknown") !== null) {
      fail("Catalogue translation matched text outside its known prefix boundary: " + source);
    }
    if (CATALOG_DESCRIPTIONS.filter(([other]) => other === source).length !== 1) fail("Duplicate catalogue description prefix: " + source);
  }
  for (const value of ["Unknown MCP server description", "My notes about GitLab SDLC", "Gemini 3.8 Flash Medium", "Cloud Audit Manager (us-central1)", "Antimetal", "Windsor.ai", "GitLab Orbit", "Cloud Run", "ui-extension", "gmail-services-recovery-mail"]) {
    if (translateCatalogDescription(value) !== null) fail("Catalogue translation changed an unknown description or identifier: " + value);
  }
  selfTestPreloadDom(injected);
  const { audit } = require("./scripts/audit-ui-copy.js");
  const reviewedUiCopy = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, "dicts", "ui-copy-fixtures.json"), "utf8"));
  const knownCopySource = reviewedUiCopy.cases.map(item => `({tooltip:${JSON.stringify(item.source)}});`).join("\n");
  if (audit(knownCopySource).missing.length !== 0) fail("Reviewed UI inventory no longer passes the offline audit.");
  const unknownCopy = audit('({tooltip:"A newly added tooltip needing translation"});');
  if (unknownCopy.missing.length !== 1) fail("Offline audit failed to report new untranslated UI copy.");
  const newPropertyCopy = audit('({label:"lowercase new player label",text:"NEW SYSTEM STATUS",children:"Another new interface caption"});');
  if (newPropertyCopy.missing.length !== 3) fail("Offline audit omitted direct labels, text or lowercase copy.");
  if (audit('({tooltip:`New help for ${target}`});').newTemplates.length !== 1) fail("Offline audit failed to report a new variable tooltip.");
  const { collectModelCopy, analyzeModelCopy } = require("./scripts/audit-runtime-ui.js");
  const model = {label:"Gemini 4 Argon",tagTitle:"Unavailable",tagDescription:"Gemini 4 Argon is currently available to Ultra plan subscribers."};
  Object.defineProperty(model,"apiKey",{get(){throw new Error("Runtime audit accessed a credential");}});
  Object.defineProperty(model,"quotaInfo",{get(){throw new Error("Runtime audit accessed account data");}});
  const modelProvider={memoizedProps:{value:{modelOptions:[],groups:[{options:[model]}],effortIndex:new Map(),setSelectedModel(){}}},return:null};
  const unrelated={memoizedProps:{value:{history:"must not be exported"}},return:modelProvider};
  const trigger={"__reactFiber$fixture":unrelated};
  const fakeDocument={querySelectorAll(selector){if(selector==="[data-testid='model-selector-trigger']")return[trigger];if(selector==="[data-testid='nux-card']")return[];throw new Error("Runtime audit scanned an unapproved UI area");}};
  Object.defineProperty(fakeDocument,"body",{get(){throw new Error("Runtime audit accessed the chat DOM");}});
  const collected=collectModelCopy(fakeDocument), serverCopy=analyzeModelCopy(collected);
  if(!collected.providerFound || collected.rows.length!==2 || serverCopy.missing.length || JSON.stringify(serverCopy).includes("must not be exported"))fail("Runtime audit omitted disabled model copy or exported unrelated data.");
  if(analyzeModelCopy({...collected,rows:[{model:"fixture",field:"tagDescription",text:"A new server notice requiring translation"}]}).missing.length!==1)fail("Runtime audit failed to flag unknown server copy.");
  if (!injected.includes('attribute !== "placeholder" && attribute !== "aria-placeholder"') || !injected.includes("if (!isFormField || isBlocked(node, true))")) {
    fail("Form-field localization must translate only fixed placeholders while preserving entered values.");
  }
  if (/[\p{Script=Han}]/u.test(JSON.stringify(dictionary))) {
    fail("Russian dictionary unexpectedly contains Chinese text.");
  }
  const injectedWithoutDictionary = injected.replace(JSON.stringify(dictionary), "{}");
  if (/(fetch\(|XMLHttpRequest|translate\.googleapis|openrouter|ollama)/i.test(injectedWithoutDictionary)) {
    fail("Injected script contains a remote translation route.");
  }
  for (const expected of ["Разрешить действие агента?", "Да, разрешить сейчас", "Нет (указать агенту другой вариант)", "в этом диалоге", "вне проекта"]) {
    if (!injected.includes(expected)) fail(`Permission-dialog translation is missing: ${expected}`);
  }
  const projectMenu = patchProjectContextMenu(CONTEXT_MENU_BRIDGE, dictionary);
  if (patchProjectContextMenu(projectMenu, dictionary) !== projectMenu) fail("Project context menu patch is not idempotent.");
  const menuBridge = new vm.Script(`({\n${projectMenu}\n})`).runInNewContext({
    electron_1: { ipcRenderer: { invoke(channel, items) {
      if (channel !== "window:show-context-menu") fail("Project context menu changed IPC channels.");
      return items;
    } } },
  });
  const menuItems = [
    { id: "copy", label: "Copy Project Name", type: "normal", accelerator: "Ctrl+C" },
    { id: "settings", label: "Project Settings", type: "normal" },
    { id: "reveal", label: "Show in File Explorer", type: "normal", disabled: true },
    { id: "delete", label: "Delete Project", type: "normal" },
    { id: "custom", label: "Delete Project", type: "normal" },
    { type: "separator" },
  ];
  const menuLabels = ["Копировать имя проекта", "Настройки проекта", "Показать в Проводнике", "Удалить проект"];
  const expectedItems = menuItems.map((item, index) => index < menuLabels.length ? { ...item, label: menuLabels[index] } : item);
  if (JSON.stringify(menuBridge.showContextMenu(menuItems)) !== JSON.stringify(expectedItems) ||
      menuItems[2].label !== "Show in File Explorer" || menuBridge.showContextMenu(menuItems.slice(2))[0] !== menuItems[2]) {
    fail("Native project context menu labels changed incorrectly.");
  }
  const menuFixture = "const menu = { items: [] };\nelectron_1.Menu.setApplicationMenu(menu);";
  const menuVersionFixture = { items: [{ label: "Antigravity", submenu: { items: [{ label: "Version 2.38.0" }, { label: "&Version 2.38.0" }, { label: "Version PRIVATE_project" }] } }] };
  let menuApplied = false;
  new vm.Script(patchMenu("const menu = globalThis.fixture;\nelectron_1.Menu.setApplicationMenu(menu);")).runInNewContext({ fixture: menuVersionFixture, electron_1: { Menu: { setApplicationMenu(menu) { if (menu !== menuVersionFixture) throw new Error("Unexpected native menu"); menuApplied = true; } } } });
  const versionLabels = menuVersionFixture.items[0].submenu.items.map(item => item.label);
  if (!menuApplied || versionLabels[0] !== "Версия 2.38.0" || versionLabels[1] !== "Версия 2.38.0 (&V)" || versionLabels[2] !== "Version PRIVATE_project") fail("Native version menu localization failed or changed an unknown label.");
  const twicePatchedMenu = patchMenu(patchMenu(menuFixture));
  if (twicePatchedMenu !== patchMenu(menuFixture)) fail("Menu patch changed on repeated application.");
  if ((twicePatchedMenu.match(/ANTIGRAVITY_RU_MENU_START/g) || []).length !== 1) {
    fail("Menu patch is not idempotent.");
  }
  const trayFixture = "function createTray(actions, onClick) {}\nfunction insertTrayMenuItem(position, options) {}";
  const twicePatchedTray = patchTray(patchTray(trayFixture));
  if (twicePatchedTray !== patchTray(trayFixture)) fail("Tray patch changed on repeated application.");
  if ((twicePatchedTray.match(/ANTIGRAVITY_RU_TRAY_START/g) || []).length !== 2) {
    fail("Tray patch is not idempotent.");
  }
  if (!twicePatchedTray.includes("const antigravityRuTray =")) {
    fail(`Antigravity ${SUPPORTED_APP_VERSION} tray menu was not localized.`);
  }
  const layoutFixture = parseAsarPackingEntries("pack   : \\dist\nunpack : \\node_modules\\native-addon\n");
  if (layoutFixture.get("dist") !== "pack" || layoutFixture.get("node_modules/native-addon") !== "unpack") {
    fail("ASAR external-resource layout parsing is invalid.");
  }
  if (!compactToolOutput("x".repeat(5000)).includes("output truncated")) {
    fail("ASAR diagnostic output is not bounded.");
  }
  const versionFixture = fs.mkdtempSync(path.join(os.tmpdir(), "antigravity-ru-version-test-"));
  try {
    fs.writeFileSync(path.join(versionFixture, "package.json"), JSON.stringify({ version: SUPPORTED_APP_VERSION }), "utf8");
    if (assertSupportedAppVersion(versionFixture) !== SUPPORTED_APP_VERSION) {
      fail("Supported Antigravity version detection is invalid.");
    }
    for (const unsupportedVersion of ["0.0.0", "2.19.1", "2.20.0", "2.21.0", "2.21.1", "2.21.2", "2.22.0", "2.22.1", "2.23.0", "2.23.1", "2.23.2", "2.24.0", "2.24.1", "2.25.0", "2.25.1", "2.26.0", "2.26.1", "2.27.0", "2.28.0"]) {
      fs.writeFileSync(path.join(versionFixture, "package.json"), JSON.stringify({ version: unsupportedVersion }), "utf8");
      let rejected = false;
      try {
        assertSupportedAppVersion(versionFixture);
      } catch (error) {
        rejected = error.message.includes(SUPPORTED_APP_VERSION);
      }
      if (!rejected) fail(`Unsupported Antigravity ${unsupportedVersion} was not rejected.`);
    }
  } finally {
    fs.rmSync(versionFixture, { recursive: true, force: true });
  }
  console.log(`Self-test passed: ${Object.keys(dictionary).length} static entries; no remote translation route.`);
}

function dependencyCheck() {
  asar(["--version"]);
  console.log(`Pinned @electron/asar ${ASAR_VERSION} dependency check passed.`);
}

let auditedUiDictionary;
let auditedUiLowercase;
function explainAuditedUiCopy(value) {
  const normalized = normalizeUiCopy(value);
  if (!auditedUiDictionary) {
    const entries = Object.entries(loadDictionary()).map(([key, translated]) => [normalizeUiCopy(key), translated]);
    auditedUiDictionary = new Map(entries);
    auditedUiLowercase = new Map(entries.map(([key, translated]) => [key.toLowerCase(), translated]));
  }
  const raw = String(value || "").trim();
  for (const [kind, translation] of [
    ["reviewed-literal", reviewedUiLiterals.get(normalized)],
    ["catalog", translateCatalogDescription(normalized)],
    ["dynamic", translateDynamicUiText(raw)],
    ["dictionary", auditedUiDictionary.get(normalized) || auditedUiLowercase.get(normalized.toLowerCase())],
    ["reviewed-template", translatePriorityUiTemplate(raw, true)],
    ["template", translateUiTemplate(raw)],
    ["reviewed-template", translateReviewedTemplate(raw, true)],
    ["i18n-hint", translateI18nHint(raw, true)],
    ["scoped", translateScopedUiText(raw, true, false)],
    ["generic-prefix", translateScopedUiText(raw)],
  ]) if (translation) return { kind, translation };
  return { kind: "missing", translation: null };
}

function translateAuditedUiCopy(value) { return explainAuditedUiCopy(value).translation; }

module.exports = { translateAuditedUiCopy, explainAuditedUiCopy };

if (require.main === module) try {
  if (process.argv.includes("--self-test")) selfTest();
  else if (process.argv.includes("--dependency-check") || process.argv.includes("--npx-self-test")) dependencyCheck();
  else {
    const operation = process.argv.includes("--verify") ? "verify" : process.argv.includes("--inspect") ? "inspect" : process.argv.includes("--restore") ? "restore" : "install";
    if (process.platform === "win32" && require("./compat/bettergravity.js").readBootstrap(resolveResources())) {
      fail("Antigravity " + SUPPORTED_APP_VERSION + " requires the standard application archive. The BetterGravity host was left intact.");
    }
    if (operation === "verify") verifyInstallation();
    else if (operation === "inspect") inspect();
    else if (operation === "restore") restore();
    else install();
  }
} catch (error) {
  console.error(`Localization was not installed: ${error.message}`);
  process.exitCode = 1;
}
