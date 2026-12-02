// 0.0.3b «приколюхи»: flavour that never touches the main RNG. Parody names only (Intol, AMB, IBN, DEK, Motorala…).
// Each entry is [ru, en].

/** One-off historical-flavoured gags: [fromYear, toYear, ru, en]. Each fires at most once per game. */
export const GAGS: readonly (readonly [number, number, string, string])[] = [
  [1972, 1976, 'Хиппи из Калифорнии предлагают назвать следующий процессор «Peace&Love-80». Маркетинг подозрительно молчит и улыбается.', 'Californian hippies suggest calling the next CPU “Peace&Love-80”. Marketing is suspiciously quiet and smiling.'],
  [1973, 1979, 'Бухгалтер посчитал квартальный отчёт на вашем процессоре. Отчёт сошёлся. Бухгалтер в шоке и просит отпуск.', 'An accountant ran the quarterly report on your CPU. It balanced. The accountant is in shock and wants a holiday.'],
  [1977, 1980, 'Глава DEK заявил, что «домашний компьютер никому не нужен». Ваши инженеры уже тащат по одному домой.', 'The head of DEK says “nobody needs a computer at home”. Your engineers are already carrying one home each.'],
  [1981, 1983, 'Кто-то в IBN сказал, что «640 КБ хватит всем». Инженеры заказали футболки с цитатой. И кружки. И одну татуировку.', 'Someone at IBN said “640 KB ought to be enough for anybody”. Engineers ordered T-shirts with the quote. And mugs. And one tattoo.'],
  [1984, 1985, 'Конкурент снял рекламу, где девушка разбивает экран кувалдой. Ваш маркетолог просит бюджет на кувалду. Просто так.', 'A rival aired an ad where a woman smashes a screen with a sledgehammer. Your marketer asks for a sledgehammer budget. No reason.'],
  [1983, 1987, 'Вышел фильм о школьнике, чуть не начавшем войну с модема. Ваш админ теперь спит с отвёрткой под подушкой.', 'A film came out about a kid who nearly starts a war with a modem. Your sysadmin now sleeps with a screwdriver under the pillow.'],
  [1986, 1988, 'Стажёр принёс дискету с вирусом «Мозг». Мозга в офисе от этого не прибавилось.', 'An intern brought in a floppy with the “Brain” virus. The office did not get any brainier.'],
  [1989, 1991, 'Пала Берлинская стена. Отдел снабжения ликует: кремний теперь можно покупать у вдвое большего числа людей, не знающих, что это.', 'The Berlin Wall fell. Procurement rejoices: silicon can now be bought from twice as many people who do not know what it is.'],
  [1991, 1993, 'Финский студент выложил ядро ОС «просто как хобби, ничего серьёзного». Ваш сисадмин ушёл в него с головой и не вернулся.', 'A Finnish student posted an OS kernel, “just a hobby, nothing big”. Your sysadmin dived in and never came back.'],
  [1993, 1995, 'Журнал написал слово «мультимедиа» 412 раз в одной статье. Ваш PR-отдел требует 413.', 'A magazine used the word “multimedia” 412 times in one article. Your PR team demands 413.'],
  [1995, 1997, 'Соперники сняли рекламу с людьми в костюмах чистой комнаты, танцующими диско. Технологи требуют такие же — «для морали».', 'Rivals shot an ad with people in clean-room suits dancing disco. Your fab techs want the same — “for morale”.'],
  [1997, 1999, 'Шахматный компьютер обыграл чемпиона мира. Ваш стажёр проиграл ему же в крестики-нолики. Дважды.', 'A chess computer beat the world champion. Your intern lost to it at tic-tac-toe. Twice.'],
  [1998, 1999, 'Паника Y2K: бухгалтерия уверена, что 1 января все деньги превратятся в 1900 долларов. Финдиректор закупает тушёнку.', 'Y2K panic: accounting is sure that on 1 January all money turns into $1,900. The CFO is stockpiling canned beans.'],
  [2000, 2001, 'Лопнул пузырь доткомов. Стартап по доставке хомячьего корма через интернет отдал вам за долги 400 дизайнерских кресел.', 'The dot-com bubble burst. An online hamster-food start-up paid its debt to you with 400 designer chairs.'],
  [2001, 2004, 'Гонка мегагерц: маркетологи Intol предлагают мерить частоту в «попугаях». Ваши уже считают в удавах.', 'Megahertz race: Intol marketing suggests measuring clocks in “parrots”. Yours already count in boa constrictors.'],
  [2003, 2006, 'Оверклокеры охладили процессор жидким азотом. Уборщица охладила оверклокеров шваброй.', 'Overclockers cooled a CPU with liquid nitrogen. The cleaner cooled the overclockers with a mop.'],
  [2005, 2007, 'Сотрудник пожарил яичницу на прототипе. Санэпидемстанция выдала лаборатории сертификат «кафе».', 'An employee fried an egg on a prototype. The health inspector certified the lab as a café.'],
  [2007, 2008, 'Вышел телефон без кнопок. Вице-президент по стратегии сказал, что это не взлетит, и попросил достать ему такой.', 'A phone with no buttons came out. The VP of strategy said it will never fly and asked to get him one.'],
  [2008, 2010, 'Кризис: банк предложил кредит под залог «будущих транзисторов». Юристы плачут, финансисты — тоже, но от смеха.', 'Crisis: a bank offers a loan secured by “future transistors”. The lawyers cry; the finance team cries too, laughing.'],
  [2010, 2013, 'Майнеры скупили видеокарты всех сотрудников. Даже ту, что стояла в кофеварке.', 'Miners bought every employee’s graphics card. Even the one in the coffee machine.'],
  [2012, 2012, 'Конец света по календарю майя отменён. Отдел планирования недоволен — был отличный повод не писать roadmap.', 'The Maya apocalypse is cancelled. Planning is upset — it was a perfect excuse not to write a roadmap.'],
  [2013, 2016, 'Блогер распаковывал ваш процессор на камеру 47 минут. 46 из них — про свои кроссовки.', 'A YouTuber unboxed your CPU for 47 minutes. 46 of them were about his sneakers.'],
  [2017, 2018, 'Найдены уязвимости спекулятивного исполнения у всех. Ваш PR впервые в истории рад слову «у всех».', 'Speculative-execution holes found in everyone’s chips. For once your PR team loves the word “everyone”.'],
  [2018, 2021, 'Форум спорит, что ваш логотип — «кнопка, если смотреть сбоку». Продажи наклеек выросли втрое.', 'A forum argues your logo is “a button seen from the side”. Sticker sales tripled.'],
  [2020, 2021, 'Удалёнка: половина инженеров сидит на созвонах в пижамах. Вторая половина — без. Камеры просим не включать.', 'Remote work: half the engineers join calls in pyjamas. The other half without. Please keep cameras off.'],
  [2021, 2022, 'Дефицит чипов: автопроизводители просят продать им хотя бы фотографию процессора.', 'Chip shortage: car makers ask to buy at least a photo of a CPU.'],
  [2023, 2026, 'Нейросеть написала вам Verilog. Он компилируется. Это пугает сильнее, чем если бы не компилировался.', 'A neural net wrote you some Verilog. It compiles. That is scarier than if it did not.'],
  [2024, 2026, 'Стартап обещает процессор на «квантовой блокчейн-нейроплесени» и привлёк $2 млрд. Вы привлекли $0. Выводы сделаны неправильные.', 'A start-up promises a CPU on “quantum blockchain neuro-mould” and raised $2B. You raised $0. The wrong lessons were learned.'],
];

/** Engineer names for quirks. */
export const ENGINEERS: readonly (readonly [string, string])[] = [
  ['Вася Паяльников', 'Dave Solder'], ['Петя Кремнёв', 'Pete Silicon'], ['Ольга Транзисторова', 'Olga Transistor'],
  ['Гоша Литограф', 'Gus Litho'], ['Марина Нанометрова', 'Mary Nanometer'], ['Стёпа Кэшин', 'Steve Cache'],
  ['Лёша Ассемблеров', 'Lex Assembler'], ['Ира Вафлина', 'Ira Wafer'], ['Дима Регистров', 'Dima Register'], ['Катя Конвейерова', 'Kate Pipeline'],
];

export const QUIRKS: readonly (readonly [string, string])[] = [
  ['{n} не работает без кружки «Лучший инженер года». Кружку подарил себе сам.', '{n} won’t work without the “Engineer of the Year” mug. A self-gift.'],
  ['{n} назвал(а) кошку «Кэш L2». Кошка тоже медленнее L1, но пушистее.', '{n} named the cat “L2 Cache”. Also slower than L1, but fluffier.'],
  ['{n} принёс(ла) пиццу с ананасами в чистую комнату. Комната больше не чистая. Пицца — тоже.', '{n} brought pineapple pizza into the clean room. The room is no longer clean. Neither is the pizza.'],
  ['{n} пишет комментарии в коде стихами. Ямб, хорей — и баги.', '{n} writes code comments in verse. Iambs, trochees — and bugs.'],
  ['{n} уверен(а), что выход годных растёт, если ласково поговорить с пластиной.', '{n} believes yields go up if you sweet-talk the wafer.'],
  ['{n} носит футболку «Я пережил тейпаут» девятый год. Стирал(а) один раз — после тейпаута.', '{n} has worn the “I survived tape-out” T-shirt for nine years. Washed it once — after tape-out.'],
  ['{n} в детстве паял(а) на кухне. Соседи подтверждают: кухни больше нет.', '{n} soldered in the kitchen as a kid. The neighbours confirm: there is no kitchen any more.'],
  ['{n} перешёл(ла) на раскладку Дворака. Теперь пароль от сервера знает только он(а).', '{n} switched to Dvorak. Now only they know the server password.'],
  ['{n} медитирует на временную диаграмму. Говорит, она отвечает.', '{n} meditates on a timing diagram. Says it answers back.'],
  ['{n} нашёл(ла) баг в чужом блоке и громко радуется. Отдел аплодирует стоя и ненавидит сидя.', '{n} found a bug in someone else’s block and is loudly happy. The team claps standing and hates sitting.'],
  ['{n} обижен(а), что тестовый кристалл назвали не в его(её) честь. Назвали в честь кота (см. «Кэш L2»).', '{n} is upset the test die was not named after them. It was named after a cat (see “L2 Cache”).'],
  ['{n} уходит ровно в 17:00, оставляя симуляцию на ночь. Гений или лентяй — начальство спорит третий год.', '{n} leaves at 17:00 sharp, leaving a simulation running overnight. Genius or slacker — management has argued for three years.'],
];

/** Absurd campaign slogans; {c} = company name. */
export const SLOGANS: readonly (readonly [string, string])[] = [
  ['«{c}: потому что калькулятор — это скучно».', '“{c}: because calculators are boring.”'],
  ['«{c} Inside. Outside — тоже {c}».', '“{c} Inside. Outside — also {c}.”'],
  ['«Мегагерцы, которые можно потрогать». (Не трогайте, горячо.)', '“Megahertz you can touch.” (Don’t, it’s hot.)'],
  ['«{c}: думает быстрее вашего начальника».', '“{c}: thinks faster than your boss.”'],
  ['«Транзисторов больше, чем у соседа. Спросите соседа».', '“More transistors than your neighbour. Ask your neighbour.”'],
  ['«{c}: греет комнату и душу».', '“{c}: warms your room and your soul.”'],
  ['«Теперь со 100 % натуральным песком!»', '“Now with 100% natural sand!”'],
  ['«{c}. Не тормозит. Почти».', '“{c}. Doesn’t lag. Mostly.”'],
  ['«Сделано инженерами, которые не спят. Буквально. Помогите».', '“Made by engineers who never sleep. Literally. Send help.”'],
  ['«{c} — процессор, который одобрила мама».', '“{c} — the CPU your mum approves of.”'],
  ['«Нули и единицы — теперь в два раза круглее».', '“Zeros and ones — now twice as round.”'],
  ['«{c}: когда хочется побыстрее, но не туда».', '“{c}: when you want it faster, if not exactly right.”'],
];

/** Overclocker cooling methods and punchlines. */
export const OC_COOL: readonly (readonly [string, string])[] = [
  ['жидком азоте', 'liquid nitrogen'], ['дачной морозилке', 'a garden-shed freezer'], ['вентиляторе от «Жигулей»', 'a fan from a Lada'],
  ['радиаторе из сковородки', 'a frying-pan heatsink'], ['холодном пиве', 'cold beer'], ['снегу с балкона', 'snow from the balcony'],
];
export const OC_TAIL: readonly (readonly [string, string])[] = [
  ['Гарантия, разумеется, уже в раю.', 'The warranty has, of course, gone to heaven.'],
  ['Отдел качества потерял сознание.', 'Quality control has fainted.'],
  ['Пожарные просили передать «спасибо».', 'The fire brigade says thanks.'],
  ['Фото горящей платы набрало 50 тыс. лайков.', 'A photo of the burning board got 50k likes.'],
  ['Продажи радиаторов в городе выросли вдвое.', 'Heatsink sales in town doubled.'],
];

/** Achievements: id → [ru name, en name, ru hint, en hint, icon]. Cosmetic. */
export const ACHIEVEMENTS: Record<string, readonly [string, string, string, string, string]> = {
  first: ['Hello, World!', 'Hello, World!', 'Выпустить первый процессор', 'Launch your first CPU', '👶'],
  k640: ['640 тысяч хватит всем', '640K ought to be enough', 'Закончить месяц с $640–650 тыс. на счету', 'End a month with $640–650k in cash', '💾'],
  million: ['Первый миллион (не считая долгов)', 'First million (debts aside)', 'Заработать $1 млн выручки', 'Earn $1M in revenue', '💵'],
  billion: ['Скрудж Макдак', 'Scrooge McDuck', '$1 млрд на счету', '$1B in cash', '🦆'],
  phoenix: ['Птица Феникс', 'Phoenix', 'Выбраться из минуса после 30+ дней долгов', 'Recover after 30+ days in the red', '🔥'],
  pan: ['Сковородка', 'Frying pan', 'Довести процессор до 3-го уровня перегрева', 'Get a CPU to heat level 3', '🍳'],
  nice: ['Nice.', 'Nice.', 'Поставить цену ровно $69 или $420', 'Set a price of exactly $69 or $420', '😏'],
  pioneer: ['Раньше, чем изобрели', 'Before it was invented', 'Изучить технологию на 2+ года раньше истории', 'Research a tech 2+ years ahead of history', '🚀'],
  late: ['Лучше поздно, чем никогда', 'Better late than never', 'Изучить технологию на 8+ лет позже истории', 'Research a tech 8+ years after history', '🐢'],
  borrowed: ['Чужими руками', 'Someone else’s homework', 'Купить лицензию на технологию', 'License a technology', '📝'],
  canteen: ['Столовая на 100 мест', 'A 100-seat canteen', '100 инженеров в штате', '100 engineers', '🍲'],
  anthem: ['Свой корпоративный гимн', 'A corporate anthem', '1000 инженеров в штате', '1,000 engineers', '🎺'],
  ten: ['Конвейер идей', 'Idea conveyor', 'Выпустить 10 процессоров', 'Launch 10 CPUs', '🏭'],
  king: ['Царь горы', 'King of the hill', 'Стать №1 по стоимости в годовом отчёте', 'Rank #1 by value in a year report', '👑'],
  y2k: ['Пережил миллениум', 'Survived the millennium', 'Дожить до 2000 года', 'Reach the year 2000', '🎆'],
  x86: ['Лицензия на x86', 'x86 licence', 'Получить x86', 'Get x86', '🔑'],
  keychain: ['Брелоки для всех', 'Keychains for everyone', 'Превратить брак в сувениры', 'Turn bad chips into souvenirs', '🔗'],
  recall: ['Честный производитель', 'Honest maker', 'Отозвать партию с багом', 'Recall a buggy batch', '🧾'],
  feature: ['Это не баг, а фича', 'It’s a feature', 'Проигнорировать скандал с багом', 'Ignore a bug scandal', '🙈'],
  oc: ['Друг оверклокеров', 'Overclockers’ friend', 'Попасть на форум оверклокеров', 'Make the overclockers’ forum', '🧊'],
  bar: ['Забыл в баре', 'Left it at the bar', 'Пережить утечку прототипа', 'Survive a prototype leak', '🍺'],
  quirky: ['Цирк уехал, клоуны остались', 'The circus left, the clowns stayed', 'Собрать 5 причуд инженеров', 'Collect 5 engineer quirks', '🤡'],
  finale: ['Дожил до финала', 'Made it to the end', 'Доиграть до 2026 года', 'Play to 2026', '🏁'],
  endless: ['Хочу ещё', 'One more turn', 'Продолжить игру после финала', 'Keep playing after the end', '♾️'],
  contract_done: ['Надёжный подрядчик', 'Reliable Partner', 'Успешно выполнить контракт', 'Complete a supply contract', '🤝'],
};
