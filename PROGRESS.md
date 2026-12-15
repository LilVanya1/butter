# Прогресс разработки Chip Tycoon 0.0.6-b

База: `0.0.5b` (`main`, HEAD до старта: `69ad8b3 docs: ROADMAP-0.0.6b expanded`).

---

## Фаза 0 — Хвост «сегодня 19xx», глоссарий, подготовка строк и форматтеров

**Сделано:**
- `src/ui/research/TechTree.tsx`: выделен компонент `TodayBadge`, который измеряет длину SVG-текста через `getComputedTextLength()` в `useLayoutEffect` (с безопасным фолбэком для JSDOM), добавляет горизонтальные отступы (`+16 px`, минимум `60 px`) и зажимает левый край метки от обрезки в 1971 году. Добавлены `data-testid="tech-today-badge" / "tech-today-rect" / "tech-today-text"`.
- `src/i18n/glossary.ts`: создан единый RU/EN глоссарий 10 базовых терминов («марка», «линейка», «серия», «модель», «производная», «ревизия», «градация», «техпроцесс», «корпус», «фронтир»).
- `src/i18n/strings/v006.ts` + `src/i18n/dict.ts`: заведён словарь для строк `0.0.6b`; в `game.ts`, `v002.ts`, `v004.ts`, `v005.ts` выровнено употребление термина «фронтир / frontier» и «ревизия / revision» (кроме полей «Марка/Серия» и удаления бренда из строк, которые разделяются в Фазе 1 вместе с моделью серий).
- `src/ui/game/TopBar.tsx`, `src/ui/tabs/MarketLineups.tsx`, `src/i18n/names.ts`: убраны локальные `.toLocaleString()` и самописный форматер частоты в пользу общих `fmtNum`, `fmtFreq` и `nodeNmText`.
- `tests/unit/glossary.test.ts` + проверка геометрии `tech-today-rect` / `tech-today-text` на RU и EN в `tests/e2e/smoke.e2e.ts`.

**Проверки:**
- `npm run e2e` — 16/16 зелёный (включая геометрическую проверку `tech-today-rect`/`tech-today-text` на RU и EN, axe 0 нарушений, layout 0 вылезаний).
- `npm run test:fast` (`biome lint`, `tsc --noEmit`, `vitest run`) — 36 файлов / 259 тестов зелёный (включая `tests/unit/glossary.test.ts`).
- `npm run deps:check` — 0 циклов, `knip` чистый.

