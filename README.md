# Локальный русификатор Google Antigravity (архив, RU)

> **Важное обновление (декабрь 2026):** в **Google Antigravity 2.43.1+** появилась **официальная встроенная поддержка русского языка** (`Настройки → Внешний вид → Язык` / `antigravity.google/i18n`, встроенный каталог `i18n/ru.json` — **7 462 переведённых ключа из 7 577**).
>
> На актуальных версиях **ставить этот патч не нужно**: он может конфликтовать с нативной локализацией (вызывать двойной перевод в уведомлениях и ошибках), а изменение `app.asar` несёт лишний риск блокировки со стороны Google. Если патч уже был установлен, выполните откат (`-Action restore` в PowerShell или `bash -s -- restore` на macOS/Linux).
>
> Репозиторий сохранён как архив для старых версий (`<= 2.43.0`) и для тех, кому интересна история локализации пунктов вне нативного `i18n` (описания встроенных slash-команд в меню `/` и часть строк оболочки Electron).

[![Проверки на Windows, macOS и Linux](https://github.com/ZuyVladislav/antigravity-ru-localizer/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ZuyVladislav/antigravity-ru-localizer/actions/workflows/ci.yml?query=branch%3Amain)
[![Последний выпуск](https://img.shields.io/github/v/release/ZuyVladislav/antigravity-ru-localizer?label=%D0%B2%D1%8B%D0%BF%D1%83%D1%81%D0%BA)](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/latest)
[![Лицензия MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![XERJ Corpus Hub contributor](https://hub.xerj.org/contributors/ZuyVladislav/badge.svg)](https://hub.xerj.org/contributors/ZuyVladislav)

Неофициальный локальный патч интерфейса Google Antigravity для **Windows, macOS (Apple Silicon и Intel) и Linux (x64 и ARM64)**. Работает полностью локально, без онлайн-переводчиков и телеметрии, с автоматическим бэкапом и точным откатом. Не является выпуском Google.

> Русификатор меняет локальный архив интерфейса. [Google предупреждает](https://antigravity.google/docs/faq/), что за изменение среды выполнения Antigravity могут приостановить доступ. Учитывайте этот риск перед установкой.

---

[Скачать последнюю версию](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/latest) · [Архив и история изменений](#история-выпусков) · [Установка из архива](#ручная-офлайн-установка-из-архива)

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

Установщик скачивает последний выпуск с GitHub Releases и сверяет контрольную сумму по `SHA256SUMS.txt`. Затем он устанавливает закрепленную версию `@electron/asar` через `npm ci --ignore-scripts`, создает резервную копию `app.asar.antigravity-ru-original.bak`, применяет перевод и выполняет `--verify`. На macOS установщик также обновляет локальную подпись и проверяет ее через `codesign`.

---

## Что переводится и чем отличается этот проект

- **Полностью локально и прозрачно** — патчер не ходит в сеть, не отправляет переписку, ключи, код или лимиты на сторонние сервисы; все релизные архивы содержат только читаемые исходники с проверкой `SHA256SUMS.txt`.
- **Уровни рассуждения в меню моделей**. Видимые подписи `Low`, `Medium`, `High` и `Extra High` переведены. Имена моделей и технические идентификаторы сохраняются. Статус выполнения `Thinking` переводится как «Думает». Режим модели с этим именем сохраняет оригинальную подпись.
- **Защита текста пользователя**. Русификатор сохраняет переписку, рассуждения агента, код, команды, вывод инструментов и исходные инструкции навыков.
- **Безопасная работа с `app.asar` и точный откат** — перед заменой сохраняется `app.asar.antigravity-ru-original.bak`. Если рядом есть `app.asar.unpacked`, скрипт сверяет схему распакованных файлов и останавливается до замены при любом несовпадении. При несовпадении версии Antigravity патчер останавливается сам.
- **Проверки на трех ОС**. На Windows, macOS и Linux запускаются одинаковые тесты словаря и структуры. На Linux и macOS тест устанавливает перевод, сверяет результат и восстанавливает исходные файлы. На macOS также запускается `codesign --deep --strict`.
- **Дополнения:**
  - Отдельный плагин подсказок по `Tab` находится в [папке tab](tab/README.md) и устанавливается независимо от русификатора через BetterGravity.
  - Правило [русского языка для новых видимых рассуждений](examples/russian-visible-reasoning.md) включается отдельно (не переводит старый текст и не меняет правило автоматически).

---

## Что нового в `v2.43.1-r4`

Доработан перевод выпадающего меню slash-команд (`/`) и панели использования лимитов для Antigravity **2.43.1**.

- В выпадающем меню `/` (`dicts/command-menu-2.43.1.json`) переведены новые системные команды (`/goal`, `/compact`, `/schedule`) и все 14 встроенных системных навыков, включая `/swarm` (`Рой агентов`), `/theme`, `/plugin`, `/automation`, `/memory`, `/run-workflow`, `/generative_ui`, `/mcp-app-development` и др., а также их всплывающие подсказки при наведении на плашку команды.
- В панели «Использование» и таймерах переведены остатки квоты в процентах (`63% left` -> «Осталось 63%»), составные подписи сброса (`Weekly limit, resets in 1d 4h`, `5h limit, resets in 2h 54m`) и обратный отсчет таймеров (`2h 15m left` -> «Осталось 2 ч. 15 мин.»).

На отдельной копии Antigravity 2.43.1 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.43.1-r3`

Исправлен перевод составных уведомлений о лимитах модели и перерасходе AI-кредитов для Antigravity **2.43.1**.

- Переведены составные баннеры исчерпания квоты, где дата обновления квоты склеена с предложением о перерасходе или покупке кредитов (`Your plan's baseline quota will refresh on … To continue using this model now, enable AI Credit overages.`, 5-часовой лимит + перерасход, нехватка AI-кредитов + базовая квота).

На отдельной копии Antigravity 2.43.1 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.43.1-r2`

Доработан перевод всплывающих подсказок встроенных slash-команд и панели действий под сообщениями пользователя для Antigravity **2.43.1**.

- Переведены всплывающие подсказки при наведении на плашки всех 9 встроенных slash-команд (`/boost`, `/browser`, `/plan`, `/grill-me`, `/teamwork`, `/learn`, `/compact`, `/schedule`, `/goal`), включая `Invoke the Boost multi-agent orchestrator for complex tasks.`.
- В нижней панели под сообщениями пользователя (`user-message-actions`) переведены относительные метки времени (`just now`, `1m ago`, `3h ago` -> «только что», «1 мин. назад», «3 ч. назад») и подписи кнопок копирования и отката (`Копировать`, `Скопировано`, `Отменить до этого момента` и причины блокировки отката) без вмешательства в сам текст сообщений пользователя.

На отдельной копии Antigravity 2.43.1 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.43.1-r1`

Русификатор для настольного Antigravity **2.43.1** с расширенным переводом скрытых подсказок.

- Добавлен словарь `dicts/i18n-hints-2.43.1.json` и движок `scripts/i18n-hints.js` с шаблонами и русскими формами склонения.
- Переведены атрибуты `data-tooltip` (кнопки PDF-вьювера) и `aria-description`, нативные контекстные меню проектов, ссылок и встроенного браузера, а также уведомления и диалоги новых модулей.
- Добавлены автотест `scripts/test-i18n-hints.js` и оффлайн-аудит `scripts/audit-i18n.js`.

На отдельной копии Antigravity 2.43.1 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.43.0-r1`

Русификатор для настольного Antigravity **2.43.0** с расширенным переводом скрытых подсказок.

- Добавлен словарь `dicts/i18n-hints-2.43.0.json` и движок `scripts/i18n-hints.js` с шаблонами и русскими формами склонения.
- Переведены атрибуты `data-tooltip` (кнопки PDF-вьювера) и `aria-description`, нативные контекстные меню проектов, ссылок и встроенного браузера, а также уведомления и диалоги новых модулей.
- Добавлены автотест `scripts/test-i18n-hints.js` и оффлайн-аудит `scripts/audit-i18n.js`.

На отдельной копии Antigravity 2.43.0 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.42.0-r2`

Доработан перевод очереди сообщений и нижней панели действий под ответами агента для Antigravity **2.42.0**.

- В очереди сообщений переведена системная заглушка `Empty message` («Пустое сообщение») при отправке вложений без текста, счетчик комментариев и подписи действий строк очереди (`Отправить сейчас`, `Изменить`, `Удалить`, `Изменить порядок`, `Отменить отправку сообщения`). Текст сообщений пользователя и черновиков по-прежнему сохраняется без изменений.
- В нижней панели под ответами агента (`cascade-system-message-toolbar`) переведены относительные метки времени (`just now`, `3m ago` и т.д. -> «только что», «3 мин. назад») и подписи системных кнопок панели (`Копировать`, `Скопировано`, `Хороший ответ`, `Плохой ответ`, `Разветвить диалог` и др.).

На отдельной копии Antigravity 2.42.0 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.42.0-r1`

Русификатор для настольного Antigravity **2.42.0** с расширенным переводом скрытых подсказок.

- Добавлен словарь `dicts/i18n-hints-2.42.0.json` и движок `scripts/i18n-hints.js` с шаблонами и русскими формами склонения.
- Переведены атрибуты `data-tooltip` (кнопки PDF-вьювера) и `aria-description`, нативные контекстные меню проектов, ссылок и встроенного браузера, а также уведомления и диалоги новых модулей.
- Добавлены автотест `scripts/test-i18n-hints.js` и оффлайн-аудит `scripts/audit-i18n.js`.

На отдельной копии Antigravity 2.42.0 в Windows проверены установка, повторное применение и точный откат.

## Что нового в `v2.41.1-r2`

Пока агент занят, над полем ввода теперь видны «Сообщения в очереди» и подсказка «Отправка после текущей задачи». Переведены статус ожидания и подписи кнопок сворачивания и раскрытия очереди. Текст сообщений и черновиков сохраняется без изменений.

Исправлена повторная установка при наличии распакованных каталогов. На отдельной копии Antigravity 2.41.1 в Windows проверены установка с нуля, переход с r1, повторное применение и восстановление исходных файлов.

## Что нового в `v2.41.1-r1`

Русификатор для настольного Antigravity **2.41.1**.

- Переведены подсказки моделей, включая Gemini 4 Hydrogen, Neon и Carbon.
- В индикаторе контекста переведены проценты, свободное место, подсказка о сжатии и время сброса лимита.
- Обновлен перевод выбора профиля Chrome, уведомлений об импорте файлов cookie и разрешений браузера.

В архиве только русификатор, исходный код, документация и проверки. Для установки нужен Antigravity 2.41.1 и Node.js 22.12 или новее из ветки 22.x. Перед установкой закройте приложение полностью.

## История выпусков

Выберите версию Antigravity, которая установлена на компьютере. Если для нее есть несколько редакций, начните с верхней строки этой версии. Номер после ^r^ обозначает редакцию русификатора.

По ссылке в первом столбце откроются описание, архивы и контрольные суммы. Для старой версии скачайте архив из раздела **Assets** и следуйте инструкции внутри него. [Быстрая установка](#быстрая-установка-одной-командой) использует [последний выпуск](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/latest).

Выпуски отсортированы по версии приложения. Некоторые архивы восстановлены позже, поэтому даты публикации на GitHub могут идти в другом порядке.

| Русификатор | Что изменилось |
| --- | --- |
| [v2.43.1-r4](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.43.1-r4) | Перевод меню `/` для `/swarm`, `/goal`, `/compact`, `/schedule` и 14 встроенных навыков, а также остатков квоты (`63% left` -> «Осталось 63%») и таймеров. |
| [v2.43.1-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.43.1-r3) | Перевод составных уведомлений об исчерпании квоты модели с предложением включить перерасход AI-кредитов (`enable AI Credit overages`) или докупить кредиты. |
| [v2.43.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.43.1-r2) | Перевод всплывающих подсказок всех 9 встроенных slash-команд (`/boost`, `/plan`, `/goal` и др.), а также меток времени (`1m ago` -> «1 мин. назад») и кнопок под сообщениями пользователя. |
| [v2.43.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.43.1-r1) | Расширенный перевод скрытых подсказок (словарь i18n-hints), подсказки PDF (data-tooltip), нативные контекстные меню и модули 2.43.1. |
| [v2.43.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.43.0-r1) | Расширенный перевод скрытых подсказок (словарь i18n-hints), подсказки PDF (data-tooltip), нативные контекстные меню и модули 2.43.0. |
| [v2.42.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.42.0-r2) | Перевод заглушки «Пустое сообщение» и кнопок строк очереди, а также меток времени и кнопок панели под ответами агента. |
| [v2.42.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.42.0-r1) | Расширенный перевод скрытых подсказок (словарь i18n-hints), подсказки PDF (data-tooltip), нативные контекстные меню и модули 2.42.0. |
| [v2.41.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.41.1-r2) | Перевод очереди сообщений, статуса ожидания и кнопок. Исправлена повторная установка. |
| [v2.41.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.41.1-r1) | Подсказки моделей, индикатор контекста, время сброса лимитов, выбор профиля Chrome и импорт cookie. |
| [v2.40.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.40.1-r2) | Добавлены три подсказки моделей. Переведено описание быстрого выполнения задач и пояснения о передаче обычных шагов от Neon и Carbon модели Hydrogen. |
| [v2.40.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.40.1-r1) | Расширен перевод разрешений, подтверждения действий и настроек доступа приложений к компьютеру. В словарь добавлено 110 строк по сравнению с 2.40.0. |
| [v2.40.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.40.0-r1) | Переведены настройки ссылок, подписи групповых чатов, данные об участниках и запрос доступа к репозиторию GitHub. |
| [v2.39.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.39.0-r1) | Расширен перевод выбора тарифов, запросов доступа, предупреждений о важных действиях и элементов встроенного браузера. |
| [v2.38.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.38.0-r1) | Обновлены каталог, меню команд и проверка структуры интерфейса для 2.38.0. Сохранены переводы диалогов и настроек из 2.37.0. |
| [v2.37.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.37.0-r1) | Переведены команды для ссылок на обсуждения, цитат, реакций и настройки удаленной автоматизации из чата. |
| [v2.36.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.36.0-r1) | Добавлены подсказки моделей, выбор среды запуска, настройки переменных окружения и меню проекта. Исправлен перевод отдельных слов в тексте диалога. |
| [v2.35.2-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.35.2-r3) | Переведены подсказки моделей, уровни рассуждений, предупреждение о снятии модели с поддержки, описание команды /btw и приветствия. |
| [v2.35.2-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.35.2-r2) | В меню «+» переведены шесть встроенных команд и описания 80 навыков плагинов. Команды по-прежнему можно вызывать по исходным именам. |
| [v2.35.2-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.35.2-r1) | Исправлена подпись выбора модели. |
| [v2.35.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.35.1-r1) | Словарь и проверка структуры интерфейса адаптированы к 2.35.1. Сохранены переводы из 2.35.0. |
| [v2.35.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.35.0-r1) | Обновлены настройки, рабочие пространства, встроенный браузер и уведомления. |
| [v2.34.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.34.0-r1) | Обновлен перевод настроек, встроенного браузера и уведомлений для 2.34.0. |
| [v2.33.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.33.0-r1) | Добавлены 86 строк и 16 шаблонов для настроек браузера, голосового ввода, клавиш и наборов дополнений. |

<details>
<summary>Выпуски для Antigravity от 2.17.0 до 2.32.1</summary>

| Русификатор | Что изменилось |
| --- | --- |
| [v2.32.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.32.1-r2) | Переведены 107 вариантов сводок о работе с файлами, артефактами и командами. |
| [v2.32.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.32.1-r1) | Обновлена поддержка 2.32.1. Сохранены полные описания плагинов и подсказки оркестратора. |
| [v2.32.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.32.0-r1) | Расширен перевод настроек SSH, разрешений macOS и управления агентами. В словаре 5 968 записей. |
| [v2.31.2-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.31.2-r3) | Добавлены полные описания 41 карточки каталога, в том числе сервисов Google. |
| [v2.31.2-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.31.2-r2) | Добавлены 545 записей. В словаре 5 883 перевода. |
| [v2.31.2-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.31.2-r1) | Подготовлен словарь из 5 338 записей для интерфейса 2.31.2. |
| [v2.31.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.31.0-r1) | Системные подписи и уведомления адаптированы к интерфейсу 2.31.0. |
| [v2.30.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.30.0-r1) | Поддержка 2.30.0 с переводом системных подписей и уведомлений. |
| [v2.29.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.29.0-r1) | Добавлен отдельный плагин Tab и поддержка Antigravity 2.29.0. |
| [v2.28.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.28.0-r1) | Обновлены системные подписи и шаблоны уведомлений. Сохранены исходные названия моделей и режимов. |
| [v2.26.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.26.0-r1) | Добавлены 46 переводов для связанных приложений, аккаунтов, авторизации, тем, уведомлений и настроек MCP. |
| [v2.25.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.25.0-r2) | Исправлены подписи этапов выполнения и размышления агента. |
| [v2.25.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.25.0-r1) | Добавлены 63 перевода для уведомлений, авторизации, голосового ввода и Google Drive. |
| [v2.24.0-r4](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.24.0-r4) | Переведены короткие названия операций и подсказки. Ограничена обработка текста рассуждений. |
| [v2.24.0-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.24.0-r3) | Подсказки при наведении на заголовки инструментов переведены в тех же областях интерфейса, что и сами заголовки. |
| [v2.24.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.24.0-r2) | Добавлены 29 переводов, в том числе для облачных плагинов и телеметрии диалогов. |
| [v2.24.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.24.0-r1) | Добавлен перевод облачных функций Antigravity 2.24.0. |
| [v2.23.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.1-r1) | Добавлены 20 переводов, в том числе для медиаплеера и статусов субагентов. |
| [v2.23.0-r5](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.0-r5) | Добавлена отдельная проверка серверных уведомлений. Переведены подсказки о доступности моделей. |
| [v2.23.0-r4](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.0-r4) | После проверки уведомлений и подсказок добавлены 100 переводов. |
| [v2.23.0-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.0-r3) | Добавлен общий шаблон для уведомлений о доступе к разным моделям. |
| [v2.23.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.0-r2) | Исправлены две пропущенные подписи уведомлений в списке моделей. |
| [v2.23.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.23.0-r1) | Поддержка 2.23.0 и перевод команды применения глобальных настроек. |
| [v2.22.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.22.0-r2) | Исправлены статусы выполняемых команд. |
| [v2.22.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.22.0-r1) | Добавлена поддержка Antigravity 2.22.0 на Windows, Linux и macOS. |
| [v2.21.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.21.1-r2) | Исправлен перевод таймера сброса недельного лимита. |
| [v2.21.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.21.1-r1) | Добавлена совместимость с Antigravity 2.21.1. |
| [v2.21.0-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.21.0-r2) | Добавлены 129 переводов для поиска, вкладок, плагинов, автоматизаций и настроек. |
| [v2.21.0-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.21.0-r1) | Обновлена поддержка 2.21.0 с сохранением штатной обработки прикрепленных файлов. |
| [v2.19.1-r5](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.19.1-r5) | Исправлено зависание интерфейса при повторной обработке уже переведенных подписей. |
| [v2.19.1-r4](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.19.1-r4) | Переведены статусы задач и команд, время размышления и индикатор работы агента. |
| [v2.19.1-r3](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.19.1-r3) | Добавлены русские описания 92 карточек каталога MCP. |
| [v2.19.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.19.1-r2) | Дополнены переводы настроек, уведомлений о моделях и проверки плана. |
| [v2.19.1-r1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.19.1-r1) | Исправлены подписи разрешений, этапов работы агента и времени сброса лимитов. |
| [v2.18.1-r2](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.18.1-r2) | Добавлены отдельные установщики для Linux и macOS. |
| [v2.18.1](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.18.1) | Добавлена строгая проверка версии приложения перед установкой. |
| [v2.17.0](https://github.com/ZuyVladislav/antigravity-ru-localizer/releases/tag/v2.17.0) | Первый публичный выпуск локального русификатора. |

</details>

### Проверки и обновление приложения

Установку, повторное применение и точный откат проверили на копии Windows. В архивах находятся исходники русификатора. Antigravity устанавливается отдельно.

Системные подсказки моделей проверяются отдельно во всех доступных окнах приложения, включая HTTPS-окна. В предыдущих выпусках также добавлены русские описания 17 известных навыков. Это отображаемые краткие описания в каталоге: идентификаторы, файлы и исходные инструкции навыков не меняются. Анимированные подписи и числовые коды завершения покрыты отдельными проверками.

Отображение новых строк и шаблонов проверяется на отдельной скрытой копии Electron с тестовыми данными. Для проверки серверных описаний и входа в аккаунт нужны отдельные тесты. Нативные уведомления с генерируемым резюме агента остаются вне области DOM-перевода. Аудиты читают только статический код либо системные метаданные уже загруженных моделей и карточек. Они не запускают приложение, не открывают меню и не читают переписку, введенные значения, ключи или сведения о лимитах. Отсутствие загруженных данных означает неполное покрытие.

При обновлении Antigravity заменяет `app.asar` и сбрасывает перевод. После обновления выберите русификатор для новой версии приложения и установите его заново. При несовпадении версий установщик остановится.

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
