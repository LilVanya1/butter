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
  data/                         только константы, без формул и без DOM
    meta.ts                     версия, годы, слоты, формы логотипа
    cpi.ts                      таблица CPI
    nodes.ts                    25 техпроцессов
    transistors.ts              поколения транзисторов
    packages.ts                 корпуса
    arch.ts                     архитектурные улучшения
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
      eval.ts                   транзисторы, IPC, мощность, НИОКР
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
      day.ts                    один день
      month.ts                  закрытие месяца, снимок, конец года
      new-game.ts
      step.ts                   N дней, возврат событий UI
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
    game/
      store.tsx                 партия, скорость, пауза, ревизия для React
      loop.ts                   requestAnimationFrame → sim.step
    charts/
      canvas.ts                 line и donut на canvas
      LineChart.tsx
      DonutChart.tsx
    chrome/
      Logo.tsx
      Modal.tsx
      Toasts.tsx
      EventLog.tsx
    screens/
      MenuScreen.tsx
      NewGameScreen.tsx
      GameScreen.tsx
      TopBar.tsx
      TabBar.tsx
      GameOverDialog.tsx
      SettingsDialog.tsx
      SavesDialog.tsx
    tabs/
      OverviewTab.tsx
      ResearchTab.tsx
      DesignForm.tsx
      DesignEstimate.tsx
      ProgressTab.tsx
      ProductsTab.tsx
      ProductCard.tsx
      MarketSegments.tsx
      MarketRivals.tsx
      MarketX86.tsx
      MarketingTab.tsx
      FactoryTab.tsx
      FinanceSummary.tsx
      FinanceCharts.tsx
      NewsTab.tsx
tests/
  sim.ts                        короткий прогон бота и round-trip сохранения
```

Лимит: каждый файл короче 300 строк. Данные, формулы и компоненты не смешиваются.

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

- Плотность и пластина — из `data/nodes.ts`. Выход годных — Мерфи, D0 с τ = 1,2 года (`sim/design/yield.ts`).
- Кристаллов на пластине: `N = π(d/2)²/A' − πd/√(2A')`.
- Рынок: привлекательность ^ 2,2, «внешняя» полка 0,6, каннибализация своих чипов (`sim/market`).
- x86: максимум множителя из уже наступивших событий, затухание с 1999, во встраиваемом сегменте 30% (`sim/x86/bonus.ts`).
- Исторические конкуренты выпускают чипы по `HistChip` и после конца линейки — процедурных преемников.
- Конец: 60 дней с отрицательным кэшем или 1 января 2030. `endless` снимает стоп.

Формат сохранения — 3 (`app: "chip-tycoon"`). Формат 2 грузится как наследие без исторических линеек. Формат 1 отклоняется.

## UI

Один экран — один компонент. Вкладки не импортируют друг друга. Общие куски: `Logo`, графики, модалки. Стили — утилиты Tailwind и токены в `src/index.css` (фон «чистая комната ночью», акцент `#22c3a6`).

Скорости: 1×, 3×, 10×, 40×, 150× игровых дней в секунду. Пробел — пауза, 1–5 — скорость, S — слот из настроек, Esc — закрыть окно.

## Запуск

```
npm install
npm run dev
```

Проверка движка без браузера: `npm run sim`.
