// Cosmetic achievements: sober milestones only. Joke entries from 0.0.3b were removed in 0.0.4b.
/** id → [ru name, en name, ru hint, en hint, icon]. */
export const ACHIEVEMENTS: Record<string, readonly [string, string, string, string, string]> = {
  first: ['Первый процессор', 'First CPU', 'Выпустить первый процессор', 'Launch your first CPU', '🔧'],
  million: ['Первый миллион выручки', 'First million in revenue', 'Заработать $1M выручки', 'Earn $1M in revenue', '💵'],
  billion: ['Миллиард на счету', 'A billion in cash', '$1B на счету', '$1B in cash', '🏦'],
  phoenix: ['Выбраться из долгов', 'Out of the red', 'Выбраться из минуса после 30+ дней долгов', 'Recover after 30+ days in the red', '📈'],
  pioneer: ['Раньше истории', 'Ahead of history', 'Изучить технологию на 2+ года раньше истории', 'Research a tech 2+ years ahead of history', '🚀'],
  late: ['Догоняющий', 'Late follower', 'Изучить технологию на 8+ лет позже истории', 'Research a tech 8+ years after history', '🐢'],
  borrowed: ['Лицензия на технологию', 'Licensed technology', 'Купить лицензию на технологию', 'License a technology', '📝'],
  canteen: ['100 инженеров', '100 engineers', '100 инженеров в штате', '100 engineers on staff', '👥'],
  anthem: ['1000 инженеров', '1,000 engineers', '1000 инженеров в штате', '1,000 engineers on staff', '👥'],
  ten: ['10 процессоров', '10 CPUs', 'Выпустить 10 процессоров', 'Launch 10 CPUs', '🏭'],
  king: ['Первое место', 'First place', 'Стать №1 по стоимости в годовом отчёте', 'Rank #1 by value in a year report', '🥇'],
  y2k: ['Дожить до 2000 года', 'Reach the year 2000', 'Дожить до 2000 года', 'Reach the year 2000', '📅'],
  x86: ['Лицензия на x86', 'x86 licence', 'Получить x86', 'Get an x86 licence', '🔑'],
  finale: ['Доиграть до финала', 'Made it to the end', 'Доиграть до 2026 года', 'Play to 2026', '🏁'],
  endless: ['Продолжить после финала', 'Keep playing', 'Продолжить игру после финала', 'Keep playing after the end', '➡️'],
  portfolio: ['Семейство', 'Family business', 'Продать по 1000 чипов трёх градаций одной модели', 'Sell 1,000 units of each of three grades of one model', '🔬'],
  supplier: ['Проверенный поставщик','Preferred supplier','Завершить три контракта','Complete three contracts','📦'],
  independent: ['На своих средствах','Self-funded','12 прибыльных месяцев подряд и нулевой долг в конце периода','Finish 12 profitable months in a row with no outstanding debt','📈'],
  contract_done: ['Надёжный подрядчик', 'Reliable partner', 'Успешно выполнить контракт', 'Complete a supply contract', '🤝'],
};
