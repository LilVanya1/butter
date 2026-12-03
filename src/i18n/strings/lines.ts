// 0.0.5b production line allocation (one pool shared by retail chips and contracts).
export const LINES_STRINGS = {
  "ln_pool": ["Линии","Lines"],
  "ln_poolTip": ["Один пул линий на всё: закреплённые за чипами и контрактами, авто и свободные. Сумма закреплений не превышает пул.","One pool for everything: pinned to chips and contracts, auto, and free. Pins never exceed the pool."],
  "ln_pinnedRetail": ["чипы","chips"],
  "ln_pinnedContract": ["контракты","contracts"],
  "ln_autoLbl": ["авто","auto"],
  "ln_freeLbl": ["свободно","free"],
  "ln_summary": ["закреплено {r} · авто {a} · свободно {f} из {p}","pinned {r} · auto {a} · free {f} of {p}"],
  "ln_max": ["макс {m}","max {m}"],
  "ln_stepTip": ["0 — авто. Максимум {m}: остальное закреплено за другими.","0 = auto. Max {m}: the rest is pinned elsewhere."],
  "ln_need": ["нужно {n}","need {n}"],
  "ln_needTip": ["Квота {q} шт/день, линия даёт ≈{g} шт/день. Нажмите, чтобы закрепить {n}.","Quota {q}/day, one line makes ≈{g}/day. Click to pin {n}."],
  "ln_under": ["Не хватает линий: {s} из {q} шт/день","Under-allocated: {s} of {q} /day"],
  "ln_underTip": ["Поставки отстают от квоты — растёт риск штрафа. Добавьте линии или освободите их у других.","Deliveries lag the quota — penalty risk grows. Add lines or free some elsewhere."],
  "ln_ok": ["Квота покрыта: {s} из {q} шт/день","Quota covered: {s} of {q} /day"],
  "ln_sharedWith": ["Чип общий с контрактами: {n}. Запас делится по квотам.","Chip shared with {n} contracts; stock splits by quota."],
  "ln_noChip": ["Бронь до релиза чипа","Reserved until chip release"],
} as const;
