# Архитектура Chip Tycoon (Vite + React + TypeScript + Tailwind)

Игра — экономическая симуляция 1971–2030. Состояние мутируется на месте (как в исходном движке): формулы не знают про React, UI только читает состояние и вызывает действия. После тика оболочка увеличивает счётчик ревизии и перерисовывает экран.

Старый клиент `game/` оставлен как эталон HTML/JS. Новый клиент — корень репозитория (`index.html`, `src/`).

## Дерево

```
index.html
vite.config.ts
package.json
src/
  main.tsx                      точка входа React
  App.tsx                       меню / новая компания / партия
  index.css                     токены темы Tailwind
  types/
    ids.ts                      сегменты, категории исследований, сложность
    state.ts                    GameState и вложенные записи партии
    design.ts                   спецификация чипа и результат оценки
    events.ts                   новости и события, которые UI показывает тостами
    commands.ts                 0.0.2b: Command — все действия игрока как сериализуемые команды
  data/                         только константы, без формул и без DOM
    meta.ts                     версия, годы, слоты, формы логотипа
    cpi.ts                      таблица CPI
    nodes.ts                    25 техпроцессов
    transistors.ts              поколения транзисторов
    packages.ts                 корпуса
    arch.ts                     архитектурные улучшения (year — начало разработки, ship — выход)
    memgen.ts                   0.0.2b: поколения памяти FPM…DDR5
    features.ts                 0.0.2b: блоки кристалла (кэш, L2, RISC, FPU, длинный конвейер, IMC, iGPU)
    process.ts                  0.0.2b: технологии производства (медь, low-k, иммерсия, EUV, BSPD)
    segments.ts                 4 сегмента + ориентир цены и фронтир MIPS
    demand.ts                   спрос по годам и капзатраты линий
    marketing.ts                кампании
    rivals.ts                   4 процедурных конкурента
    difficulty.ts               лёгкая / обычная / сложная
    world.ts                    сценарий мира и «пустые» новости
    economy.ts                  налог, перегрев, пластины на линию, накладные
    lookup.ts                   поиск записи по id
    history/
      types.ts                  строка исторического чипа
      companies.ts              21 компания-пародия
      chips.ts                  склейка линеек в исходном порядке (idx сохранения)
      chips-intol.ts
      chips-early.ts            TI, Rockwell, National, Motorola, MOS, Zilog
      chips-amb.ts
      chips-x86.ts              IBM, Cyrix, NexGen, VIA, Transmeta
      chips-emb.ts              Microchip, Hitachi, Atmel
      chips-mobile.ts           Qualcomm, NVIDIA, Samsung, MediaTek
      chips-apple.ts
      mips.ts                   опорные MIPS / IPC для калибровки
    x86/
      events.ts                 4 события платформы и 3 окна входа
  sim/                          чистые формулы и мутации GameState, без React
    math.ts                     clamp, log-interp, mulberry32
    calendar.ts                 день ↔ дата от 1971-01-01
    format.ts                   деньги, MIPS, частота (для новостей и UI)
    design/
      yield.ts                  Мерфи, кристаллы на пластине, себестоимость
      eval.ts                   транзисторы, IPC, мощность, НИОКР, срок разработки (DESIGN_DAYS)
      features.ts               0.0.2b: эффекты блоков/памяти/технологий, appealVec, ошибки «нужно исследование»
      price.ts                  сегмент и рекомендуемая цена
      defaults.ts               стартовая спецификация из открытых технологий
    economy/
      fab.ts                    стоимость и содержание линии
      books.ts                  выручка 12 мес., оценка, очки, кредит
    market/
      demand.ts                 спрос сегмента и привлекательность оффера
      offers.ts                 список чипов на полке
      price.ts                  оптимальная цена и оценка спроса
      day.ts                    распределение спроса и продажи за день
      satisfaction.ts           0.0.5b довольство покупателей 0..100 (только потребительские чипы), сарафанное радио
    contracts/                  тендеры, заявки, поставки (0.0.4b+)
      pricing.ts                0.0.5b: опорная цена, потолок заказчика, шаг ползунка, cost-plus, снижение цены
      spawn.ts                  исторический календарь (src/data/contracts-*.ts) и генерируемые тендеры
      day.ts / eval.ts / actions.ts / ship.ts   день, оценка заявок, подписание, отгрузки
    production/
      day.ts                    линии, склад, opex
    heat/
      month.ts                  жалобы, возвраты, отзыв
    research/
      actions.ts                слоты, старт исследования, бюджет лаборатории
    projects/
      actions.ts                старт / инвестиции / отмена разработки
    products/
      actions.ts                цена, линии, снятие, значки
    marketing/
      brand.ts                рост узнаваемости
      actions.ts
    factory/
      actions.ts
    finance/
      actions.ts                кредит и погашение
    rivals/
      init.ts                   создание конкурента и экосистема
      cost.ts                   себестоимость и мощность фабрик ИИ
      launch.ts                 процедурный релиз
      hist-model.ts             IPC исторических чипов и калибровка MIPS
      hist-life.ts              вход, релизы по хронологии, уход
      month.ts                  ежемесячное поведение
    x86/
      bonus.ts                  множитель платформы и доля компании
      player.ts                 лицензия игрока, суды, ежемесячные окна
    tick/
      news.ts                   лента новостей и буфер событий для UI
      world.ts                  мировые события и события x86 за день
      progress.ts               лаборатория, проекты, реклама
      day.ts                    один день; step(S, n) — N дней, возврат событий UI
      month.ts                  закрытие месяца, снимок, конец года
      new-game.ts
    save/
      codec.ts                  JSON, миграции формата 2 → 3
      storage.ts                5 слотов localStorage и настройки
  i18n/
    lang.ts                     активный язык (ru | en)
    t.ts                        подстановка {плейсхолдеров}
    names.ts                    имена технологий, сегментов, конкурентов
    news.ts                     текст новости и тоста
    strings/
      menu.ts
      game.ts
      market.ts
      news.ts
  ui/
    color.ts                    цвета компаний на графиках
    game/
      store.tsx                 оболочка партии: скорость, пауза, вкладка, тосты, лог,
                                цикл requestAnimationFrame → sim.step, автосохранение
    charts/
      draw.ts                   линейный график и «пончик» на canvas
      Charts.tsx                React-обёртки LineChart / DonutChart
      Spark.tsx                 SVG-спарклайн для KPI (0.0.5b)
    chrome/
      Kit.tsx                   Card, Kpi, Badge, Seg, Stack, Tip, Bar — общие блоки (токены 0.0.5b)
      Icons.tsx                 единый набор SVG-иконок вместо эмодзи (0.0.5b)
      TipLayer.tsx              одна фиксированная подсказка для любых data-tip (0.0.5b)
      Logo.tsx                  логотип компании (фигура + буква)
      Modal.tsx                 Box — рамка модального окна
    screens/
      MenuScreen.tsx            главное меню
      NewGameScreen.tsx         создание компании: имя, логотип, сложность, исторические конкуренты
      GameScreen.tsx            каркас 0.0.5b: HUD (game/TopBar), левая навигация по 4 отделам (game/TabNav),
                                нижний тикер (game/NewsLog), горячие клавиши (game/useHotkeys)
      GameOverDialog.tsx        итог партии
      Dialogs.tsx               переключатель модалок: об игре, настройки, подтверждение
      SavesDialog.tsx           слоты сохранений, экспорт / импорт JSON
    tabs/
      OverviewTab.tsx           обзор, доли, мировые события
      ResearchTab.tsx           исследования и бюджет лаборатории
      DesignTab.tsx             проектирование CPU и оценка
      CostBreakdown.tsx         раскладка себестоимости чипа в $ 2026 (0.0.1b)
      ProgressTab.tsx           разработки в работе
      ProductsTab.tsx           продукты: цена, линии, снятие
      MarketTab.tsx             сегменты, конкуренты, график долей
      MarketX86.tsx             карточка «Платформа x86» и 3 окна входа
      MarketLineups.tsx         линейки исторических конкурентов
      MarketingTab.tsx          кампании
      FactoryTab.tsx            линии фабрики
      FinanceTab.tsx            отчёт и графики
      NewsTab.tsx               новости и фильтр «Хроника»
tests/
  sim.ts                        npm test: полные партии ботом до 2030 (ожидаемые очки 0.0.2b),
                                банкротство «наивного», сохранения, 3 пути x86
  bot.ts                        тестовый бот (bot / naive / default / passive), действует только через dispatch
  unit/data.test.ts             vitest + Zod: схемы и перекрёстные ссылки всех таблиц src/data
  unit/sim.test.ts              vitest + fast-check: свойства evalDesign и симуляции, replay, журнал
  fixtures/                     настоящие сохранения 0.0.1b (1990 и 2004 гг.) для проверки миграции
  compare.ts                    npm run compare: сверка с legacy-движком game/js (необязательно)
scripts/
  copy-launcher.mjs             после сборки копирует dist/index.html в ChipTycoon.html
  emit-data.mjs                 LEGACY, одноразовый перенос данных из game/js в src/data — не запускать
game/                           старая версия на чистом JS (эталон, не трогать)
ChipTycoon.html                 готовая игра одним файлом (создаётся npm run build, в git не хранится)
```

Лимит: каждый файл в `src/` короче 300 строк, строки до ~150 символов (форматирование Prettier: `--print-width 150 --single-quote`). Данные, формулы и компоненты не смешиваются.

## 0.0.2b: команды, журнал и повтор

- Все действия игрока — `Command` (`src/types/commands.ts`). UI и тестовый бот вызывают `dispatch(S, cmd)` (`src/sim/commands.ts`): команда применяется через прежние функции действий и, если успешна, пишется в `S.log` как `{ d: день, c: команда }`. Подряд идущие «ползунковые» команды одного дня (цена, линии, темп, бюджет лаборатории) схлопываются в одну.
- `S.setup` хранит параметры новой игры (сид, сложность, имя…). `replay(setup, log, day)` создаёт партию заново и воспроизводит её бит в бит (проверяется в `tests/sim.ts` и `tests/unit/sim.test.ts`).
- Сохранения из 0.0.1b получают `logFrom` (журнал неполный, повтор недоступен) и `realtimeFrom` (проекты, начатые раньше, доделываются по старой формуле скорости).
- Проект хранит `spec.base` (производная модель), `waiting` (ждёт техпроцесс). `planDesign(S, spec)` = `stampSpec` (вписать исследованное: архитектура, память, блоки, технологии) + `evalDesign` + скидка производной модели; его используют и UI, и `startDesign`.

## Поток данных

```
data/*  ──читает──►  sim/*
                         │
                         ▼
                    GameState  (мутации: step, действия игрока)
                         │
            save/storage ◄┘  localStorage, те же ключи chipTycoon.*
                         │
                         ▼
                    ui/game/store  (rev++)
                         │
                         ▼
                    экраны и вкладки
```

`i18n` читают и UI, и `sim/tick` / `sim/rivals`: часть строк новостей собирается в момент события (язык на этот момент). Формулы рынка и чипа от языка не зависят.

## Типы

| Тип | Где | Смысл |
|---|---|---|
| `GameState` | `types/state.ts` | Вся партия. Поля с `_` не пишутся в сохранение. |
| `Company` | там же | Имя, основатель, логотип, кэш, долг, бренд, бюджет лаборатории. |
| `DesignSpec` | `types/design.ts` | Узел, транзистор, корпус, частота, площадь, ядра, кэши, SMT, список arch id. |
| `DesignEval` | `types/design.ts` | Транзисторы, MIPS, IPC, Вт, °C, выход, себестоимость, дни и цена НИОКР, ошибки и предупреждения. |
| `Product` | `types/state.ts` | Выпущенный чип: цена, склад, линии, статус `sale \| disc \| recalled`, доли сегментов. |
| `Project` | `types/state.ts` | НИОКР в работе: прогресс, множитель инвестиций, оценка на старте. |
| `Rival` | `types/state.ts` | Процедурный или исторический конкурент. `hist: true` включает хронологию. |
| `HistChip` | `data/history/types.ts` | Строка линейки. `idx` — позиция в исходном массиве (поле сохранения `product.hist`). |
| `X86State` | `types/state.ts` | Сработавшие события, лицензия игрока, проигранные окна, суд клона. |
| `SimEvent` | `types/events.ts` | `news` / `toast` / `newYear` / `gameOver` за пачку дней. |
| `Settings` | `sim/save/storage.ts` | `lang`, `autosave`, `slot`, `histRivals`. |

Идентификаторы сегментов: `high | mid | low | emb`. Категории исследований: `node | trans | pkg | arch`.

## Симуляция (без изменений правил)

Деньги — постоянные доллары 2026. День 0 = 1 января 1971.

- Стена памяти: `data/memory.ts` — частота, до которой CPU без кэша не ждёт DRAM, по годам (10 МГц в 1978, 16 в 1985, 25 в 1991, 33 в 1995, ~50 в 2010) + вклад кэша (L1 ×3, L2 ×1,2, L3 ×0,12 МГц/КБ). Одна формула для игрока (`sim/design/eval.ts`) и соперников (`sim/rivals/hist-model.ts`).
- Плотность и пластина — из `data/nodes.ts`. Выход годных — Мерфи, D0 с τ = 1,2 года (`sim/design/yield.ts`).
- Кристаллов на пластине: `N = π(d/2)²/A' − πd/√(2A')`.
- Рынок: привлекательность ^ 2,2, «внешняя» полка 0,6, каннибализация своих чипов (`sim/market`).
- x86: максимум множителя из уже наступивших событий, затухание с 1999, во встраиваемом сегменте 30% (`sim/x86/bonus.ts`).
- Исторические конкуренты выпускают чипы по `HistChip` и после конца линейки — процедурных преемников.
- Конец: 60 дней с отрицательным кэшем или 1 января 2030. `endless` снимает стоп.

Формат сохранения — 4 (`app: "chip-tycoon"`, 0.0.2b); формат 3 мигрирует (`migrate3to4` в `sim/save/codec.ts`). Формат 2 грузится как наследие без исторических линеек. Формат 1 отклоняется.

## UI

Один экран — один компонент. Вкладки не импортируют друг друга. Общие куски: `Logo`, графики, модалки. Стили — утилиты Tailwind и токены в `src/index.css` (фон «чистая комната ночью», акцент `#22c3a6`).

Скорости: 1×, 3×, 10×, 40×, 150× игровых дней в секунду. Пробел — пауза, 1–5 — скорость, S — слот из настроек, Esc — закрыть окно.

## Запуск

```
npm install
npm run dev
```

Сборка и тесты:

```
npm run build        # dist/index.html — один файл со встроенными JS/CSS (vite-plugin-singlefile, base './'),
                     # открывается двойным щелчком с диска; копия — ChipTycoon.html в корне
npm test             # tests/sim.ts (~25 с) + vitest run (tests/unit: Zod-схемы данных, fast-check, replay)
npm run lint         # Biome, только линтер (форматирование не трогаем)
npm run test:quick   # данные + одна партия + сохранения
npm run compare      # сверка с legacy game/js
```

## Источник истины для данных

`src/data/` — единственное место, где правятся константы и исторические линейки. `scripts/emit-data.mjs` однажды сгенерировал эти файлы из `game/js` при переносе; повторный запуск перезапишет правки значениями старой версии. `game/` больше не обновляется, `npm run compare` будет расходиться после любых намеренных изменений баланса — это нормально.
