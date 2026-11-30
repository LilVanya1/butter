import type { WorldEventDef } from './types';

export const WORLD_EVENTS: WorldEventDef[] = [
  {"y":1973,"m":10,"days":300,"mult":{"all":0.85},"ru":"Нефтяной кризис: спрос на электронику снизился.","en":"Oil crisis: electronics demand falls."},
  {"y":1977,"m":6,"days":540,"mult":{"low":1.3,"mid":1.2},"ru":"Бум домашних компьютеров! Бюджетный и средний сегменты растут.","en":"Home computer boom! Budget and mid-range demand surges."},
  {"y":1981,"m":8,"days":720,"mult":{"mid":1.3,"high":1.2},"ru":"Персональный компьютер для офиса становится стандартом.","en":"The office personal computer becomes a standard."},
  {"y":1985,"m":3,"days":240,"mult":{"all":0.9},"ru":"Обвал цен на память: отрасль сокращает расходы.","en":"Memory price crash: the industry tightens budgets."},
  {"y":1995,"m":8,"days":540,"mult":{"mid":1.25,"low":1.2},"ru":"Новая графическая ОС подстёгивает продажи ПК.","en":"A new graphical OS boosts PC sales."},
  {"y":1999,"m":1,"days":450,"mult":{"high":1.35,"mid":1.2},"ru":"Доткомовая лихорадка: серверы и ПК раскупают.","en":"Dot-com fever: servers and PCs fly off shelves."},
  {"y":2001,"m":4,"days":420,"mult":{"high":0.7,"mid":0.85},"ru":"Крах доткомов: компании урезают закупки.","en":"Dot-com crash: companies cut purchases."},
  {"y":2007,"m":6,"days":900,"mult":{"emb":1.35},"ru":"Эпоха смартфонов: встраиваемые чипы нарасхват.","en":"Smartphone era: embedded chips in high demand."},
  {"y":2008,"m":10,"days":360,"mult":{"all":0.78},"ru":"Мировой финансовый кризис бьёт по спросу.","en":"Global financial crisis hits demand."},
  {"y":2020,"m":4,"days":540,"mult":{"all":1.25},"ru":"Удалёнка и дефицит чипов: спрос бьёт рекорды.","en":"Remote work and chip shortage: record demand."},
  {"y":2023,"m":1,"days":1500,"mult":{"high":1.4},"ru":"Бум ИИ: дата-центры скупают мощные процессоры.","en":"AI boom: data centres buy every fast CPU."}
];

export const FLAVOUR: { ru: string[]; en: string[] } = {
  "ru": [
    "Аналитики спорят, сколько транзисторов поместится на кристалл через 10 лет.",
    "Студенты собрали компьютер в гараже и мечтают о собственном чипе.",
    "Журнал «Электроника» сравнил процессоры года.",
    "Инженеры жалуются на нехватку чистых комнат.",
    "Цены на кремниевые пластины слегка выросли.",
    "Конференция по полупроводникам собрала рекордную аудиторию.",
    "Новый компилятор ускоряет программы на 5%.",
    "Профсоюз монтажников требует повышения зарплат.",
    "Хакеры нашли ошибку в инструкции деления у одного из конкурентов.",
    "Эксперты: «закон Мура жив, но устал».",
    "Венчурные фонды присматриваются к стартапам в области ИИ-ускорителей.",
    "Поставщик литографов объявил о задержке поставок."
  ],
  "en": [
    "Analysts debate how many transistors will fit on a die in ten years.",
    "Students built a computer in a garage and dream of their own chip.",
    "Electronics Monthly compares the processors of the year.",
    "Engineers complain about a shortage of cleanrooms.",
    "Silicon wafer prices tick up slightly.",
    "Semiconductor conference draws a record crowd.",
    "A new compiler speeds programs up by 5%.",
    "Assembly workers union demands higher wages.",
    "Hackers found a division bug in a rival's chip.",
    "Experts: \"Moore's law is alive, just tired.\"",
    "VC funds eye AI-accelerator start-ups.",
    "A lithography vendor announces shipping delays."
  ]
};
