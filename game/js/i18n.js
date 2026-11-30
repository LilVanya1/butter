/* Chip Tycoon — translations (Russian default, English toggle). */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};
  CT.lang = 'ru';

  var STR = {
    // menu
    title: ['Chip Tycoon', 'Chip Tycoon'],
    subtitle: ['Кремниевая гонка 1971–2030', 'The Silicon Race 1971–2030'],
    newGame: ['Новая игра', 'New Game'], continueGame: ['Продолжить', 'Continue'], loadGame: ['Загрузить', 'Load Game'],
    settings: ['Настройки', 'Settings'], about: ['Об игре', 'About'], back: ['Назад', 'Back'],
    srcTitle: ['Источники и допущения', 'Sources and assumptions'],
    srcText: ['<ul><li>Все деньги — в постоянных долларах 2026 г. (пересчёт по CPI США: $1 1971 г. ≈ $8.33).</li><li>Плотности транзисторов — по реальным чипам (Wikipedia «Transistor count»): 4004 ≈188/мм², Pentium ≈10.5K, Core 2 ≈3.8M, Apple A17 ≈183M/мм².</li><li>Цены пластин: CSET (2020) для 90–5 нм, TrendForce/TechNode для 3/2/1.4 нм; до 90 нм — оценки.</li><li>Выход годных — модель Мерфи; D0 падает с возрастом техпроцесса (TSMC N7 ≈0.09/см², N5 ≈0.1/см²; зрелые 0.5–0.25 мкм ≈0.2/см²).</li><li>Кристаллов на пластине — с краевыми потерями, краевой зоной 2–3 мм и дорожками реза 0.1 мм.</li><li>Стоимость разработки — по оценкам IBS (28 нм ≈$51M … 5 нм ≈$542M в долл. 2018), производительность — по таблице MIPS (Wikipedia «Instructions per second»).</li><li>Подробности и ссылки — в README.md, раздел «Источники и допущения».</li><li>Исторические конкуренты: транзисторы/техпроцесс/кристалл — Wikipedia «Transistor count», MIPS — «Instructions per second», частоты/кэши/TDP/цены — статьи о процессорах, Intel ARK, AMD, cpu-world, WikiChip. Названия — пародии.</li></ul>', '<ul><li>All money is in constant 2026 US dollars (US CPI: $1 of 1971 ≈ $8.33).</li><li>Transistor densities follow real chips (Wikipedia “Transistor count”): 4004 ≈188/mm², Pentium ≈10.5K, Core 2 ≈3.8M, Apple A17 ≈183M/mm².</li><li>Wafer prices: CSET (2020) for 90–5 nm, TrendForce/TechNode for 3/2/1.4 nm; pre-90 nm are estimates.</li><li>Yield uses Murphy\'s model; D0 falls as a process matures (TSMC N7 ≈0.09/cm², N5 ≈0.1/cm²; mature 0.5–0.25 µm ≈0.2/cm²).</li><li>Dies per wafer include edge loss, a 2–3 mm edge exclusion and 0.1 mm scribe lanes.</li><li>Design costs follow IBS estimates (28 nm ≈$51M … 5 nm ≈$542M in 2018 dollars); performance follows the MIPS table (Wikipedia “Instructions per second”).</li><li>Details and links: README.md, “Источники и допущения”.</li><li>Historical rivals: transistors/node/die — Wikipedia “Transistor count”, MIPS — “Instructions per second”, clocks/caches/TDP/prices — CPU articles, Intel ARK, AMD, cpu-world, WikiChip. Names are parodies.</li></ul>'],
    aboutText: ['Стратегия о полупроводниковой компании. Исследуйте техпроцессы, проектируйте процессоры, стройте фабрики и обгоните конкурентов к 2030 году. Игра написана с нуля. Исторические конкуренты — пародии на реальных производителей (Intol, AMB, Motorala…): названия компаний и процессоров намеренно изменены, а характеристики чипов взяты из открытых источников.',
      'A semiconductor company strategy. Research processes, design CPUs, build fabs and beat your rivals by 2030. Written from scratch. Historical rivals are parodies of real chipmakers (Intol, AMB, Motorala…): company and CPU names are deliberately altered, chip specs come from public sources.'],
    hotkeys: ['Горячие клавиши: Пробел — пауза, 1–5 — скорость, S — сохранить, Esc — закрыть окно.', 'Hotkeys: Space — pause, 1–5 — speed, S — save, Esc — close dialog.'],
    // new company
    createCompany: ['Основать компанию', 'Found a Company'], companyName: ['Название компании', 'Company name'], founder: ['Основатель', 'Founder'],
    logo: ['Логотип', 'Logo'], hue: ['Оттенок', 'Hue'], sat: ['Насыщенность', 'Saturation'], light: ['Яркость', 'Lightness'],
    difficulty: ['Сложность', 'Difficulty'], easy: ['Лёгкая', 'Easy'], normal: ['Обычная', 'Normal'], hard: ['Сложная', 'Hard'],
    easyDesc: ['$32M на старте (в долларах 2026), 4 линии, высокий спрос, мягкие конкуренты, дешёвые кредиты.', '$32M start (2026 dollars), 4 lines, higher demand, soft rivals, cheap loans.'],
    normalDesc: ['$22M на старте, 4 линии, честная конкуренция.', '$22M start, 4 lines, fair competition.'],
    hardDesc: ['$15M, 3 линии, агрессивные конкуренты, дорогие кредиты.', '$15M, 3 lines, aggressive rivals, expensive loans.'],
    startGame: ['Начать', 'Start'],
    shape_circle: ['Круг', 'Circle'], shape_square: ['Квадрат', 'Square'], shape_diamond: ['Ромб', 'Diamond'], shape_hexagon: ['Шестиугольник', 'Hexagon'], shape_triangle: ['Треугольник', 'Triangle'], shape_chip: ['Микросхема', 'Chip'],
    // top bar
    date: ['Дата', 'Date'], cash: ['Деньги', 'Cash'], monthlyNet: ['За месяц', 'Monthly net'], debt: ['Долг', 'Debt'], cpus: ['CPU', 'CPUs'],
    valuation: ['Оценка', 'Valuation'], capacity: ['Мощность', 'Capacity'], wafersMo: ['пластин/мес', 'wafers/mo'], save: ['Сохранить', 'Save'], menu: ['Меню', 'Menu'], paused: ['Пауза', 'Paused'],
    // tabs
    tab_overview: ['Обзор', 'Overview'], tab_research: ['Исследования', 'Research'], tab_design: ['Проектирование', 'CPU Design'], tab_progress: ['В работе', 'In Progress'],
    tab_products: ['Продукты', 'Products'], tab_market: ['Рынок', 'Market'], tab_marketing: ['Маркетинг', 'Marketing'], tab_factory: ['Фабрика', 'Factory'], tab_finance: ['Финансы', 'Finance'], tab_news: ['Новости', 'News'],
    // overview
    company: ['Компания', 'Company'], founded: ['Основана', 'Founded'], brandLevel: ['Узнаваемость бренда', 'Brand awareness'], alerts: ['Предупреждения', 'Alerts'],
    noAlerts: ['Всё спокойно.', 'All quiet.'], activeProjects: ['Проекты в работе', 'Projects in progress'], none: ['Нет', 'None'], bestProduct: ['Лучший продукт', 'Best product'],
    marketShare: ['Доля рынка', 'Market share'], recentNews: ['Свежие новости', 'Recent news'], worldEvents: ['События в мире', 'World events'], frontierPerf: ['Передовая производительность года', 'Frontier performance this year'],
    al_negative: ['Деньги ушли в минус! Возьмите кредит или сократите расходы, иначе банкротство через {d} дн.', 'Cash is negative! Take a loan or cut costs, bankruptcy in {d} days.'],
    al_loss: ['Компания теряет {v} в месяц.', 'The company is losing {v} per month.'],
    al_noproduct: ['Нет продуктов в продаже — спроектируйте процессор на вкладке «Проектирование».', 'Nothing on sale — design a CPU in the “CPU Design” tab.'],
    al_inv: ['Склад {name} переполнен (>180 дней продаж). Уменьшите выделенные линии.', '{name} inventory is above 180 days of sales. Reduce allocated lines.'],
    al_hot: ['{name} перегревается ({t}°C) — растёт риск отзыва.', '{name} runs hot ({t}°C) — recall risk is rising.'],
    al_idle: ['Фабрика простаивает: занято {p} линий.', 'Fab is idle: only {p} of lines busy.'],
    al_full: ['Фабрика загружена полностью — продукты могут закончиться.', 'Fab is fully booked — products may run out of stock.'],
    al_old: ['Ваши продукты устаревают: лучший отстаёт от передового уровня в {x} раз.', 'Your line-up is aging: your best is {x}× behind the frontier.'],
    // research
    rdDept: ['Отдел НИОКР', 'R&D Department'], rdBudget: ['Ежемесячный бюджет лаборатории', 'Monthly lab budget'], update: ['Применить', 'Update'],
    rdHint: ['Ускоряет исследования до ×3 и проекты до +25%. Сейчас: исследования ×{m}.', 'Speeds research up to ×3 and designs up to +25%. Now: research ×{m}.'],
    activeResearch: ['Идут исследования', 'Active research'], slots: ['Слотов: {n}/3', 'Slots: {n}/3'],
    cat_node: ['Техпроцесс', 'Process Technology'], cat_trans: ['Транзисторы', 'Transistor Technology'], cat_pkg: ['Корпуса', 'Package Technology'], cat_arch: ['Архитектура', 'Architecture Technology'],
    unlocked: ['Открыто', 'Unlocked'], researching: ['Исследуется', 'Researching'], unlocksIn: ['С {y} г.', 'Unlocks {y}'], research: ['Исследовать', 'Research'],
    r_year: ['Ещё рано', 'Too early'], r_prereq: ['Нужна предыдущая технология', 'Requires previous tech'], r_node: ['Нужен техпроцесс {n}', 'Requires {n} process'], r_slots: ['Все слоты заняты', 'All slots busy'], r_cash: ['Не хватает денег', 'Not enough cash'], r_req: ['Нужно: {n}', 'Requires: {n}'],
    capSummary: ['Доступные технологии', 'Unlocked capabilities'],
    nodeInfo: ['плотность {d}/мм² · до {f} · пластина {w} мм · {v} В · пластина ≈{c}', 'density {d}/mm² · up to {f} · {w} mm wafer · {v} V · wafer ≈{c}'],
    dieAtp: ['кристалл {d} + корпус/тест {a}', 'die {d} + package/test {a}'], waferCostK: ['Пластина (своя себест.)', 'Wafer (own cost)'],
    nominalHint: ['≈{v} в ценах {y}', '≈{v} in {y} dollars'],
    usd2026Note: ['Все суммы — в постоянных долларах 2026 г. Себестоимость = переменная (пластина, корпус, тест); содержание линий и накладные — отдельно в финансах.', 'All money is in constant 2026 US dollars. Unit cost is variable (wafer, package, test); line upkeep and overhead are booked separately.'],
    transInfo: ['частота ×{f} · мощность ×{p}', 'clock ×{f} · power ×{p}'],
    pkgInfo: ['кристалл до {a} мм² · до {p} Вт · ядер до {c}', 'die up to {a} mm² · up to {p} W · up to {c} cores'],
    days: ['дн.', 'days'],
    // design
    designNew: ['Новый процессор', 'Design New CPU'], productName: ['Название', 'Product name'], brandName: ['Серия', 'Brand'],
    processNode: ['Техпроцесс', 'Process node'], transistor: ['Транзисторы', 'Transistor'], package: ['Корпус', 'Package'],
    frequency: ['Частота', 'Frequency'], dieArea: ['Площадь кристалла', 'Die area'], cores: ['Ядра', 'Cores'], l1: ['Кэш L1 (на ядро)', 'L1 cache (per core)'], l2: ['Кэш L2 (на ядро)', 'L2 cache (per core)'], l3: ['Кэш L3 (общий)', 'L3 cache (shared)'],
    l2Locked: ['L2 доступен с техпроцесса 1 мкм', 'L2 requires the 1 µm process'], l3Locked: ['L3 доступен с техпроцесса 130 нм', 'L3 requires the 130 nm process'],
    smt: ['SMT (2 потока на ядро)', 'SMT (2 threads per core)'], smtLocked: ['SMT — нужно исследование (с 2002 г.)', 'SMT — requires research (from 2002)'],
    archBonus: ['Архитектурные улучшения: {list}. Итого IPC ×{m}', 'Architecture features: {list}. Total IPC ×{m}'],
    estimated: ['Оценка характеристик', 'Estimated performance'], transistors: ['Транзисторы', 'Transistors'], performance: ['Производительность', 'Performance'],
    ipc: ['IPC', 'IPC'], power: ['Мощность', 'Power'], heat: ['Температура', 'Heat'], yield: ['Выход годных', 'Yield'], unitCost: ['Себестоимость', 'Unit cost'],
    rdCost: ['Стоимость разработки', 'R&D cost'], rdTime: ['Срок разработки', 'R&D time'], segment: ['Целевой сегмент', 'Target segment'], sugPrice: ['Рекомендуемая цена', 'Suggested price'], dpw: ['Кристаллов на пластине', 'Dies per wafer'],
    startDesign: ['Начать разработку', 'Start Design'], designTip: ['Цену можно изменить на вкладке «Продукты» после выпуска.', 'You can set the price in the “Products” tab after release.'],
    w_overclock: ['Разгон выше паспортной частоты ({f}): мощность и брак резко растут.', 'Overclocked beyond rated {f}: power and defects rise sharply.'],
    w_lowYield: ['Очень низкий выход годных ({y}). Уменьшите кристалл или частоту, либо дождитесь зрелости техпроцесса.', 'Very low yield ({y}). Shrink the die, lower the clock, or wait for the process to mature.'],
    w_pkgPower: ['Мощность выше допустимой для корпуса ({p} Вт) — перегрев.', 'Power exceeds the package rating ({p} W) — overheating.'],
    w_memWall: ['Память не успевает за ядром — добавьте кэш.', 'Memory cannot keep up — add cache.'],
    w_heat1: ['Горячий чип: возможны жалобы (≥90°C).', 'Hot chip: complaints likely (≥90°C).'], w_heat2: ['Очень горячий чип: отказы и возвраты (≥105°C).', 'Very hot: failures and returns (≥105°C).'], w_heat3: ['Критический перегрев: высокий риск отзыва (≥120°C)!', 'Critical heat: high recall risk (≥120°C)!'],
    e_cacheTooBig: ['Кэш не помещается на кристалл.', 'The cache does not fit on the die.'], e_coreTooSmall: ['Слишком мало транзисторов на ядро — увеличьте кристалл или уменьшите кэш/ядра.', 'Too few transistors per core — enlarge the die or reduce cache/cores.'],
    e_tooManyCores: ['Корпус не поддерживает столько ядер.', 'Package cannot host that many cores.'], e_projSlots: ['Одновременно можно вести не более 3 проектов.', 'At most 3 projects at once.'], e_cash: ['Нужно хотя бы 10% стоимости разработки на счету.', 'You need at least 10% of the R&D cost in cash.'], e_tech: ['Технология не исследована.', 'Technology not researched.'],
    // progress
    noProjects: ['Нет активных проектов. Начните на вкладке «Проектирование».', 'No active projects. Start one in the “CPU Design” tab.'],
    progress: ['Прогресс', 'Progress'], eta: ['Осталось ~{d} дн.', '~{d} days left'], spent: ['Потрачено', 'Spent'], invest: ['Инвестиции в НИОКР', 'R&D investment'],
    investHint: ['×{m}: {c}/день, скорость ×{s}', '×{m}: {c}/day, speed ×{s}'], cancel: ['Отменить', 'Cancel'], confirmCancel: ['Отменить проект {name}? Потраченные деньги не вернутся.', 'Cancel project {name}? Spent money is lost.'],
    // products
    noProducts: ['Пока нет продуктов.', 'No products yet.'], filterAll: ['Все', 'All'], filterSale: ['В продаже', 'On sale'], filterOff: ['Сняты', 'Off market'],
    b_sale: ['В продаже', 'On Sale'], b_disc: ['Снят с продажи', 'Discontinued'], b_oos: ['Нет на складе', 'Out of Stock'], b_classic: ['Классика', 'Classic'], b_legendary: ['Легенда', 'Legendary'], b_recalled: ['Отозван', 'Recalled'],
    b_hot1: ['Жалобы на нагрев', 'Heat complaints'], b_hot2: ['Отказы', 'Failures'], b_hot3: ['Риск отзыва', 'Recall risk'],
    price: ['Цена', 'Price'], set: ['Задать', 'Set'], optPrice: ['Оптимальная цена под текущий рынок (макс. валовая прибыль)', 'Optimal price for the current market (max gross profit)'], discontinue: ['Снять', 'Discontinue'], resume: ['Вернуть', 'Resume'], del: ['Удалить', 'Delete'],
    stock: ['Склад', 'Stock'], salesDay: ['Продажи/день', 'Sales/day'], margin: ['Маржа', 'Margin'], totalSold: ['Продано', 'Total sold'], revenue: ['Выручка', 'Revenue'], profit: ['Прибыль', 'Profit'],
    lines: ['Линии', 'Lines'], linesHint: ['0 = авто (держит ~60 дней продаж) · сейчас {e} лин.', '0 = auto (keeps ~60 days of sales) · now {e} lines'], temp: ['Темп.', 'Temp'], age: ['{y} г.', '{y} yrs'],
    segShares: ['Доли по сегментам', 'Segment shares'], invWarn: ['Склад больше 180 дней продаж — уменьшите линии!', 'Stock exceeds 180 days of sales — reduce lines!'], confirmDelete: ['Удалить {name} из списка?', 'Remove {name} from the list?'],
    // market
    dailyDemand: ['Спрос в день', 'Daily demand'], refBudget: ['Ориентир цены', 'Reference price'], targetPerf: ['Ожидаемая производительность', 'Expected performance'],
    product: ['Продукт', 'Product'], vendor: ['Производитель', 'Vendor'], share: ['Доля', 'Share'], you: ['Вы', 'You'],
    // historical rivals
    nw_x86_ibnpc: ['12 августа 1981: IBN выпускает IBN PC на процессоре Intol 8088. Открытая архитектура и клоны быстро делают x86 стандартом ПК — под него пишут программы. Чипы x86 привлекательнее ({m}), офисные ПК подстёгивают спрос.', 'Aug 12, 1981: IBN launches the IBN PC on the Intol 8088. Its open design and the clones make x86 the PC standard, and software follows. x86 chips get more attractive ({m}); office PCs lift demand.'],
    nw_x86_second: ['Февраль 1982: IBN требует второго поставщика, и Intol подписывает с AMB договор second-source на 8086/8088. AMB входит в клуб x86 ({m}).', 'Feb 1982: IBN demands a second supplier, so Intol signs a second-source deal with AMB for the 8086/8088. AMB joins the x86 club ({m}).'],
    nw_x86_wintel: ['22 мая 1990: Microsoff выпускает Windoors 3.0. Связка «Wintel» (DOZ и Windoors работают только на x86) запирает рынок ПК на этой платформе ({m}).', 'May 22, 1990: Microsoff ships Windoors 3.0. The “Wintel” pairing (DOZ and Windoors run only on x86) locks the PC market into the platform ({m}).'],
    nw_x86_win95: ['24 августа 1995: старт Windoors 95 — ночные очереди у магазинов и бум домашних ПК. Спрос в среднем и бюджетном сегментах растёт, привязка к x86 усиливается ({m}).', 'Aug 24, 1995: Windoors 95 launches, with midnight queues and a home-PC boom. Mid-range and budget demand grows and the x86 lock-in tightens ({m}).'],
    x86ev_ibnpc: ['IBN PC на Intol 8088', 'IBN PC on the Intol 8088'], x86ev_wintel: ['Windoors 3.0 и «Wintel»', 'Windoors 3.0 and “Wintel”'], x86ev_win95: ['Бум Windoors 95', 'Windoors 95 boom'],
    x86Title: ['Платформа x86', 'x86 platform'],
    x86Text: ['Программы для ПК пишут под x86, поэтому чипы владельцев платформы привлекательнее при той же скорости и цене. Сейчас бонус x86: {m} (во встраиваемом сегменте — 30% от него). Держатели: {who}.', 'PC software targets x86, so the platform owners’ chips are more attractive at the same speed and price. Current x86 bonus: {m} (30% of it in embedded). Holders: {who}.'],
    e_x86: ['Лицензия x86 сейчас недоступна.', 'An x86 licence is not available now.'],
    x86R_second: ['Контракт второго поставщика', 'Second-source contract'], x86R_clone: ['Реверс-инжиниринг и суды', 'Clean-room clone and lawsuits'], x86R_buy: ['Покупка x86-стартапа', 'Buy an x86 start-up'],
    x86RD_second: ['IBN требует второго поставщика, Intol продаёт лицензию: {fee} сразу + {r}% роялти, {s}% бонуса x86.', 'IBN wants a second supplier, so Intol sells a licence: {fee} up front + {r}% royalty, {s}% of the x86 bonus.'],
    x86RD_clone: ['Чистая комната, как Cirix и AMB: {fee} на команду, без роялти, {s}% бонуса. Но Intol будет судиться: {legal}/мес. на юристов, через 2–4 года вердикт — победа (кросс-лицензия), мировая ($40M + 3% роялти) или запрет продаж x86 (~18%).', 'Clean-room design like Cirix and AMB: {fee} for the team, no royalty, {s}% of the bonus. Intol will sue: {legal}/mo in legal fees, verdict in 2–4 years — win (cross-licence), settlement ($40M + 3% royalty) or an x86 injunction (~18%).'],
    x86RD_buy: ['Купить стартап с готовой лицензией, как AMB купила Nexgem, а VIYA — Cirix и Centaur: {fee}, без роялти, {s}% бонуса.', 'Buy a start-up that already holds a licence, as AMB bought Nexgem and VIYA bought Cirix and Centaur: {fee}, no royalty, {s}% of the bonus.'],
    x86Do_second: ['Подписать за {fee}', 'Sign for {fee}'], x86Do_clone: ['Начать клон за {fee}', 'Start clone for {fee}'], x86Do_buy: ['Купить за {fee}', 'Buy for {fee}'],
    x86StFailed: ['проиграно в суде', 'lost in court'], x86StYours: ['ваш путь', 'your route'], x86StClosed: ['окно закрыто', 'window closed'], x86StSoon: ['откроется в {y}', 'opens {y}'],
    x86Have_second: ['Вы — второй поставщик x86 (бонус ×{m}, роялти {r}%).', 'You are an x86 second source (bonus ×{m}, royalty {r}%).'],
    x86Have_clone: ['Ваш x86-клон на рынке (бонус ×{m}, роялти {r}%).', 'Your x86 clone is on sale (bonus ×{m}, royalty {r}%).'],
    x86Have_buy: ['Вы владеете x86-лицензией купленного стартапа (бонус ×{m}).', 'You own the acquired start-up’s x86 licence (bonus ×{m}).'],
    x86SuitNow: ['Идёт суд с Intol (иск №{n}), юристы {c}/мес., вердикт примерно через {m} мес.', 'Litigation with Intol (suit #{n}), lawyers {c}/mo, verdict in about {m} mo.'],
    x86DoorNote: ['Войти в x86 можно только в эти три исторических окна. С 2000 года дверь закрыта навсегда.', 'You can join x86 only in these three historical windows. From 2000 the door is closed for good.'],
    x86DoorClosed: ['С 2000 года дверь в x86 закрыта навсегда.', 'Since 2000 the x86 door is closed for good.'],
    nw_x86_open_second: ['Окно x86 №1: IBN нужен второй поставщик процессоров для PC. Intol готова подписать контракт и с вами: {fee} + {r}% роялти, до конца 1985 г. (вкладка «Рынок»).', 'x86 window #1: IBN needs a second CPU supplier for the PC. Intol will sign with you too: {fee} + {r}% royalty, until the end of 1985 (Market tab).'],
    nw_x86_close_second: ['Intol больше не раздаёт лицензии второго поставщика: окно x86 через контракт закрыто.', 'Intol stops handing out second-source licences: the contract route into x86 is closed.'],
    nw_x86_open_clone: ['Окно x86 №2: можно сделать x86-клон методом «чистой комнаты», как Cirix и AMB. Дёшево ({fee}), но Intol будет судиться. Окно открыто до конца 1995 г.', 'x86 window #2: you can build a clean-room x86 clone, as Cirix and AMB did. Cheap ({fee}), but Intol will sue. Open until the end of 1995.'],
    nw_x86_close_clone: ['Патентная стена Intol слишком высока: путь в x86 через реверс-инжиниринг закрыт.', 'Intol’s patent wall is too high now: the reverse-engineering route into x86 is closed.'],
    nw_x86_open_buy: ['Окно x86 №3: мелкие x86-стартапы с лицензиями ищут покупателя (как Nexgem и Cirix). Цена около {fee}, до конца 1999 г.', 'x86 window #3: small x86 start-ups with licences are for sale (like Nexgem and Cirix). About {fee}, until the end of 1999.'],
    nw_x86_close_buy: ['Последние x86-стартапы проданы: VIYA забрала Cirix и Centaur.', 'The last x86 start-ups are sold: VIYA took Cirix and Centaur.'],
    nw_x86_closed: ['2000 год: дверь в x86 закрыта навсегда — новых лицензий больше не будет.', '2000: the x86 door is closed for good. There will be no new licences.'],
    nw_x86_got_second: ['Вы подписали с Intol контракт второго поставщика x86 за {fee}, роялти {r}% с продаж.', 'You signed an x86 second-source contract with Intol for {fee}, {r}% royalty on sales.'],
    nw_x86_got_clone: ['Ваша «чистая комната» выпустила x86-совместимое ядро ({fee}). Intol тут же подаёт в суд: юристы будут стоить {legal} в месяц.', 'Your clean room delivered an x86-compatible core ({fee}). Intol sues at once: lawyers will cost {legal} a month.'],
    nw_x86_got_buy: ['Вы купили x86-стартап вместе с лицензией за {fee}.', 'You bought an x86 start-up with its licence for {fee}.'],
    nw_x86_suit: ['Intol подаёт против вас новый патентный иск (№{n}).', 'Intol files another patent suit against you (#{n}).'],
    nw_x86_suit_win: ['Суд на вашей стороне: с Intol заключена кросс-лицензия, ваш x86 легален.', 'The court sides with you: a cross-licence with Intol makes your x86 legal.'],
    nw_x86_suit_settle: ['Мировая с Intol: вы платите {fee} и {r}% роялти, но продолжаете выпускать x86.', 'Settlement with Intol: you pay {fee} and {r}% royalty but keep making x86.'],
    nw_x86_suit_lose: ['Суд запретил ваш x86-клон: чипы теряют совместимость с программами для ПК.', 'The court bans your x86 clone: your chips lose PC software compatibility.'],
    x_legal: ['Юристы и x86', 'Legal & x86'],
    x_royalty: ['Лицензия x86', 'x86 licence'],
    histRivals: ['Исторические конкуренты', 'Historical rivals'],
    histRivalsDesc: ['Пародии на реальных производителей (Intol, AMB, Motorala, Zilag, Qualcon…) выходят на рынок и уходят с него примерно в исторические годы и выпускают процессоры с реальными характеристиками. Выключите — будут четыре вымышленных процедурных конкурента.', 'Parodies of real chipmakers (Intol, AMB, Motorala, Zilag, Qualcon…) enter and leave around their historical years and release CPUs with real specs. Turn off for four fictional procedural rivals.'],
    histRivalsSet: ['Применяется к новым играм.', 'Applies to new games.'],
    lineups: ['Линейки конкурентов', 'Rival line-ups'],
    lineupsNote: ['Реальные характеристики чипов; цена — стартовая (историческая, в долларах 2026) → текущая. * — оценка (нет точных данных). Производительность — модель игры, откалиброванная по опубликованным MIPS.', 'Real chip specs; price is launch (historical, in 2026 dollars) → current. * = estimate (no exact data). Performance is the game model calibrated to published MIPS.'],
    yearCol: ['Год', 'Year'], nodeCol: ['Техпроцесс', 'Node'], transCol: ['Транзисторы', 'Transistors'], dieCol: ['Кристалл', 'Die'], clockCol: ['Частота', 'Clock'],
    coresCol: ['Ядра/потоки', 'Cores/threads'], cacheCol: ['Кэш', 'Cache'], priceCol: ['Цена', 'Price'], estimated: ['оценка', 'estimate'],
    upcomingRivals: ['Ещё выйдут на рынок', 'Entering later'],
    statusSoon: ['выйдет в {y}', 'enters {y}'], statusLeft: ['ушла в {y}: {why}', 'left {y}: {why}'],
    why_focus: ['сменила профиль', 'changed focus'], why_spinoff: ['выделена в отдельную компанию', 'spun off'], why_absorbed: ['поглощена', 'absorbed'],
    why_fade: ['потеряла рынок', 'faded out'], why_lostClient: ['потеряла ключевого клиента', 'lost its key client'], why_acquired: ['куплена {by}', 'acquired by {by}'],
    why_licensing: ['ушла в лицензирование', 'moved to licensing'],
    n_chronicle: ['Хроника', 'Chronicle'],
    legacySave: ['Сохранение старого формата (v{v}): загружено с вымышленными конкурентами, без исторических линеек.', 'Older save format (v{v}): loaded with fictional rivals, no historical line-ups.'],
    nw_hist_launch: ['{r} выпускает {name}: {node}, {clock}, {cores} ядер/потоков, {perf}, {price}.', '{r} launches {name}: {node}, {clock}, {cores} cores/threads, {perf}, {price}.'],
    nw_hist_enter: ['{r} выходит на рынок процессоров.', '{r} enters the CPU market.'],
    nw_hist_delay: ['{r} откладывает выпуск {name} — рынок за вами.', '{r} delays {name} — you own the market.'],
    nw_hist_cancel: ['{r} без денег и отменяет {name}.', '{r} is out of cash and cancels {name}.'],
    nw_hist_exit_focus: ['{r} уходит с рынка процессоров общего назначения и меняет профиль.', '{r} leaves the general-purpose CPU market to focus elsewhere.'],
    nw_hist_exit_spinoff: ['Полупроводниковое подразделение {r} выделено в отдельную компанию и уходит с рынка CPU.', '{r} spins off its chip business and leaves the CPU market.'],
    nw_hist_exit_absorbed: ['{r} поглощена владельцем и больше не продаёт процессоры.', '{r} is absorbed by its owner and stops selling CPUs.'],
    nw_hist_exit_fade: ['{r} теряет рынок и сворачивает выпуск процессоров.', '{r} fades out of the CPU market.'],
    nw_hist_exit_lostClient: ['{r} потеряла ключевого клиента и уходит с рынка CPU.', '{r} loses its key client and leaves the CPU market.'],
    nw_hist_exit_acquired: ['{r} куплена {by}.', '{r} is acquired by {by}.'],
    nw_hist_exit_licensing: ['{r} прекращает выпуск чипов и уходит в лицензирование.', '{r} stops making chips and moves to licensing.'],
    competitors: ['Конкуренты', 'Competitors'], activeProducts: ['Продуктов', 'Active products'], latestProduct: ['Последний продукт', 'Latest product'], brand: ['Бренд', 'Brand'], bankruptTag: ['банкрот', 'bankrupt'],
    shareHistory: ['История долей рынка', 'Market share history'], allSegments: ['Все сегменты', 'All segments'], cannibal: ['Ваши продукты конкурируют и друг с другом: новый чип забирает долю у старого.', 'Your products also compete with each other: a new chip takes share from your old ones.'],
    // marketing
    campaigns: ['Рекламные кампании', 'Marketing campaigns'], oneAtATime: ['Одновременно может идти только одна кампания.', 'Only one campaign can run at a time.'],
    activeCampaign: ['Идёт кампания', 'Active campaign'], launch: ['Запустить', 'Launch'], duration: ['Длительность', 'Duration'], demandBoost: ['Спрос', 'Demand'], brandGain: ['Бренд', 'Brand'], fromYear: ['с {y} г.', 'from {y}'],
    // factory
    waferFab: ['Фабрика пластин', 'Wafer Fab'], prodLines: ['Производственные линии', 'Production lines'], monthlyCap: ['Мощность в месяц', 'Monthly capacity'], waferSize: ['Диаметр пластины', 'Wafer size'],
    dailyOpex: ['Расходы в день', 'Daily operating cost'], utilization: ['Загрузка', 'Utilization'], expand: ['Расширить', 'Expand'], newLines: ['Новых линий', 'New lines'], costLbl: ['Стоимость', 'Cost'],
    sellLines: ['Продать линии', 'Sell lines'], sell: ['Продать', 'Sell'], recoup: ['Выручка', 'Recoup'], inventoryValue: ['Стоимость склада', 'Inventory value'], allocation: ['Распределение линий', 'Line allocation'],
    waferNote: ['Диаметр пластины растёт с новыми техпроцессами: больше кристаллов с пластины, но дороже линии.', 'Wafer size grows with newer processes: more dies per wafer, but pricier lines.'], auto: ['авто', 'auto'],
    // finance
    finOverview: ['Финансовый обзор', 'Financial overview'], range: ['Период', 'Range'], lastYear: ['Год', 'Last year'], last5: ['5 лет', '5 years'], all: ['Всё', 'All'],
    loanLimit: ['Кредитный лимит', 'Loan limit'], monthIncome: ['Доход за месяц', 'Monthly income'], monthExpense: ['Расходы за месяц', 'Monthly expense'],
    bankLoan: ['Банковский кредит', 'Bank loan'], amount: ['Сумма', 'Amount'], takeLoan: ['Взять', 'Borrow'], repay: ['Погасить', 'Repay'], dailyInterest: ['Ставка: {r}% в день (~{y}% годовых)', 'Interest: {r}% per day (~{y}% a year)'],
    pnl: ['Отчёт о прибылях и убытках', 'Profit & loss'], month: ['Месяц', 'Month'], income: ['Доход', 'Income'], expense: ['Расход', 'Expense'], net: ['Итог', 'Net'],
    x_sales: ['Продажи', 'Sales'], x_design: ['Разработка CPU', 'CPU design'], x_research: ['Исследования', 'Research'], x_lab: ['Лаборатория', 'Lab budget'], x_wafers: ['Производство (пластины, корпуса, тест)', 'Production (wafers, packaging, test)'], x_fab: ['Содержание фабрики', 'Fab upkeep'], x_overhead: ['Накладные (офис, продажи)', 'Overhead (HQ, sales)'],
    x_marketing: ['Маркетинг', 'Marketing'], x_interest: ['Проценты', 'Interest'], x_holding: ['Хранение склада', 'Inventory holding'], x_recalls: ['Возвраты и отзывы', 'Returns & recalls'], x_expansion: ['Расширение фабрики', 'Fab expansion'], x_tax: ['Налог на прибыль', 'Income tax'],
    cumStats: ['Итоги', 'Cumulative statistics'], cpusDeveloped: ['Разработано CPU', 'CPUs developed'], cpusSold: ['Продано CPU', 'CPUs sold'], totalRevenue: ['Общая выручка', 'Total revenue'], peakCash: ['Пик денег', 'Peak cash'], score: ['Очки', 'Score'],
    charts: ['Графики', 'Charts'], ch_cash: ['Деньги', 'Cash'], ch_val: ['Оценка компании', 'Valuation'], ch_rev: ['Накопленная выручка', 'Cumulative revenue'], ch_score: ['Очки', 'Score'], ch_valShare: ['Доли в общей оценке', 'Valuation share'], ch_valShareHist: ['Изменение долей оценки', 'Valuation share changes'],
    noData: ['Данных пока нет', 'No data yet'],
    // news
    n_all: ['Все', 'All'], n_company: ['Компания', 'Company'], n_rivals: ['Конкуренты', 'Rivals'], n_world: ['Мир', 'World'], n_reports: ['Отчёты', 'Reports'],
    // settings / saves
    language: ['Язык', 'Language'], autosave: ['Автосохранение раз в год', 'Autosave every year'], saveSlot: ['Слот сохранения', 'Save slot'], close: ['Закрыть', 'Close'],
    saveLoad: ['Сохранения', 'Saves'], slot: ['Слот {n}', 'Slot {n}'], empty: ['Пусто', 'Empty'], saveHere: ['Сохранить сюда', 'Save here'], load: ['Загрузить', 'Load'], export: ['Экспорт', 'Export'], import: ['Импорт JSON', 'Import JSON'], clearAll: ['Удалить все', 'Clear all'],
    confirmClear: ['Удалить все сохранения?', 'Delete all saves?'], confirmOverwrite: ['Перезаписать слот {n}?', 'Overwrite slot {n}?'], confirmMenu: ['Выйти в главное меню? Несохранённый прогресс пропадёт.', 'Return to the main menu? Unsaved progress will be lost.'],
    yes: ['Да', 'Yes'], no: ['Нет', 'No'], ok: ['OK', 'OK'], importFail: ['Не удалось прочитать файл сохранения.', 'Could not read the save file.'], oldSave: ['Сохранение версии {v} несовместимо с v2 (новая экономика в долларах 2026 г.) — начните новую игру.', 'Save from version {v} is incompatible with v2 (new 2026-dollar economy) — please start a new game.'], importOk: ['Импортировано в слот {n}.', 'Imported into slot {n}.'],
    saved: ['Сохранено (слот {n})', 'Saved (slot {n})'], autosaved: ['Автосохранение (слот {n})', 'Autosaved (slot {n})'], storageFail: ['Хранилище браузера недоступно — используйте экспорт.', 'Browser storage unavailable — use export.'],
    // game over
    gameOver: ['Игра окончена', 'Game Over'], bankrupt: ['Банкротство', 'Bankruptcy'], bankruptText: ['Компания {name} 60 дней не могла расплатиться по счетам и объявлена банкротом.', '{name} could not pay its bills for 60 days and was declared bankrupt.'],
    endText: ['Наступил 2030 год. Вот чего добилась {name}:', 'It is 2030. Here is what {name} achieved:'], finalRank: ['Место по оценке', 'Valuation rank'], grade: ['Итоговый рейтинг', 'Grade'],
    keepPlaying: ['Играть дальше', 'Keep playing'], toMenu: ['В главное меню', 'Main menu'], date2: ['Дата', 'Date'],
    // toasts
    toast_launch: ['{name} поступил в продажу!', '{name} is now on sale!'], toast_research: ['Исследование завершено: {name}', 'Research complete: {name}'], toast_recall: ['{name} отозван из-за перегрева!', '{name} recalled due to overheating!'],
    toast_negative: ['Деньги ушли в минус!', 'Cash went negative!'], toast_negative2: ['30 дней в минусе — до банкротства 30 дней!', '30 days in the red — 30 days to bankruptcy!'],
    notEnoughCash: ['Не хватает денег', 'Not enough cash'], overLimit: ['Превышен кредитный лимит', 'Over the loan limit'],
    seg_high: ['Флагманы', 'High-end'], seg_mid: ['Средний класс', 'Mid-range'], seg_low: ['Бюджетный', 'Budget'], seg_emb: ['Промышленный/встраиваемый', 'Industrial/Embedded'],
    // news templates
    nw_founded: ['{founder} основал(а) компанию {name}. Начинаем с техпроцесса 10 мкм.', '{founder} founded {name}. We start on a 10 µm process.'],
    nw_tip_start: ['Совет: спроектируйте первый процессор на вкладке «Проектирование» — стандартные настройки уже прибыльны.', 'Tip: design your first CPU in the “CPU Design” tab — the default settings are already profitable.'],
    nw_research_start: ['Начато исследование: {name} ({cost}).', 'Research started: {name} ({cost}).'], nw_research_done: ['Исследование завершено: {name}.', 'Research complete: {name}.'],
    nw_design_start: ['Начата разработка {name}: {days} дн., около {cost}.', 'Started designing {name}: {days} days, about {cost}.'], nw_design_cancel: ['Проект {name} отменён (потрачено {spent}).', 'Project {name} cancelled ({spent} spent).'],
    nw_launch: ['{name} выпущен! Производительность {perf}, цена {price}.', '{name} launched! Performance {perf}, price {price}.'],
    nw_discontinued: ['{name} снят с продажи.', '{name} discontinued.'], nw_resumed: ['{name} снова в продаже.', '{name} is back on sale.'], nw_auto_retire: ['{name} автоматически снят: 120 дней без продаж.', '{name} auto-retired after 120 days without sales.'],
    nw_campaign_start: ['Запущена кампания «{name}» ({cost}).', 'Campaign “{name}” launched ({cost}).'], nw_campaign_end: ['Кампания «{name}» завершена.', 'Campaign “{name}” finished.'],
    nw_fab_expand: ['Фабрика расширена на {n} лин. ({cost}).', 'Fab expanded by {n} lines ({cost}).'], nw_fab_sell: ['Продано {n} лин. за {cash}.', 'Sold {n} lines for {cash}.'],
    nw_loan: ['Получен кредит {a}.', 'Borrowed {a}.'], nw_repay: ['Погашено {a} долга.', 'Repaid {a} of debt.'],
    nw_heat1: ['Покупатели жалуются на нагрев {name} ({t}°C).', 'Customers complain that {name} runs hot ({t}°C).'], nw_heat2: ['Массовые отказы {name} ({t}°C): возвраты на {cost}.', 'Widespread {name} failures ({t}°C): {cost} in returns.'],
    nw_recall: ['ОТЗЫВ: {name} отозван из-за перегрева. Затраты {cost}, репутация пострадала.', 'RECALL: {name} recalled over overheating. Cost {cost}, reputation damaged.'],
    nw_cash_negative: ['Деньги на счёте ушли в минус! У вас 60 дней, чтобы исправить ситуацию.', 'Cash is negative! You have 60 days to fix it.'], nw_bankrupt: ['Компания объявлена банкротом.', 'The company was declared bankrupt.'],
    nw_year_report: ['Итоги {y} года: оценка компании {val}, {pos}-е место из {n}.', '{y} results: valuation {val}, rank {pos} of {n}.'], nw_game_end: ['Наступил 2030 год — подведём итоги!', 'It is 2030 — time for the final results!'],
    nw_rival_launch: ['{r} выпускает {name}: {perf}, {price}.', '{r} launches {name}: {perf}, {price}.'], nw_rival_react: ['{r} отвечает на ваш успех: снижает цены и выпускает {name} ({perf}, {price}).', '{r} answers your success: cuts prices and launches {name} ({perf}, {price}).'],
    nw_rival_ad: ['{r} запускает рекламную кампанию на {cost}.', '{r} starts an ad campaign worth {cost}.'], nw_rival_expand: ['{r} строит новую фабрику.', '{r} builds a new fab.'], nw_rival_bankrupt: ['{r} обанкротилась и уходит с рынка!', '{r} went bankrupt and leaves the market!']
  };
  CT.STR = STR;

  CT.t = function (key, p) {
    var e = STR[key], s = e ? e[CT.lang === 'en' ? 1 : 0] : key;
    if (p) s = s.replace(/\{(\w+)\}/g, function (m, k) { return p[k] !== undefined ? p[k] : m; });
    return s;
  };
  CT.techName = function (cat, id) {
    var en = CT.lang === 'en';
    if (cat === 'node') { var n = CT.nodeById(id); return en ? n.labelEn : n.label; }
    if (cat === 'trans') { var t = CT.transById(id); return (!en && t.nameRu) || t.name; }
    if (cat === 'pkg') return CT.pkgById(id).name;
    if (cat === 'arch') { var a = CT.archById(id); return (!en && a.nameRu) || a.name; }
    return id;
  };
  CT.segName = function (id) { return CT.t('seg_' + id); };
  CT.mktName = function (id) { var m = CT.MARKETING.filter(function (x) { return x.id === id; })[0]; return m ? (CT.lang === 'en' ? m.name : m.nameRu) : id; };
  CT.rivalName = function (S, id) { if (id === 'you') return S.company.name; var r = S.rivals.filter(function (x) { return x.id === id; })[0]; return r ? r.name : id; };
  CT.newsText = function (S, n) {
    var p = Object.assign({}, n.p);
    if (n.k === 'world') { var e = CT.WORLD_EVENTS[p.i]; return e ? e[CT.lang === 'en' ? 'en' : 'ru'] : ''; }
    if (n.k === 'flavour') { return CT.FLAVOUR[CT.lang === 'en' ? 'en' : 'ru'][p.i] || ''; }
    if (p.cat && p.id) p.name = CT.techName(p.cat, p.id);
    if (n.k.indexOf('campaign') === 0) p.name = CT.mktName(p.id);
    return CT.t('nw_' + n.k, p);
  };
  CT.toastText = function (ev) {
    var p = Object.assign({}, ev.p || {});
    if (p.cat && p.id) p.name = CT.techName(p.cat, p.id);
    return CT.t(ev.k, p);
  };
})(typeof window !== 'undefined' ? window : globalThis);
