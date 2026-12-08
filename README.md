<div align="center">
  <img src="docs/logo.png" width="88" height="88" alt="Лист" />
  <h1>Лист</h1>
  <p>
    <strong>Спокойный просмотрщик и WYSIWYG-редактор Markdown в духе Word.</strong><br/>
    Редактируете кнопками прямо на бумажном листе — на диске всегда остаётся чистый GitHub Flavored Markdown.
  </p>

  <p>
    <a href="https://github.com/GameCharge/MD_Editor_List/releases/latest">
      <img src="https://img.shields.io/badge/скачать-v1.0.0%20Windows%20x64-1B4965?style=for-the-badge" alt="Скачать Лист для Windows" />
    </a>
    <a href="https://github.com/GameCharge/MD_Editor_List/actions/workflows/ci.yml">
      <img src="https://img.shields.io/github/actions/workflow/status/GameCharge/MD_Editor_List/ci.yml?branch=main&style=for-the-badge&label=CI" alt="CI" />
    </a>
    <a href="LICENSE">
      <img src="https://img.shields.io/badge/license-MIT-2F574D?style=for-the-badge" alt="MIT License" />
    </a>
  </p>

  <p>
    <a href="#возможности">Возможности</a> &nbsp;•&nbsp;
    <a href="#скриншоты">Скриншоты</a> &nbsp;•&nbsp;
    <a href="#установка-windows">Установка</a> &nbsp;•&nbsp;
    <a href="#горячие-клавиши">Клавиши</a> &nbsp;•&nbsp;
    <a href="#сборка-из-исходников">Сборка</a>
  </p>

  <br/>
  <img src="docs/screenshots/editor-light.png" alt="Лист — светлая тема редактора Markdown" width="100%" />
</div>

---

## Зачем нужен «Лист»

В разработке `.md`-файлов становится всё больше: `README`, спецификации, заметки встреч, документация. Читать сырые звёздочки и править ASCII-таблицы руками неудобно — **Лист** открывает Markdown как аккуратный печатный документ, позволяет форматировать его привычной панелью (как в Microsoft Word), сохраняет обратно в чистый `.md` для Git и в один клик выгружает в **Word (`.docx`)**, **HTML** или **PDF**.

Работает полностью локально и без интернета — все шрифты с полной кириллицей (`Literata`, `IBM Plex Sans`, `JetBrains Mono`), KaTeX и Mermaid встроены в приложение.

---

## Возможности

| Категория | Что умеет |
| :--- | :--- |
| **Редактор как Word** | Лента форматирования (`H1–H4`, жирный, курсив, подчёркнутый, зачёркнутый, код, цвет текста, маркер, верхний/нижний индекс, выравнивание, списки, кликабельные чек-листы), всплывающая панель при выделении, русская автотипографика (`«ёлочки»`, `—`, `…`) |
| **Быстрая вставка `/`** | Наберите `/` в начале строки — быстрое меню с поиском на русском и английском (заголовки, таблицы, выноски, формулы, код, схемы, изображения) |
| **4 режима работы** | **Документ** (`Ctrl+1`), **Разделённый** с синхронизацией (`Ctrl+2`), **Исходник** (`Ctrl+3`, `Стр. / Стб.`, `Перенос / Строки`), **Чтение** (`Alt+R`, без панелей, с полосой прогресса) |
| **Полный GFM+** | Интерактивные таблицы (выбор сетки до `6×8` + нижняя контекстная панель, выравнивание колонок), выноски GitHub (`[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]`), YAML frontmatter, санитизация HTML |
| **Код, формулы, схемы** | Подсветка синтаксиса (`lowlight`) с выбором языка и копированием, формулы **KaTeX** (`$...$` и `$$...$$`, клик для правки), живые векторные диаграммы **Mermaid** (`Схема \| Оба \| Код`) |
| **Изображения** | Вставка по ссылке, с диска, `Ctrl+V` скриншота и drag-and-drop; выравнивание, изменение ширины перетаскиванием и просмотр на весь экран |
| **Темы и типографика** | **Светлая**, **Книжная** и **Тёмная** темы; 4 шрифтовых режима; ширина листа (`Узкая`, `A4`, `Широкая`, `Макс`); фокус на текущем абзаце; зум `50–220%` через **`Ctrl + колёсико`** |
| **Файлы и навигация** | Вкладки, открытие отдельных `.md` и целых папок с деревом файлов, живое оглавление со scroll-spy, шаблоны документов, поиск и замена (`Ctrl+F` / `Ctrl+H`), статистика документа |
| **Экспорт в 1 клик** | Чистый `.md`, настоящий документ **Word (`.docx`)**, автономный **HTML**, печать в **PDF** (`@media print`), копирование с форматированием для Word / Google Docs |
| **Нативно для Windows** | Одно окно (новые `.md` открываются вкладкой), запоминание размера/позиции окна, русское ПКМ-меню с проверкой орфографии (`ru` / `en-US`), ассоциация `.md` по умолчанию, «Показать в Проводнике» |

---

## Скриншоты

<table>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/split-dark.png" alt="Тёмная тема и разделённый режим" />
      <p align="center"><sub><strong>Тёмная тема и разделённый режим</strong> — синхронный Markdown и готовый лист</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/paper-table.png" alt="Книжная тема и таблицы" />
      <p align="center"><sub><strong>Книжная тема</strong> — таблицы GFM, выноски GitHub и нижняя панель управления</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/screenshots/code-math-mermaid.png" alt="KaTeX и Mermaid" />
      <p align="center"><sub><strong>Формулы KaTeX и схемы Mermaid</strong> — векторный рендеринг прямо на листе</sub></p>
    </td>
    <td width="50%">
      <img src="docs/screenshots/installer-welcome.png" alt="Кастомный установщик Windows" />
      <p align="center"><sub><strong>Кастомный установщик Windows</strong> — безрамочный WPF, выбор папки и привязка <code>.md</code></sub></p>
    </td>
  </tr>
</table>

<details>
  <summary>Ещё скриншоты кастомного установщика (прогресс и завершение)</summary>
  <br/>
  <table>
    <tr>
      <td width="50%">
        <img src="docs/screenshots/installer-progress.png" alt="Экран установки с проверкой SHA-256" />
        <p align="center"><sub>Проверка целостности SHA-256 и реальный прогресс распаковки</sub></p>
      </td>
      <td width="50%">
        <img src="docs/screenshots/installer-done.png" alt="Экран завершения установки" />
        <p align="center"><sub>Завершение установки с открытием папки и быстрым запуском</sub></p>
      </td>
    </tr>
  </table>
</details>

---

## Установка (Windows)

Требуется **Windows 10 / 11 (64-bit)**. Права администратора, Node.js и интернет **не нужны**.

1. Перейдите в раздел **[Releases](https://github.com/GameCharge/MD_Editor_List/releases/latest)** и скачайте **`List-Installer-1.0.0.exe`**.
2. Запустите файл — выберите папку, ярлыки и оставьте галочку **«Открывать файлы `.md` по умолчанию»** (`.md`, `.markdown`, `.mdown`, `.mkd`, `.mdx`).
3. После установки любой `.md`-файл открывается двойным кликом (удаление доступно стандартно через *Параметры Windows → Приложения*).

> [!NOTE]
> Установщик не подписан платным сертификатом разработчика, поэтому при первом запуске Windows SmartScreen может показать синее окно *«Система защитила ваш компьютер»*. Нажмите **«Подробнее» → «Выполнить в любом случае»**. Целостность файла можно сверить по `SHA256SUMS.txt` на странице релиза.

> [!TIP]
> Если за `.md` в Windows уже закреплён другой редактор (например, VS Code или Блокнот), на финальном экране установщика появится кнопка **«Открыть настройки»** — выберите там «Лист», либо нажмите ПКМ по любому `.md` → **Открыть с помощью** → **Лист** → **Всегда**.

---

## Горячие клавиши

| Действие | Сочетание | Действие | Сочетание |
| :--- | :--- | :--- | :--- |
| Новый документ | `Ctrl + N` | Режим «Документ» | `Ctrl + 1` |
| Открыть файл | `Ctrl + O` | Режим «Разделённый» | `Ctrl + 2` |
| Сохранить / как… | `Ctrl + S` / `Ctrl + Shift + S` | Режим «Исходник» | `Ctrl + 3` |
| Найти / заменить | `Ctrl + F` / `Ctrl + H` | Режим чтения | `Alt + R` (`Esc` — выход) |
| Жирный / курсив / подчёрк. | `Ctrl + B` / `I` / `U` | Боковая панель | `Ctrl + \` |
| Встроенный код / ссылка | `Ctrl + E` / `Ctrl + K` | Масштаб листа | `Ctrl + колёсико`, `Ctrl + =/−/0` |
| Быстрая вставка блока | `/` | Печать / PDF | `Ctrl + P` |
| Справка по клавишам | `Ctrl + /` | | |

---

## Стек технологий

- **Интерфейс**: React 18, TypeScript, Vite 6, `lucide-react`, модульный CSS с переменными тем
- **Редактор**: TipTap 2 (ProseMirror), `lowlight`, `markdown-it` + собственный двусторонний GFM-сериализатор
- **Математика, схемы, экспорт**: KaTeX, Mermaid (lazy-load), `docx` (lazy-load)
- **Шрифты (офлайн)**: `@fontsource/literata`, `@fontsource/ibm-plex-sans`, `@fontsource/jetbrains-mono`
- **Десктоп и дистрибуция**: Electron 41, `electron-builder` (NSIS), кастомный `.NET Framework 4.8` WPF-установщик с проверкой SHA-256
- **Тесты**: Vitest

---

## Сборка из исходников

Требуется **Node.js 20+** (для сборки `.exe`-установщика — Windows 10/11 с встроенным `.NET Framework 4.8`).

```powershell
git clone https://github.com/GameCharge/MD_Editor_List.git
cd MD_Editor_List
npm install
```

| Команда | Назначение |
| :--- | :--- |
| `npm run dev` | Запуск веб-версии на `http://localhost:5173` (Chrome/Edge поддерживают открытие папок через File System Access API) |
| `npm test` | Модульные тесты парсера и сериализатора Markdown (Vitest) |
| `npm run build` | Проверка типов TypeScript и production-сборка `dist/` |
| `npm run desktop` | Сборка и запуск десктоп-окна Electron |
| `npm run desktop:pack` | Распакованный портативный `release/win-unpacked/Лист.exe` |
| `npm run desktop:dist` | Базовый установщик NSIS `release/List-Setup-1.0.0.exe` |
| `npm run installer` | Полная сборка + кастомный WPF-установщик `release/List-Installer-1.0.0.exe` |
| `npm run installer:only` | Быстрая (~4 сек) пересборка только WPF-оболочки установщика |
| `npm run set-default` | Регистрация «Листа» как приложения для `.md` в `HKCU` (или двойной клик по `set-default-md.bat`) |

<details>
  <summary>Структура проекта</summary>

```text
MD_Editor_List/
├── src/
│   ├── App.tsx                 # Главный компонент, вкладки, синхронизация режимов, хоткеи, зум
│   ├── components/             # TitleBar, RibbonToolbar, Sidebar, SourceEditor, TableActionBar, Modals…
│   ├── editor/                 # Расширения TipTap: Callout, Math (KaTeX), CodeBlock/Mermaid, Image, Search, SlashCommand
│   ├── lib/                    # markdown.ts (+ тесты), exporters.ts (.docx/.html/.md), fileService.ts, samples.ts, storage.ts
│   ├── styles/                 # tokens.css (3 темы), app.css, editor.css, hljs.css, print.css
│   └── types/                  # Общие TypeScript-типы и контракт ElectronAPI
├── electron/
│   ├── main.cjs                # Главный процесс Electron (single-instance, IPC, window-state, ПКМ-меню и орфография)
│   └── preload.cjs             # Безопасный contextBridge + webUtils.getPathForFile
├── installer/
│   ├── MainWindow.xaml         # Безрамочный High-DPI WPF-интерфейс установщика
│   ├── AppEntry.cs             # Логика экранов и рендер-превью
│   ├── SetupEngine.cs          # Проверка SHA-256, тихий NSIS, ярлыки и ассоциации .md
│   ├── app.manifest            # PerMonitorV2 DPI manifest
│   └── build-installer.ps1     # Сборка автономного List-Installer-<version>.exe
├── build/                      # Многоразмерная icon.ico, icon.png и BMP-баннеры NSIS
├── scripts/
│   └── register-default-md.ps1 # Регистрация ассоциаций .md для текущего пользователя
└── .github/workflows/          # CI и автосборка Windows-релиза по тегу v*
```

</details>

<details>
  <summary>English summary</summary>
  <br/>
  <strong>List (Лист)</strong> is a clean, offline-first WYSIWYG Markdown viewer and editor for Windows built with React, TipTap (ProseMirror), and Electron. It edits standard GitHub Flavored Markdown like a modern word processor — with tables, GitHub callouts, syntax-highlighted code blocks, KaTeX math, live Mermaid diagrams, YAML frontmatter, 3 themes (Light, Book Paper, Dark), Ctrl+wheel zoom, split source view, and one-click export to <code>.docx</code>, standalone HTML, and print-ready PDF. Distributed as a single-file custom WPF Windows installer with SHA-256 verification and automatic <code>.md</code> file associations.
</details>

---

<p align="center">
  Распространяется под лицензией <a href="LICENSE">MIT</a> • Copyright © 2026 Evgenii Miusskii
</p>
