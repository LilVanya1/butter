export type GlossaryId =
  | 'mark'
  | 'lineup'
  | 'series'
  | 'model'
  | 'derivative'
  | 'revision'
  | 'grade'
  | 'node'
  | 'package'
  | 'frontier';

export interface GlossaryEntry {
  id: GlossaryId;
  ru: string;
  en: string;
  /** Canonical stem/word enforced across UI tabs. */
  defRu: string;
  defEn: string;
}

/**
 * 0.0.6b: single RU/EN terminology source of truth across tabs, tooltips, and the knowledge catalog.
 * Strict separation: «марка» = company brand, «серия» = product family, «бренд» = company reputation (0..100).
 */
export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: 'mark',
    ru: 'Марка',
    en: 'Brand mark',
    defRu: 'Торговая марка компании (по умолчанию — название компании), под которой выпускаются линейки и серии.',
    defEn: 'The company trade name (by default the company name) under which line-ups and series are sold.',
  },
  {
    id: 'lineup',
    ru: 'Линейка',
    en: 'Product line',
    defRu: 'Необязательное позиционирование внутри марки (например, для рабочих станций, массовых ПК или серверов).',
    defEn: 'Optional positioning tier within a brand mark (for example, workstation, mainstream, or server).',
  },
  {
    id: 'series',
    ru: 'Серия',
    en: 'Series',
    defRu: 'Семейство процессоров с общей архитектурой, шаблоном имени, нумерацией моделей и репутацией серии.',
    defEn: 'A CPU family sharing an architecture, naming template, model numbering, and series reputation.',
  },
  {
    id: 'model',
    ru: 'Модель',
    en: 'Model',
    defRu: 'Конкретный серийный продукт (SKU) с заданной частотой, кэшем, числом ядер, корпусом и ценой.',
    defEn: 'A concrete shipping product (SKU) with fixed clock speed, cache, core count, package, and price.',
  },
  {
    id: 'derivative',
    ru: 'Производная',
    en: 'Derivative',
    defRu: 'Новый продукт на базе уже выпущенного ядра (перенос на новый техпроцесс, урезанный кэш или частота) со скидкой на разработку.',
    defEn: 'A new design reusing a shipped core (process shrink, cut-down cache, or clock bump) at reduced R&D time and cost.',
  },
  {
    id: 'revision',
    ru: 'Ревизия',
    en: 'Revision',
    defRu: 'Новый степпинг того же кристалла без смены техпроцесса и кэша: уточнение частоты, питания или сокета.',
    defEn: 'A new stepping of the same die without changing process node or caches: retuned clock, cooling, or socket.',
  },
  {
    id: 'grade',
    ru: 'Градация',
    en: 'Speed grade',
    defRu: 'Частотный вариант (биннинг) одного кристалла после тестирования пластин: быстрые кристаллы дороже, медленные дешевле.',
    defEn: 'A frequency bin sorted from the same tested silicon: faster dies command higher prices, slower bins serve lower tiers.',
  },
  {
    id: 'node',
    ru: 'Техпроцесс',
    en: 'Process node',
    defRu: 'Литографическая норма производства (от 10 мкм до 1,4 нм), задающая плотность транзисторов, частоту и стоимость пластины.',
    defEn: 'Semiconductor manufacturing node (10 µm down to 1.4 nm) determining transistor density, clock ceiling, and wafer cost.',
  },
  {
    id: 'package',
    ru: 'Корпус',
    en: 'Package',
    defRu: 'Физический корпус микросхемы (DIP, PLCC, PGA, BGA, LGA, MCM/3D), ограничивающий площадь кристалла, число ядер и теплоотвод.',
    defEn: 'Physical chip carrier (DIP, PLCC, PGA, BGA, LGA, MCM/3D) capping maximum die area, core count, and thermal dissipation.',
  },
  {
    id: 'frontier',
    ru: 'Фронтир',
    en: 'Frontier',
    defRu: 'Максимальная производительность среди серийных микропроцессоров общего назначения на текущую дату.',
    defEn: 'Peak performance among shipping general-purpose microprocessors on the current date.',
  },
] as const;

export const GLOSSARY_BY_ID: Record<GlossaryId, GlossaryEntry> = Object.fromEntries(
  GLOSSARY.map((g) => [g.id, g]),
) as Record<GlossaryId, GlossaryEntry>;
