# 0.0.5b UI kit — what shipped

Source: the `0.0.5b-ui/` redesign kit (specs, tokens, Figma previews). PNG/SVG mockups stay outside the repo; the
text specs and tokens live here as design source.

| Kit item | Status in 0.0.5b |
|---|---|
| TOKENS_SPEC colours, radii, mono numbers | ✓ `src/index.css` (old colour names aliased to the new palette) |
| Tier 1 HUD (company + date, 5 KPIs, time cluster, save/slots/settings/menu) | ✓ `TopBar.tsx` |
| Tier 2 sidebar, 4 groups, badges, line-load widget, icon rail on narrow windows | ✓ `TabNav.tsx` (rail below 1180 px) |
| Tier 3 collapsible ticker 36 / 168 px with symbol tags | ✓ `NewsLog.tsx` |
| Single SVG icon set instead of emoji | ✓ `chrome/Icons.tsx` |
| Dual coding (▲▼, ✓, !, ◆, ★) | ✓ HUD, ticker, news, finance, contracts |
| Progressive disclosure: tooltips instead of explanatory paragraphs | ✓ global `TipLayer` + `data-tip` |
| Design: two columns, sticky result panel with radar, collapsible cost breakdown | ✓ |
| Market: segment cards, top-5 + “show all”, “why this share” | ✓ |
| Contracts: tender cards, inline lines per contract, client reputation tiles | ✓ |
| Finance: range switch, KPIs, compact P&L with expense-mix bars, 4 charts | ✓ |
| News: filters + symbol-tagged feed + command log | ✓ |
| Main menu: continue card, era roadmap, hotkeys | ✓ |
| Hotkeys Space / 1–5 / S / Esc | ✓ (+ `[` `]` sections, `L` log) |
| New company: 12-shape emblem builder, 6 founder archetypes | ✗ not in 0.0.5b — gameplay/balance change, needs its own release |
| Regulator dialog with 3 options and deadline | ✗ existing dialog kept (restyled by tokens) |
