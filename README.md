# Локальный русификатор Google Antigravity 2.40.1 (RU)

[![Проверки на Windows, macOS и Linux](https://github.com/ZuyVladislav/antigravity-ru-localizer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ZuyVladislav/antigravity-ru-localizer/actions/workflows/ci.yml?query=branch%3Amain)
[![Последний выпуск](https://img.shields.io/github/v/release/ZuyVladislav/antigravity-ru-localizer?label=%D0%B2%D1%8B%D0%BF%D1%83%D1%81%D0%BA)](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/latest)
[![Лицензия MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![XERJ Corpus Hub contributor](https://hub.xerj.org/contributors/ZuyVladislav/badge.svg)](https://hub.xerj.org/contributors/ZuyVladislav)

Неофициальный локальный патч интерфейса Google Antigravity для **Windows, macOS (Apple Silicon и Intel) и Linux (x64 и ARM64)**. Работает полностью локально, без онлайн-переводчиков и телеметрии, с автоматическим бэкапом и точным откатом. Не является выпуском Google.

> Русификатор меняет локальный архив интерфейса. [Google предупреждает](https://antigravity.google/docs/faq/), что за изменение среды выполнения Antigravity могут приостановить доступ. Учитывайте этот риск перед установкой.

---

## Быстрая установка одной командой

> Перед установкой или откатом полностью закройте Antigravity (включая значок в трее). Нужен **Node.js 22.12+ (ветка 22.x)**.

### Windows (PowerShell)

**Установка:**

```powershell
irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1 | iex
```

**Откат к оригинальному английскому интерфейсу:**

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action restore
```

**Проверка установленного патча:**

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.ps1))) -Action verify
```

### macOS и Linux (Terminal)

**Установка:**

```bash
curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash
```

**Откат к оригинальному английскому интерфейсу:**

```bash
curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- restore
```

**Проверка или свой путь к `resources`:**

```bash
curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- verify
curl -fsSL https://raw.githubusercontent.com/ZuyVladislav/antigravity-ru-localizer/main/install.sh | bash -s -- install --resources="/absolute/path/to/resources"
```

**Что делает установщик:** скачивает последний выпуск с GitHub Releases, сверяет его контрольную сумму по `SHA256SUMS.txt`, ставит закрепленную зависимость `@electron/asar` через `npm ci --ignore-scripts`, сохраняет бэкап `app.asar.antigravity-ru-original.bak`, применяет перевод и сразу выполняет `--verify`. На macOS дополнительно обновляет и строго проверяет локальную подпись `codesign`.

---

## Что переводится и чем отличается этот проект

- **Полностью локально и прозрачно** — патчер не ходит в сеть, не отправляет переписку, ключи, код или лимиты на сторонние сервисы; все релизные архивы содержат только читаемые исходники с проверкой `SHA256SUMS.txt`.
- **Уровни рассуждения в меню моделей**. Видимые подписи `Low`, `Medium`, `High` и `Extra High` переведены. Имена моделей и технические идентификаторы сохраняются. Статус выполнения `Thinking` переводится как «Думает». Режим модели с этим именем сохраняет оригинальную подпись.
- **Защита текста пользователя**. Русификатор сохраняет переписку, рассуждения агента, код, команды, вывод инструментов и исходные инструкции навыков.
- **Безопасная работа с `app.asar` и точный откат** — перед заменой сохраняется `app.asar.antigravity-ru-original.bak`. Если рядом есть `app.asar.unpacked`, скрипт сверяет схему распакованных файлов и останавливается до замены при любом несовпадении. При несовпадении версии Antigravity патчер останавливается сам.
- **Проверки на трех ОС** — на Windows, macOS и Linux в CI запускаются одинаковые тесты словаря и структуры; на Linux и macOS прогоняется полный цикл `install → verify → restore` (включая `codesign --deep --strict` на macOS).
- **Дополнения:**
  - Отдельный плагин подсказок по `Tab` находится в [папке tab](tab/README.md) и устанавливается независимо от русификатора через BetterGravity.
  - Правило [русского языка для новых видимых рассуждений](examples/russian-visible-reasoning.md) включается отдельно (не переводит старый текст и не меняет правило автоматически).

---

## Что нового в `v2.40.1-r2`

Добавлены три подсказки моделей. Переведено описание быстрого выполнения задач и пояснения о передаче обычных шагов от Neon и Carbon модели Hydrogen.

Это архивное издание для Antigravity **2.40.1**. Скачайте ZIP или TAR.GZ на [странице этого выпуска](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.40.1-r2) и следуйте инструкции по ручной установке. Команда быстрой установки относится к последнему выпуску. Некоторые строки могут оставаться на английском.

## Что нового в `v2.40.1-r1`

Расширен перевод разрешений, подтверждения действий и настроек доступа приложений к компьютеру. В словарь добавлено 110 строк по сравнению с 2.40.0.

## Что нового в `v2.40.0-r1`

Переведены настройки ссылок, подписи групповых чатов, данные об участниках и запрос доступа к репозиторию GitHub.

## Что нового в `v2.39.0-r1`

Выпуск `v2.39.0-r1` рассчитан на стандартный Antigravity **2.39.0**. Обновлен словарь UI под сборку 2.39.0 (`ui-copy-2.39.0.json`, 5 970 записей в статическом словаре) при сохранении перевода командного меню, настроек, каталога, встроенного браузера и уведомлений.

Меню моделей, подсказки при наведении и меню «+» проверены на отдельной копии Windows. Для подписей, которые приходят с сервера, в проверке использованы известные формулировки. Полнота перевода новых серверных уведомлений зависит от их текста.

## Что нового в `v2.35.2-r2`

Выпуск `v2.35.2-r2` рассчитан на стандартный Antigravity **2.35.2**. В меню «+» переведены названия и описания шести встроенных команд и 80 навыков плагинов Chrome DevTools, Cloudflare, Context7, Dart и Flutter, Figma и Sentry. Например, `grill-me` отображается как «Уточнить задачу», а `teamwork` как «Команда агентов». Навыки появляются в меню, когда установлен соответствующий плагин. Для поиска и вызова по имени используйте исходную команду.

В r2 также входит перевод подписи выбора модели из r1. Переход с r1 и восстановление исходных файлов проверены на копии Windows.

Установку, повторное применение и точный откат проверили на копии Windows. В архивах находятся исходники русификатора. Antigravity устанавливается отдельно.

Системные подсказки моделей проверяются отдельно во всех доступных окнах приложения, включая HTTPS-окна. В предыдущих выпусках также добавлены русские описания 17 известных навыков. Это отображаемые краткие описания в каталоге: идентификаторы, файлы и исходные инструкции навыков не меняются. Анимированные подписи и числовые коды завершения покрыты отдельными проверками.

Отображение новых строк и шаблонов проверяется на отдельной скрытой копии Electron с тестовыми данными. Для проверки серверных описаний и входа в аккаунт нужны отдельные тесты. Нативные уведомления с генерируемым резюме агента остаются вне области DOM-перевода. Аудиты читают только статический код либо системные метаданные уже загруженных моделей и карточек. Они не запускают приложение, не открывают меню и не читают переписку, введенные значения, ключи или сведения о лимитах. Отсутствие загруженных данных означает неполное покрытие.

Обновление Antigravity заменяет `app.asar` и сбрасывает русификацию. После обновления используйте выпуск русификатора для новой версии приложения и повторите установку; старый патчер остановится при несовпадении версий. Для этой версии русификатора нужна стандартная установка Antigravity.

---

## Ручная офлайн-установка из архива

Если вы предпочитаете не запускать скрипты через `irm`/`curl`, скачайте архив нужного выпуска на странице [Releases](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases), сверьте `SHA256SUMS.txt` и распакуйте его локально.

### Подготовка

Нужен Node.js **22.12+ из ветки 22.x**. Зависимость `@electron/asar` зафиксирована в `package-lock.json`; автоматическое скачивание через `npx -y` не используется.

В корневой папке пакета один раз выполните:

```bash
npm ci
npm test
```

`npm ci` устанавливает ровно версии из lock-файла и не запускает сценарии зависимостей. Если проверка не проходит, не применяйте патч к Antigravity.

После установки создается `install-manifest.json`, который игнорируется Git. Для автоматизированной проверки его можно направить в отдельный абсолютный путь через переменную `ANTIGRAVITY_RU_MANIFEST_PATH`.

### Windows

Стандартная установка находится в `C:\Users\<имя>\AppData\Local\Programs\antigravity\resources`.

```powershell
node localize-antigravity-ru.js --inspect
node localize-antigravity-ru.js
node localize-antigravity-ru.js --verify
```

Или через локальный установщик (работает офлайн из распакованной папки):

```powershell
.\install.ps1 -Action inspect
.\install.ps1
.\install.ps1 -Action restore
```

Откат напрямую:

```powershell
node localize-antigravity-ru.js --restore
```

### Linux

Официальные сборки x64 и ARM64 поддерживаются одинаково: русификатор изменяет JavaScript-архив приложения и не зависит от архитектуры процессора. Удобный установщик сам проверяет Node.js, при необходимости выполняет `npm ci --ignore-scripts`, находит приложение, не позволяет менять файлы запущенной Antigravity и после установки выполняет полную проверку:

```bash
chmod +x scripts/install-linux.sh scripts/install-unix.sh
./scripts/install-linux.sh inspect
./scripts/install-linux.sh install
```

Проверка и откат:

```bash
./scripts/install-linux.sh verify
./scripts/install-linux.sh restore
```

Для системной установки установщик сам вызывает `sudo` только для патчера. Зависимости всегда устанавливаются заранее от имени обычного пользователя.

Поддержаны официальные DEB/RPM-пакеты, распакованный tarball и пользовательские установки. Скрипт автоматически ищет `app.asar` в:

```text
/opt/antigravity/resources
/opt/Antigravity/resources
/opt/Antigravity/Antigravity-x64/resources
/opt/Antigravity/Antigravity-arm64/resources
/usr/share/antigravity/resources
/usr/lib/antigravity/resources
/usr/lib64/antigravity/resources
~/.local/opt/antigravity/resources
~/.local/opt/Antigravity/resources
~/.local/share/antigravity/resources
~/.local/share/Antigravity/resources
~/Applications/antigravity/resources
~/Applications/Antigravity/resources
```

Если Antigravity распакован в другую директорию, явно передайте абсолютный путь ровно к папке `resources`:

```bash
./scripts/install-linux.sh inspect --resources="$HOME/Applications/Antigravity/resources"
./scripts/install-linux.sh install --resources="$HOME/Applications/Antigravity/resources"
```

AppImage не изменяется в работающем смонтированном образе. Распакуйте его в постоянную директорию либо используйте tarball-установку, затем укажите папку `resources`.

### macOS

Поддерживаются Apple Silicon и Intel начиная с macOS 12 — код русификатора одинаков для обеих архитектур. Поддерживается самостоятельное приложение `Antigravity.app`, а не отдельная Antigravity IDE с распакованной структурой файлов. Скрипт ищет:

```text
/Applications/Antigravity.app/Contents/Resources
~/Applications/Antigravity.app/Contents/Resources
```

Закройте Antigravity, сделайте установщики исполняемыми и запустите:

```bash
chmod +x scripts/install-macos.command scripts/install-unix.sh
./scripts/install-macos.command inspect
./scripts/install-macos.command install
```

Проверка и откат:

```bash
./scripts/install-macos.command verify
./scripts/install-macos.command restore
```

Если приложение находится в `/Applications`, установщик сам запросит права администратора для изменения этой копии. Явный путь с правильным для macOS регистром также поддержан:

```bash
./scripts/install-macos.command install --resources=/Applications/Antigravity.app/Contents/Resources
```

После установки и отката скрипт автоматически применяет локальную ad-hoc подпись через системный `codesign`, сохраняет доступные метаданные предыдущей подписи и проверяет всю структуру приложения командами `--deep --strict`. Она заменяет подпись Google только у измененной локальной копии приложения; следующая официальная установка или обновление вернет исходный `app.asar`.

Ручные команды для диагностики остаются доступны на обеих системах:

```bash
node localize-antigravity-ru.js --resources=/absolute/path/to/resources --inspect
node localize-antigravity-ru.js --resources=/absolute/path/to/resources --verify
```

---

## Проверки и происхождение словаря

CI запускает одинаковые проверки словаря и структуры на Windows, Linux и macOS. На Linux и macOS дополнительно создается синтетическая Electron-установка, после чего проверяется полный цикл `install → verify → restore`; в macOS в этот цикл входит локальная подпись и ее строгая проверка. Реальный интерфейс все равно нужно визуально проверить на целевой машине после запуска приложения.

Основа словаря получена из статических блоков `DICT` MIT-проекта `j46871417-ui/Antigravity-Localizer` (commit `8a6954cd1852397e893e9e60f08dea3f1f92fb35`). Дополнительные переводы настроек и динамические шаблоны написаны локально. Правила и функции онлайн-перевода стороннего проекта не используются. Публичный пакет не содержит исходников, словарей или ресурсов других русификаторов; происхождение и границы сторонних материалов описаны в `PROVENANCE.md` и `THIRD_PARTY_NOTICES.md`. Точки встраивания отдельно проверяются для Antigravity 2.35.2.

Для пересборки словаря укажите оба файла-источника явно:

```powershell
node build-static-dictionary.js <путь-к-dom_translator.js> <путь-к-i18n-ru.js>
```
