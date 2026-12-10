import type { WorldEventDef } from './types';

/**
 * Мировые события, которые видны как плашки на обзоре и двигают спрос.
 * Даты и масштаб сверены с историей; в `src` — короткий источник.
 * Имена компаний/продуктов — пародии (IBN, Intol, Appel, Windoors, Microsoff).
 *
 * Старые сохранения хранили событие как индекс в этом массиве. Если у новости
 * или живого события нет `id`, смотрим LEGACY_WORLD_INDEX.
 */
export const LEGACY_WORLD_INDEX = [
  'oil73', 'home77', 'ibmpc', 'dram85', 'win95', 'dotcom99', 'rec01', 'iphone07', 'gfc08', 'covid20', 'ai23',
] as const;

export const WORLD_EVENTS: WorldEventDef[] = [
  {
    id: 'oil73', y: 1973, m: 10, days: 300, mult: { all: 0.85 },
    ru: 'Нефтяной кризис: спрос на электронику снизился.',
    en: 'Oil crisis: electronics demand falls.',
    src: 'First oil shock, Oct 1973; 1974–75 recession. 15% demand cut for ~10 months.',
  },
  {
    id: 'altair', y: 1975, m: 1, days: 300, mult: { low: 1.2, mid: 1.1, emb: 1.1 },
    ru: 'Журнал публикует компьютер Altair 8800 на Intol 8080: начинается рынок любительских микрокомпьютеров.',
    en: 'A magazine kit computer, the Altair 8800 on the Intol 8080, kicks off the hobbyist microcomputer market.',
    src: 'Popular Electronics Jan 1975 (Altair 8800). 8080 launched Apr 1974. Small hobbyist market — modest boost.',
  },
  {
    id: 'home77', y: 1977, m: 6, days: 540, mult: { low: 1.3, mid: 1.2 },
    ru: '«Троица» 1977 года: Appel II, Commodore PET и Tandy TRS-80. Бум домашних компьютеров, бюджетный и средний сегменты растут.',
    en: 'The 1977 Trinity: Appel II, Commodore PET and Tandy TRS-80. Home-computer boom lifts budget and mid-range demand.',
    src: 'Apple II May 1977, PET Oct 1977, TRS-80 Aug 1977. Existing 1.3/1.2 for 18 months kept.',
  },
  {
    id: 'oil79', y: 1980, m: 1, days: 270, mult: { all: 0.9 },
    ru: 'Второй нефтяной шок и рецессия 1980 года слегка подрезают спрос.',
    en: 'The second oil shock and the 1980 recession trim demand a little.',
    src: '1979 oil shock, US recession Jan–July 1980. Milder than 1973: −10% for 9 months.',
  },
  {
    id: 'ibmpc', y: 1981, m: 8, days: 720, mult: { mid: 1.3, high: 1.2 },
    ru: 'IBN PC на Intol 8088: персональный компьютер становится офисным стандартом.',
    en: 'The IBN PC on the Intol 8088 makes the personal computer an office standard.',
    x86Replaces: true,
    src: 'IBM PC launched 12 Aug 1981. In historical mode the x86 IBN-PC event supplies the same demand shock.',
  },
  {
    id: 'mac84', y: 1984, m: 1, days: 360, mult: { mid: 1.1, high: 1.15 },
    ru: 'Appel выпускает Mackintosh: графический интерфейс поднимает спрос на мощные 16/32-битные процессоры.',
    en: 'Appel launches the Mackintosh: a graphical UI lifts demand for faster 16/32-bit CPUs.',
    src: 'Macintosh, 24 Jan 1984, 68000. Influential but not IBM-PC volume — modest mid/high bump for 12 months.',
  },
  {
    id: 'dram85', y: 1985, m: 3, days: 360, mult: { all: 0.82 },
    ru: 'Кризис полупроводников: японский демпинг DRAM обрушил цены на память, отрасль сокращает закупки.',
    en: 'Semiconductor slump: Japanese DRAM dumping crashes memory prices and the industry cuts purchases.',
    src: '1985 US semiconductor recession; SIA sales fell ~19% in 1985. 0.82 for 12 months replaces the old milder 0.9 / 8 months.',
  },
  {
    id: 'inteldram', y: 1985, m: 10, days: 180, mult: {},
    ru: 'Intol уходит с рынка DRAM и ставит всё на процессоры.',
    en: 'Intol exits the DRAM market and bets the company on microprocessors.',
    src: 'Intel formally exited DRAM in Oct 1985 (Grove/Moore). News badge, no extra demand shock (already in dram85).',
  },
  {
    id: 'usjapan86', y: 1986, m: 9, days: 300, mult: { mid: 0.94, low: 0.94 },
    ru: 'Соглашение США и Японии по полупроводникам: пол цены на память, компьютеры дорожают, спрос чуть слабеет.',
    en: 'The US–Japan Semiconductor Agreement sets memory floor prices; computers get dearer and demand softens a little.',
    src: 'Agreement signed Sep 1986; DRAM floor prices raised OEMs’ BOM. Mild mid/low dip for 10 months.',
  },
  {
    id: 'sematech87', y: 1987, m: 8, days: 360, mult: {},
    ru: 'Американские чипмейкеры и власть запускают SEMATECH — консорциум, чтобы догнать Японию в производстве.',
    en: 'US chipmakers and the government launch SEMATECH, a consortium to catch up with Japan in manufacturing.',
    src: 'SEMATECH incorporated 1987, operational 1988 in Austin. Industrial-policy news; no instant demand effect.',
  },
  {
    id: 'win31', y: 1992, m: 4, days: 600, mult: { mid: 1.18, low: 1.12 },
    ru: 'Windoors 3.1 делает графическую оболочку массовой: начинается бум домашних и офисных ПК 1990-х.',
    en: 'Windoors 3.1 makes a graphical shell mainstream and starts the 1990s PC boom.',
    src: 'Windows 3.1, 6 Apr 1992. Fills the gap after Windoors 3.0 (May 1990 x86 event) and before Windoors 95.',
  },
  {
    id: 'win95', y: 1995, m: 8, days: 540, mult: { mid: 1.25, low: 1.2 },
    ru: 'Старт Windoors 95: ночные очереди и бум домашних ПК.',
    en: 'Windoors 95 launches, with midnight queues and a home-PC boom.',
    x86Replaces: true,
    src: 'Windows 95, 24 Aug 1995. In historical mode the x86 win95 event supplies the same demand shock.',
  },
  {
    id: 'asia97', y: 1997, m: 7, days: 400, mult: { all: 0.9 },
    ru: 'Азиатский финансовый кризис бьёт по спросу на память и компьютеры.',
    en: 'The Asian financial crisis hits demand for memory and PCs.',
    src: 'Crisis from Jul 1997 (Thailand); 1998 world semiconductor sales fell ~8–10% (SIA). −10% for ~13 months.',
  },
  {
    id: 'dotcom99', y: 1999, m: 1, days: 450, mult: { high: 1.35, mid: 1.2 },
    ru: 'Доткомовая лихорадка: серверы и ПК раскупают.',
    en: 'Dot-com fever: servers and PCs fly off shelves.',
    src: 'Late-1990s capex boom; 450 days from Jan 1999 ends around the Nasdaq peak (10 Mar 2000).',
  },
  {
    id: 'bust00', y: 2000, m: 4, days: 330, mult: { high: 0.82, mid: 0.9 },
    ru: 'Крах доткомов: компании замораживают закупки серверов и ПК.',
    en: 'The dot-com bust: companies freeze server and PC purchases.',
    src: 'Nasdaq peaked 10 Mar 2000; capex cuts through 2000. Hands off to the 2001 recession event.',
  },
  {
    id: 'rec01', y: 2001, m: 3, days: 420, mult: { high: 0.7, mid: 0.85 },
    ru: 'Рецессия и крах доткомов: корпорации урезают ИТ-бюджеты.',
    en: 'Recession and the dot-com crash: companies slash IT budgets.',
    src: 'NBER recession Mar–Nov 2001, 9/11. High-end −30%, mid −15% for 14 months (same scale as before, start moved from April to March).',
  },
  {
    id: 'iphone07', y: 2007, m: 6, days: 900, mult: { emb: 1.35 },
    ru: 'Appel выпускает смартфон: эпоха карманных компьютеров, встраиваемые чипы нарасхват.',
    en: 'Appel launches a smartphone: the pocket-computer era, and embedded chips are in high demand.',
    src: 'iPhone, 29 Jun 2007. 900-day embedded boom kept (through late 2009, overlapping the 2008 crisis).',
  },
  {
    id: 'gfc08', y: 2008, m: 9, days: 360, mult: { all: 0.78 },
    ru: 'Мировой финансовый кризис бьёт по спросу.',
    en: 'The global financial crisis hits demand.',
    src: 'Lehman failed 15 Sep 2008. −22% for 12 months; PC units fell mid-single digits in 2009, semiconductors more.',
  },
  {
    id: 'thai11', y: 2011, m: 10, days: 150, mult: { mid: 0.9, low: 0.88, high: 0.95 },
    ru: 'Наводнение в Таиланде остановило заводы жёстких дисков: сборка ПК буксует.',
    en: 'Thailand floods shut hard-drive plants and stall PC assembly.',
    src: 'Oct 2011 floods; WD/Seagate plants; ~40% of HDD output hit. PC shipments weak in Q4 2011–Q1 2012. ~5 months.',
  },
  {
    id: 'memory18', y: 2018, m: 1, days: 270, mult: { high: 1.12, mid: 0.92, low: 0.9 },
    ru: 'Дорогая память и криптобум: обычные ПК дорожают и продаются хуже, дата-центры наоборот наращивают закупки.',
    en: 'Expensive memory and a crypto boom: everyday PCs get dearer and sell worse, while data centres buy more.',
    src: 'DRAM contract prices peaked 2017–18; crypto GPU/server demand. PC units soft, server/high-end firmer. 9 months.',
  },
  {
    id: 'covid20', y: 2020, m: 4, days: 800, mult: { all: 1.25 },
    ru: 'Удалёнка и дефицит чипов: спрос бьёт рекорды.',
    en: 'Remote work and a chip shortage: record demand.',
    src: 'COVID WFH demand from spring 2020; shortage peaked 2021 and eased mid-2022. Extended from 540 to 800 days (~Jun 2022). +25% kept.',
  },
  {
    id: 'chipsact', y: 2022, m: 8, days: 360, mult: {},
    ru: 'В США принимают закон CHIPS: субсидии на строительство фабрик и исследования.',
    en: 'The US CHIPS Act becomes law: subsidies for new fabs and research.',
    src: 'CHIPS and Science Act signed 9 Aug 2022. Industrial policy; demand effect is years later — news badge only.',
  },
  {
    id: 'export22', y: 2022, m: 10, days: 300, mult: { high: 0.92 },
    ru: 'Экспортные ограничения на передовые чипы сужают рынок флагманов.',
    en: 'Export controls on advanced chips narrow the flagship market.',
    src: 'US BIS rules, 7 Oct 2022, restricted advanced GPU/AI and leading-edge chips to China. Mild high-end dip for 10 months.',
  },
  {
    id: 'ai23', y: 2023, m: 1, days: 1500, mult: { high: 1.4, mid: 1.1 },
    ru: 'Бум ИИ: дата-центры скупают мощные процессоры, подтягивается и средний сегмент.',
    en: 'AI boom: data centres buy every fast CPU, and mid-range demand follows.',
    src: 'ChatGPT Nov 2022, wider boom in 2023. High +40% kept; mid +10% added for workstation spillover. ~4 years.',
  },
];

export function worldEventById(id: string | undefined | null): WorldEventDef | undefined {
  if (!id) return undefined;
  return WORLD_EVENTS.find((e) => e.id === id);
}

/** Разбор события из новости или живой плашки, в том числе старых сохранений с одним индексом. */
export function worldEventOf(ref: { id?: string; i?: number } | undefined | null): WorldEventDef | undefined {
  if (!ref) return undefined;
  const byId = worldEventById(ref.id);
  if (byId) return byId;
  if (ref.i == null || ref.i < 0) return undefined;
  if (ref.id == null && ref.i < LEGACY_WORLD_INDEX.length) return worldEventById(LEGACY_WORLD_INDEX[ref.i]);
  return WORLD_EVENTS[ref.i];
}

/**
 * T-28 (audit 058 #13): years each flavour line may appear in (same index as FLAVOUR). Garage computers from the
 * Homebrew Computer Club (1975); the divide bug is the Pentium FDIV (Nov 1994); «Moore's law is tired» — the end of
 * Dennard scaling (~2005); VC money for AI-accelerator start-ups follows Google's TPU (2016).
 */
export const FLAVOUR_YEARS: readonly (readonly [number, number])[] = [
  [1971, 2100], [1975, 1990], [1971, 2100], [1971, 2100], [1971, 2100], [1971, 2100],
  [1971, 2100], [1971, 2100], [1994.9, 2100], [2005, 2100], [2016, 2100], [1971, 2100],
];

export const FLAVOUR: { ru: string[]; en: string[] } = {
  ru: [
    'Аналитики спорят, сколько транзисторов поместится на кристалл через 10 лет.',
    'Студенты собрали компьютер в гараже и мечтают о собственном чипе.',
    'Журнал «Электроника» сравнил процессоры года.',
    'Инженеры жалуются на нехватку чистых комнат.',
    'Цены на кремниевые пластины слегка выросли.',
    'Конференция по полупроводникам собрала рекордную аудиторию.',
    'Новый компилятор ускоряет программы на 5%.',
    'Профсоюз монтажников требует повышения зарплат.',
    'Хакеры нашли ошибку в инструкции деления у одного из конкурентов.',
    'Эксперты: «закон Мура жив, но устал».',
    'Венчурные фонды присматриваются к стартапам в области ИИ-ускорителей.',
    'Поставщик литографов объявил о задержке поставок.',
  ],
  en: [
    'Analysts debate how many transistors will fit on a die in ten years.',
    'Students built a computer in a garage and dream of their own chip.',
    'Electronics Monthly compares the processors of the year.',
    'Engineers complain about a shortage of cleanrooms.',
    'Silicon wafer prices edged up.',
    'The semiconductor conference drew a record crowd.',
    'A new compiler makes programs 5% faster.',
    'The assembly-line union demands a raise.',
    'Hackers found a bug in a rival’s divide instruction.',
    'Experts: “Moore’s law is alive, but tired.”',
    'VC funds eye AI-accelerator start-ups.',
    'A lithography supplier announced shipment delays.',
  ],
};
