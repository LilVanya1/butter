export const V008_STRINGS = {
  coreWidth: ['Разрядность ядра', 'Core width'],
  bits32: ['32 бита', '32-bit'],
  bits64: ['64 бита', '64-bit'],
  widthLegacy: ['исходная архитектура', 'original architecture'],
  widthInherited: ['Ядро родителя · {width}. Для смены разрядности выберите новое ядро.', 'Parent core · {width}. Choose a new core to change its width.'],
  widthSaving: ['32 бита экономят {cost} на разработке. При той же площади цена кристалла остаётся прежней.', '32-bit saves {cost} in development. Die cost stays the same at equal area.'],
  widthPremium: ['На {n} шт. доплата за 64 бита должна составить хотя бы {price} за чип, чтобы покрыть разницу в разработке.', 'For {n} units, 64-bit needs at least {price} more per chip to cover the extra development cost.'],
  widthMarket: ['Спрос на 32-битные чипы ниже в серверах, флагманах и среднем классе.', '32-bit chips see lower demand in servers, high-end and mid-range systems.'],
  e_widthPrice: ['Себестоимость выше предельной цены заказа.', 'Unit cost exceeds the order price ceiling.'],
} as const;
