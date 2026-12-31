# Chip Tycoon

| itch.io field | Value |
| --- | --- |
| Title | Chip Tycoon |
| Suggested URL | `https://lilvanya1.itch.io/chip-tycoon` |
| Short description | Design CPUs, manage factories and compete in the semiconductor market from 1971 to 2030. |
| Kind of project | HTML |
| Genre | Simulation |
| Tags | tycoon, management, business, economy, strategy, singleplayer, technology, historical, resource-management, 2d |

Адрес предложен по имени владельца репозитория. Доступность адреса и имя аккаунта на itch.io не проверялись.

**Embed options**

| Настройка | Рекомендация |
| --- | --- |
| Upload | `dist/index.html` после `npm run build`. Один файл без ZIP. Включить запуск в браузере. |
| Embed | Embed in page, 1440 × 900 px. На узком экране использовать полноэкранный режим. |
| Click to play | Yes. Игра загрузится после клика по обложке. |
| Fullscreen button | Yes. Так удобнее читать таблицы и работать с картой кристалла. |
| Mobile friendly | No. Интерфейс рассчитан на большой экран, мышь и клавиатуру. Есть мелкие элементы, подсказки при наведении и перетаскивание блоков. |

**Подготовка файлов**

- Корневой `index.html` нужен для разработки. Готовая игра находится в `dist/index.html`. Локальная копия `itch/index.html` не входит в Git и не обновляется при повторной сборке.
- Для обложки используйте [cover.png](cover.png) размером 630 × 500.
- Порядок скриншотов 1440 × 900 — [обзор](01-overview.png), [проектирование](02-design.png), [компоновка](03-floorplan.png), [рынок](04-market.png), [финансы](05-finance.png).
- В поле Description перенесите текст от «About the game» до конца «Contact» и от «Об игре» до конца «Контакты». Служебные заметки выше и заголовки языковых версий в описание не входят.

# English description

## About the game

Chip Tycoon is a single-player simulation of a semiconductor company from 1971 to 2030. You decide which processors to develop, how to manufacture them and what to charge. At the end of the campaign, your company's valuation determines its rank against AI competitors.

## Features

- Choose an instruction set, bit width, process node, clock speed, cores and cache. Compare projected performance, power, yield and cost before starting a project.
- Arrange blocks on the die and inspect the wiring and local temperature estimates.
- Research technologies, expand production lines or outsource manufacturing.
- Set prices, bid for contracts and track market share, expenses and cash flow.

## How to play

1. Select **New Game**, name your company and choose a founder and difficulty.
2. Open **CPU Design**. Use **Tune for the era** for a starting point. Check the estimated cost and development time, then select **Start Design**.
3. Press **1** to start the clock at normal speed. Use **1–5** to change speed, **Space** to pause or resume and **S** to save.
4. Once the chip goes on sale, check **Products** and **Market**. Review monthly expenses in **Finance** before expanding production.

## Version status

Version 0.1.0 runs in a desktop browser. English is the default language. Russian is available in **Settings**.

The game has five manual slots and three autosave slots in your browser. If you see a storage warning, your latest progress may be lost when you close the game. To move a saved game to another browser or between the local file and the web version, export the slot as JSON and import it in the other copy.

## Contact

Report bugs on [GitHub Issues](https://github.com/LilVanya1/butter/issues). Include the game version, browser, in-game year and steps to reproduce the problem.

# Описание на русском

## Об игре

Chip Tycoon — одиночный симулятор полупроводниковой компании с 1971 по 2030 год. Вы решаете, какие процессоры разрабатывать, где их производить и по какой цене продавать. В конце кампании стоимость компании определяет её место среди конкурентов под управлением ИИ.

## Особенности

- Выбирайте архитектуру, разрядность, техпроцесс, частоту, число ядер и объём кэша. До начала разработки можно сравнить прогнозы производительности, энергопотребления, выхода годных и себестоимости.
- Меняйте расположение блоков на кристалле, изучайте связи и оценку локального нагрева.
- Исследуйте технологии, расширяйте собственное производство или размещайте заказы у подрядчиков.
- Назначайте цены, участвуйте в тендерах, следите за долей рынка, расходами и движением денег.

## Как играть

1. Выберите «Новая игра», назовите компанию, выберите основателя и сложность.
2. В «Проектировании» нажмите «Подобрать под эпоху». Проверьте стоимость и сроки проекта, затем нажмите «Начать разработку».
3. Нажмите **1**, чтобы запустить время на обычной скорости. Клавиши **1–5** меняют скорость, **Пробел** ставит игру на паузу и возобновляет её, **S** сохраняет партию.
4. После выхода процессора в продажу откройте «Продукты» и «Рынок». Перед расширением производства проверьте ежемесячные расходы в «Финансах».

## Статус версии

Версия 0.1.0 работает в браузере на компьютере. При первом запуске интерфейс на английском. Русский язык можно выбрать в **Settings**.

В браузере доступны пять ручных слотов и три слота автосохранения. Если появилось предупреждение об ошибке сохранения, при закрытии игры можно потерять последние изменения. Чтобы перенести сохранённую партию в другой браузер или из локальной копии в веб-версию, экспортируйте слот в JSON и импортируйте файл в другой копии игры.

## Контакты

Об ошибках можно сообщить в [GitHub Issues](https://github.com/LilVanya1/butter/issues). Укажите версию игры, браузер, игровой год и действия, после которых возникла ошибка.
