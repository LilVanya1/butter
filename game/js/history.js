/* Chip Tycoon — historical rivals: parody company names + real CPU line-ups (slightly altered product names).
 * Specs are public data (Wikipedia "Transistor count" table, per-chip Wikipedia articles, Intel ARK / AMD
 * product pages, cpu-world, WikiChip). Prices are launch list prices in NOMINAL dollars of the launch year;
 * the engine converts them to 2026 $ with CT.CPI. Names: `name` is what the game shows (altered so it is not
 * the exact trademark), `ref` is the real product, kept only for sources/README. To rename, edit `name`. */
(function (G) {
  'use strict';
  var CT = G.CT = G.CT || {};

  // eco = software-ecosystem pull by year (IBM PC/x86, Mac, CP/M, Apple II/C64, Android…): multiplies how attractive
  //       their chips are at the same perf/price — the reason real incumbents kept share against faster rivals
  // x86 = share of the x86-platform bonus (see CT.X86_EVENTS): 1 = licensed x86 vendor, 0.5 = unlicensed clone maker
  // backed = CPU arm of a larger group (parent covers losses; it only leaves the market on its historical date)
  // id, display name, full name, real company it parodies (README only), colour, logo, enter, exit (year.frac),
  // exit reason key, focus segment, style, cash at entry (2026 $), brand, capacity share of the market at entry,
  // procedural naming pattern after the scripted line-up runs out ({n} = counter)
  CT.HIST_COMPANIES = [
    { id: 'intol', x86: 1, backed: true, name: 'Intol', full: 'Intol Corporation', ref: 'Intel', color: '#3b82f6', logo: { shape: 'circle', h: 215, s: 85, l: 55 }, enter: 1971, exit: 9999, focus: 'high', style: 'perf', cash: 60e6, brand: 52, capShare: 0.35, next: 'Kore Ultra {n}00' },
    { id: 'texin', eco: [[1971, 1.2]], backed: true, name: 'Texas Instrumentz', full: 'Texas Instrumentz', ref: 'Texas Instruments', color: '#ef4444', logo: { shape: 'square', h: 0, s: 75, l: 50 }, enter: 1971, exit: 1985, why: 'focus', focus: 'emb', style: 'value', cash: 150e6, brand: 30, capShare: 0.25 },
    { id: 'rokwell', backed: true, name: 'Rokwell', full: 'Rokwell International', ref: 'Rockwell', color: '#a3a3a3', logo: { shape: 'triangle', h: 0, s: 0, l: 65 }, enter: 1972, exit: 1986, why: 'focus', focus: 'emb', style: 'value', cash: 50e6, brand: 18, capShare: 0.15 },
    { id: 'nacsemi', backed: true, name: 'Nacional Semi', full: 'Nacional Semiconductor', ref: 'National Semiconductor', color: '#22c55e', logo: { shape: 'diamond', h: 140, s: 60, l: 45 }, enter: 1973, exit: 1990, why: 'focus', focus: 'mid', style: 'balanced', cash: 70e6, brand: 20, capShare: 0.12 },
    { id: 'motorala', eco: [[1974, 1], [1979.7, 1.4], [1984, 1.5], [1994, 1.2]], backed: true, name: 'Motorala', full: 'Motorala Semiconductor', ref: 'Motorola', color: '#60a5fa', logo: { shape: 'hexagon', h: 205, s: 70, l: 60 }, enter: 1974, exit: 2008, why: 'spinoff', focus: 'high', style: 'balanced', cash: 120e6, brand: 40, capShare: 0.2 },
    { id: 'moz', eco: [[1975, 1.4]], name: 'MOZ Technology', full: 'MOZ Technology', ref: 'MOS Technology', color: '#f59e0b', logo: { shape: 'chip', h: 38, s: 90, l: 55 }, enter: 1975, exit: 1986, why: 'absorbed', focus: 'low', style: 'value', cash: 20e6, brand: 14, capShare: 0.15 },
    { id: 'amb', x86: 1, backed: true, name: 'AMB', full: 'Advanced Micro Dewices', ref: 'AMD', color: '#e11d48', logo: { shape: 'triangle', h: 350, s: 80, l: 50 }, enter: 1975, exit: 9999, focus: 'mid', style: 'balanced', cash: 40e6, brand: 30, capShare: 0.08, next: 'Ryzon {n}000' },
    { id: 'zilag', eco: [[1976, 1.3], [1985, 1.1]], backed: true, name: 'Zilag', full: 'Zilag Inc.', ref: 'Zilog', color: '#a855f7', logo: { shape: 'diamond', h: 275, s: 70, l: 60 }, enter: 1976, exit: 1991, why: 'fade', focus: 'mid', style: 'value', cash: 30e6, brand: 18, capShare: 0.15 },
    { id: 'ibn', eco: [[1993, 1.3]], backed: true, name: 'IBN', full: 'IBN Microelectronics', ref: 'IBM', color: '#1d4ed8', logo: { shape: 'square', h: 222, s: 75, l: 45 }, enter: 1993, exit: 2006, why: 'lostClient', focus: 'high', style: 'perf', cash: 400e6, brand: 45, capShare: 0.04 },
    { id: 'cirix', x86: 0.5, name: 'Cirix', full: 'Cirix Corporation', ref: 'Cyrix', color: '#14b8a6', logo: { shape: 'hexagon', h: 172, s: 70, l: 45 }, enter: 1992, exit: 1999.5, why: 'acquired', by: 'viya', focus: 'low', style: 'value', cash: 40e6, brand: 16, capShare: 0.04 },
    { id: 'nexgem', x86: 0.5, name: 'Nexgem', full: 'Nexgem Inc.', ref: 'NexGen', color: '#84cc16', logo: { shape: 'circle', h: 85, s: 70, l: 45 }, enter: 1994, exit: 1996.1, why: 'acquired', by: 'amb', focus: 'mid', style: 'value', cash: 30e6, brand: 12, capShare: 0.02 },
    { id: 'viya', x86: 0.3, backed: true, name: 'VIYA', full: 'VIYA Technologies', ref: 'VIA', color: '#0ea5e9', logo: { shape: 'triangle', h: 199, s: 85, l: 50 }, enter: 1999.6, exit: 2012, why: 'fade', focus: 'low', style: 'value', cash: 120e6, brand: 14, capShare: 0.02 },
    { id: 'mikrochip', emb: 1.9, backed: true, name: 'Mikrochip', full: 'Mikrochip Technology', ref: 'Microchip Technology', color: '#dc2626', logo: { shape: 'hexagon', h: 0, s: 70, l: 48 }, enter: 1989.3, exit: 9999, focus: 'emb', style: 'value', cash: 80e6, brand: 22, capShare: 0.06, next: 'PIK32 Gen {n}' },
    { id: 'hitachy', emb: 1.8, backed: true, name: 'Hitachy', full: 'Hitachy Semiconductor', ref: 'Hitachi (SuperH)', color: '#9333ea', logo: { shape: 'square', h: 280, s: 60, l: 50 }, enter: 1992.4, exit: 2003.3, why: 'spinoff', focus: 'emb', style: 'balanced', cash: 300e6, brand: 30, capShare: 0.05 },
    { id: 'atmal', emb: 1.9, backed: true, name: 'Atmal', full: 'Atmal Corporation', ref: 'Atmel', color: '#0284c7', logo: { shape: 'triangle', h: 200, s: 85, l: 45 }, enter: 1996.5, exit: 2016.3, why: 'acquired', by: 'mikrochip', focus: 'emb', style: 'value', cash: 100e6, brand: 20, capShare: 0.05 },
    { id: 'transmeda', x86: 0.3, name: 'Transmeda', full: 'Transmeda Corp.', ref: 'Transmeta', color: '#f97316', logo: { shape: 'circle', h: 25, s: 90, l: 55 }, enter: 2000, exit: 2005.5, why: 'licensing', focus: 'emb', style: 'value', cash: 60e6, brand: 12, capShare: 0.01 },
    { id: 'qualcon', eco: [[2007, 1.2], [2012, 1.6]], backed: true, name: 'Qualcon', full: 'Qualcon Inc.', ref: 'Qualcomm', color: '#2563eb', logo: { shape: 'chip', h: 220, s: 80, l: 50 }, enter: 2007.8, exit: 9999, focus: 'emb', style: 'balanced', cash: 2e9, brand: 45, capShare: 0.05, next: 'Snapdragone {n}' },
    { id: 'nvidea', eco: [[2010, 1.2]], backed: true, name: 'Nvidea', full: 'Nvidea Corp.', ref: 'NVIDIA', color: '#76b900', logo: { shape: 'diamond', h: 82, s: 100, l: 36 }, enter: 2009.9, exit: 2016, why: 'focus', focus: 'emb', style: 'perf', cash: 800e6, brand: 28, capShare: 0.01 },
    { id: 'samsong', eco: [[2011, 1.3]], backed: true, name: 'Samsong', full: 'Samsong Electronics', ref: 'Samsung', color: '#1e40af', logo: { shape: 'circle', h: 226, s: 70, l: 40 }, enter: 2011, exit: 9999, focus: 'emb', style: 'balanced', cash: 3e9, brand: 42, capShare: 0.04, next: 'Exinos {n}' },
    { id: 'mediateq', eco: [[2014, 1.2]], backed: true, name: 'MediaTeq', full: 'MediaTeq Inc.', ref: 'MediaTek', color: '#facc15', logo: { shape: 'square', h: 48, s: 95, l: 50 }, enter: 2014, exit: 9999, focus: 'emb', style: 'value', cash: 1e9, brand: 20, capShare: 0.04, next: 'Dimensiti {n}' },
    { id: 'appel', eco: [[2020, 1.8]], backed: true, name: 'Appel Silicon', full: 'Appel Silicon', ref: 'Apple', color: '#d4d4d8', logo: { shape: 'circle', h: 0, s: 0, l: 82 }, enter: 2020.8, exit: 9999, focus: 'mid', style: 'perf', cash: 6e9, brand: 60, capShare: 0.03, next: 'M-{n}' }
  ];

  // co, year, month, name, ref (real product), nm, transistors (0 = die × node density), die mm² (0 = transistors / density),
  // MHz (base), cores, threads, L1 KB per core, L2 KB total, L3 KB total, TDP W, launch price (nominal $), segment,
  // flags (p = price is an estimate/no public list price, s = some specs estimated, c = chiplets/MCM, n = not an x86 chip of an x86 vendor, e.g. 8051), source (Wikipedia slug)
  var H = [
    // ---------------------------------------------------------------- Intol (Intel)
    ['intol', 1971, 11, '4004', 'Intel 4004', 10000, 2250, 12, 0.74, 1, 1, 0, 0, 0, 0.5, 60, 'high', '', 'Intel_4004'],
    ['intol', 1972, 4, '8008', 'Intel 8008', 10000, 3500, 14, 0.5, 1, 1, 0, 0, 0, 1, 120, 'high', '', 'Intel_8008'],
    ['intol', 1974, 4, '8080', 'Intel 8080', 6000, 6000, 20, 2, 1, 1, 0, 0, 0, 1.3, 360, 'high', '', 'Intel_8080'],
    ['intol', 1976, 3, '8085', 'Intel 8085', 3000, 6500, 20, 3, 1, 1, 0, 0, 0, 0.9, 100, 'mid', 'p', 'Intel_8085'],
    ['intol', 1978, 6, '8086', 'Intel 8086', 3000, 29000, 33, 5, 1, 1, 0, 0, 0, 1.7, 360, 'high', 'p', 'Intel_8086'],
    ['intol', 1979, 6, '8088', 'Intel 8088', 3000, 29000, 33, 5, 1, 1, 0, 0, 0, 1.7, 124.8, 'mid', '', 'Intel_8088'],
    ['intol', 1982, 2, '80186', 'Intel 80186', 3000, 55000, 60, 6, 1, 1, 0, 0, 0, 1.5, 36, 'emb', 'p', 'Intel_80186'],
    ['intol', 1982, 2, '80286', 'Intel 80286', 1500, 134000, 49, 6, 1, 1, 0, 0, 0, 3, 360, 'high', 'p', 'Intel_80286'],
    ['intol', 1985, 10, '386DX', 'Intel 80386DX', 1500, 275000, 104, 16, 1, 1, 0, 0, 0, 2, 299, 'high', '', 'I386'],
    ['intol', 1988, 6, '386SX', 'Intel 80386SX', 1500, 275000, 104, 16, 1, 1, 0, 0, 0, 2, 219, 'mid', 'p', 'I386'],
    ['intol', 1989, 4, '486DX', 'Intel 80486DX', 1000, 1180235, 173, 25, 1, 1, 8, 0, 0, 5, 950, 'high', '', 'I486'],
    ['intol', 1991, 4, '486SX', 'Intel 80486SX', 1000, 1185000, 173, 20, 1, 1, 8, 0, 0, 3, 258, 'mid', 'p', 'I486SX'],
    ['intol', 1992, 3, '486DX2-66', 'Intel 486DX2-66', 800, 1200000, 81, 66, 1, 1, 8, 0, 0, 6, 682, 'high', 'p', 'I486'],
    ['intol', 1993, 3, 'Pentagon 60', 'Intel Pentium 60 (P5)', 800, 3100000, 294, 60, 1, 1, 16, 0, 0, 14.6, 878, 'high', '', 'Pentium_(original)'],
    ['intol', 1994, 3, 'Pentagon 100', 'Intel Pentium 100 (P54C)', 600, 3200000, 148, 100, 1, 1, 16, 0, 0, 10, 995, 'high', 'p', 'Pentium_(original)'],
    ['intol', 1994, 10, '486DX4-100', 'Intel 486DX4-100', 600, 1600000, 77, 100, 1, 1, 16, 0, 0, 5, 450, 'mid', 'p', 'I486'],
    ['intol', 1995, 11, 'Pentagon Pro 200', 'Intel Pentium Pro 200', 350, 5500000, 195, 200, 1, 1, 16, 256, 0, 35, 1325, 'high', '', 'Pentium_Pro'],
    ['intol', 1997, 1, 'Pentagon MMX 200', 'Intel Pentium MMX 200', 350, 4500000, 141, 200, 1, 1, 32, 0, 0, 15.7, 550, 'mid', 'p', 'Pentium_(original)'],
    ['intol', 1997, 5, 'Pentagon II 300', 'Intel Pentium II 300 (Klamath)', 350, 7500000, 195, 300, 1, 1, 32, 512, 0, 43, 1981, 'high', '', 'Pentium_II'],
    ['intol', 1998, 4, 'Celerity 266', 'Intel Celeron 266 (Covington)', 250, 7500000, 113, 266, 1, 1, 32, 0, 0, 16.6, 155, 'low', '', 'Celeron'],
    ['intol', 1999, 2, 'Pentagon III 500', 'Intel Pentium III 500 (Katmai)', 250, 9500000, 128, 500, 1, 1, 32, 512, 0, 28, 696, 'high', '', 'Pentium_III'],
    ['intol', 1999, 10, 'Pentagon III 733', 'Intel Pentium III 733 (Coppermine)', 180, 21000000, 80, 733, 1, 1, 32, 256, 0, 24, 776, 'high', 'p', 'Pentium_III'],
    ['intol', 2000, 3, 'Celerity 600', 'Intel Celeron 600 (Coppermine-128)', 180, 21000000, 80, 600, 1, 1, 32, 128, 0, 15, 181, 'low', 'p', 'Celeron'],
    ['intol', 2000, 11, 'Pentagon 4 1.5', 'Intel Pentium 4 1.5 GHz (Willamette)', 180, 42000000, 217, 1500, 1, 1, 20, 256, 0, 54.7, 819, 'high', '', 'Pentium_4'],
    ['intol', 2002, 1, 'Pentagon 4 2.2', 'Intel Pentium 4 2.2 GHz (Northwood)', 130, 55000000, 145, 2200, 1, 1, 20, 512, 0, 57, 562, 'high', '', 'Pentium_4'],
    ['intol', 2003, 3, 'Pentagon M 1.6', 'Intel Pentium M 1.6 (Banias)', 130, 77000000, 83, 1600, 1, 1, 64, 1024, 0, 24.5, 637, 'mid', '', 'Pentium_M'],
    ['intol', 2004, 2, 'Pentagon 4 3.2E', 'Intel Pentium 4 3.2E (Prescott)', 90, 112000000, 110, 3200, 1, 2, 28, 1024, 0, 89, 417, 'high', 'p', 'Pentium_4'],
    ['intol', 2005, 5, 'Pentagon D 840', 'Intel Pentium D 840 (Smithfield)', 90, 228000000, 206, 3200, 2, 2, 28, 2048, 0, 130, 530, 'high', '', 'Pentium_D'],
    ['intol', 2006, 7, 'Kore 2 Duo E6600', 'Intel Core 2 Duo E6600 (Conroe)', 65, 291000000, 143, 2400, 2, 2, 64, 4096, 0, 65, 316, 'mid', '', 'Conroe_(microprocessor)'],
    ['intol', 2006, 7, 'Kore 2 Extreme X6800', 'Intel Core 2 Extreme X6800', 65, 291000000, 143, 2930, 2, 2, 64, 4096, 0, 75, 999, 'high', '', 'Conroe_(microprocessor)'],
    ['intol', 2007, 1, 'Kore 2 Quad Q6600', 'Intel Core 2 Quad Q6600 (Kentsfield)', 65, 582000000, 286, 2400, 4, 4, 64, 8192, 0, 105, 851, 'high', 'c', 'Kentsfield_(microprocessor)'],
    ['intol', 2008, 1, 'Kore 2 Duo E8400', 'Intel Core 2 Duo E8400 (Wolfdale)', 45, 410000000, 107, 3000, 2, 2, 64, 6144, 0, 65, 183, 'mid', '', 'Wolfdale_(microprocessor)'],
    ['intol', 2008, 6, 'Atomic N270', 'Intel Atom N270', 45, 47000000, 26, 1600, 1, 2, 56, 512, 0, 2.5, 44, 'emb', '', 'Intel_Atom'],
    ['intol', 2008, 11, 'Kore i7-920', 'Intel Core i7-920 (Bloomfield)', 45, 731000000, 263, 2667, 4, 8, 64, 1024, 8192, 130, 284, 'high', '', 'Nehalem_(microarchitecture)'],
    ['intol', 2009, 9, 'Kore i5-750', 'Intel Core i5-750 (Lynnfield)', 45, 774000000, 296, 2667, 4, 4, 64, 1024, 8192, 95, 196, 'mid', '', 'Nehalem_(microarchitecture)'],
    ['intol', 2010, 1, 'Kore i3-530', 'Intel Core i3-530 (Clarkdale)', 32, 382000000, 81, 2933, 2, 4, 64, 512, 4096, 73, 113, 'low', '', 'Westmere_(microarchitecture)'],
    ['intol', 2011, 1, 'Kore i7-2600K', 'Intel Core i7-2600K (Sandy Bridge)', 32, 1160000000, 216, 3400, 4, 8, 64, 1024, 8192, 95, 317, 'high', '', 'Sandy_Bridge'],
    ['intol', 2011, 1, 'Kore i5-2500K', 'Intel Core i5-2500K (Sandy Bridge)', 32, 1160000000, 216, 3300, 4, 4, 64, 1024, 6144, 95, 216, 'mid', '', 'Sandy_Bridge'],
    ['intol', 2012, 4, 'Kore i7-3770K', 'Intel Core i7-3770K (Ivy Bridge)', 22, 1400000000, 160, 3500, 4, 8, 64, 1024, 8192, 77, 313, 'high', '', 'Ivy_Bridge_(microarchitecture)'],
    ['intol', 2013, 6, 'Kore i7-4770K', 'Intel Core i7-4770K (Haswell)', 22, 1400000000, 177, 3500, 4, 8, 64, 1024, 8192, 84, 339, 'high', '', 'Haswell_(microarchitecture)'],
    ['intol', 2014, 6, 'Pentagon G3258', 'Intel Pentium G3258 (Haswell)', 22, 0, 131, 3200, 2, 2, 64, 512, 3072, 53, 72, 'low', 's', 'Haswell_(microarchitecture)'],
    ['intol', 2014, 8, 'Kore i7-5960X', 'Intel Core i7-5960X (Haswell-E)', 22, 2600000000, 355, 3000, 8, 16, 64, 2048, 20480, 140, 999, 'high', '', 'Haswell_(microarchitecture)'],
    ['intol', 2015, 8, 'Kore i7-6700K', 'Intel Core i7-6700K (Skylake)', 14, 1750000000, 122, 4000, 4, 8, 64, 1024, 8192, 91, 339, 'high', '', 'Skylake_(microarchitecture)'],
    ['intol', 2015, 9, 'Kore i5-6600K', 'Intel Core i5-6600K (Skylake)', 14, 1750000000, 122, 3500, 4, 4, 64, 1024, 6144, 91, 243, 'mid', '', 'Skylake_(microarchitecture)'],
    ['intol', 2016, 5, 'Kore i7-6950X', 'Intel Core i7-6950X (Broadwell-E)', 14, 3200000000, 246, 3000, 10, 20, 64, 2560, 25600, 140, 1723, 'high', '', 'Broadwell_(microarchitecture)'],
    ['intol', 2017, 1, 'Kore i7-7700K', 'Intel Core i7-7700K (Kaby Lake)', 14, 1750000000, 126, 4200, 4, 8, 64, 1024, 8192, 91, 339, 'high', '', 'Kaby_Lake'],
    ['intol', 2017, 10, 'Kore i7-8700K', 'Intel Core i7-8700K (Coffee Lake)', 14, 0, 151, 3700, 6, 12, 64, 1536, 12288, 95, 359, 'high', '', 'Coffee_Lake'],
    ['intol', 2018, 10, 'Kore i9-9900K', 'Intel Core i9-9900K (Coffee Lake-R)', 14, 0, 178, 3600, 8, 16, 64, 2048, 16384, 95, 488, 'high', '', 'Coffee_Lake'],
    ['intol', 2020, 5, 'Kore i9-10900K', 'Intel Core i9-10900K (Comet Lake)', 14, 0, 206, 3700, 10, 20, 64, 2560, 20480, 125, 488, 'high', '', 'Comet_Lake'],
    ['intol', 2020, 5, 'Kore i5-10400', 'Intel Core i5-10400 (Comet Lake)', 14, 0, 149, 2900, 6, 12, 64, 1536, 12288, 65, 182, 'mid', '', 'Comet_Lake'],
    ['intol', 2021, 3, 'Kore i9-11900K', 'Intel Core i9-11900K (Rocket Lake)', 14, 6000000000, 276, 3500, 8, 16, 80, 4096, 16384, 125, 539, 'high', '', 'Rocket_Lake'],
    ['intol', 2021, 11, 'Kore i9-12900K', 'Intel Core i9-12900K (Alder Lake)', 10, 0, 215, 3200, 16, 24, 80, 14336, 30720, 125, 589, 'high', '', 'Alder_Lake'],
    ['intol', 2022, 1, 'Kore i3-12100', 'Intel Core i3-12100 (Alder Lake)', 10, 0, 163, 3300, 4, 8, 80, 5120, 12288, 60, 122, 'low', '', 'Alder_Lake'],
    ['intol', 2022, 10, 'Kore i9-13900K', 'Intel Core i9-13900K (Raptor Lake)', 10, 0, 257, 3000, 24, 32, 80, 32768, 36864, 125, 589, 'high', '', 'Raptor_Lake'],
    ['intol', 2022, 10, 'Kore i5-13600K', 'Intel Core i5-13600K (Raptor Lake)', 10, 0, 257, 3500, 14, 20, 80, 20480, 24576, 125, 319, 'mid', '', 'Raptor_Lake'],
    ['intol', 2023, 12, 'Kore Ultra 7 155H', 'Intel Core Ultra 7 155H (Meteor Lake)', 7, 0, 173, 1400, 16, 22, 80, 18432, 24576, 28, 400, 'mid', 'pc', 'Meteor_Lake'],
    ['intol', 2024, 10, 'Kore Ultra 9 285K', 'Intel Core Ultra 9 285K (Arrow Lake)', 3, 0, 243, 3700, 24, 24, 112, 40960, 36864, 125, 589, 'high', 'c', 'Arrow_Lake_(microprocessor)'],
    ['intol', 2024, 10, 'Kore Ultra 5 245K', 'Intel Core Ultra 5 245K (Arrow Lake)', 3, 0, 243, 4200, 14, 14, 112, 26624, 24576, 125, 309, 'mid', 'c', 'Arrow_Lake_(microprocessor)'],
    ['intol', 2026, 1, 'Kore Ultra X9 388H', 'Intel Core Ultra X9 388H (Panther Lake)', 2, 0, 200, 2000, 16, 16, 112, 24576, 18432, 25, 500, 'mid', 'psc', 'Panther_Lake'],
    // ---------------------------------------------------------------- Texas Instrumentz (TI)
    ['texin', 1971, 9, 'TMX-1795', 'TI TMX 1795', 10000, 3078, 30.64, 0.5, 1, 1, 0, 0, 0, 1, 100, 'emb', 'ps', 'Texas_Instruments_TMX_1795'],
    ['texin', 1974, 9, 'TMS-1000', 'TI TMS1000', 8000, 8000, 11, 0.4, 1, 1, 0, 0, 0, 0.1, 3, 'emb', 'p', 'Texas_Instruments_TMS1000'],
    ['texin', 1976, 6, 'TMS-9900', 'TI TMS9900', 6000, 8000, 0, 3, 1, 1, 0, 0, 0, 1, 100, 'mid', 'ps', 'Texas_Instruments_TMS9900'],
    // ---------------------------------------------------------------- Rokwell (Rockwell)
    ['rokwell', 1972, 11, 'PPS-4X', 'Rockwell PPS-4', 10000, 5000, 0, 0.2, 1, 1, 0, 0, 0, 0.5, 50, 'emb', 'ps', 'Rockwell_PPS-4'],
    ['rokwell', 1978, 1, 'R6502', 'Rockwell R6502', 8000, 4528, 21, 1, 1, 1, 0, 0, 0, 0.5, 15, 'low', 'p', 'MOS_Technology_6502'],
    ['rokwell', 1983, 1, 'R65C02', 'Rockwell R65C02', 3000, 11500, 6, 2, 1, 1, 0, 0, 0, 0.05, 10, 'emb', 'p', 'WDC_65C02'],
    // ---------------------------------------------------------------- Nacional Semi (National Semiconductor)
    ['nacsemi', 1975, 1, 'PEACE', 'National PACE', 8000, 7500, 0, 1.33, 1, 1, 0, 0, 0, 1, 150, 'mid', 'ps', 'National_Semiconductor_PACE'],
    ['nacsemi', 1976, 4, 'SC/MPX', 'National SC/MP', 8000, 5000, 0, 1, 1, 1, 0, 0, 0, 0.5, 10, 'emb', 'ps', 'National_Semiconductor_SC/MP'],
    ['nacsemi', 1982, 6, 'NS-32016', 'National NS32016', 3500, 60000, 0, 10, 1, 1, 0, 0, 0, 1.5, 289, 'high', 's', 'NS32000'],
    ['nacsemi', 1984, 6, 'NS-32032', 'National NS32032', 3000, 70000, 0, 10, 1, 1, 0, 0, 0, 1.5, 300, 'high', 'ps', 'NS32000'],
    ['nacsemi', 1987, 6, 'NS-32532', 'National NS32532', 1250, 370000, 0, 20, 1, 1, 1.5, 0, 0, 2, 300, 'high', 'ps', 'NS32000'],
    // ---------------------------------------------------------------- Motorala (Motorola / Freescale)
    ['motorala', 1974, 11, '6800', 'Motorola 6800', 6000, 4100, 16, 1, 1, 1, 0, 0, 0, 1, 360, 'high', '', 'Motorola_6800'],
    ['motorala', 1978, 9, '6809', 'Motorola 6809', 5000, 9000, 21, 1, 1, 1, 0, 0, 0, 1, 360, 'mid', 'p', 'Motorola_6809'],
    ['motorala', 1979, 9, '68000', 'Motorola 68000', 3500, 68000, 44, 8, 1, 1, 0, 0, 0, 1.4, 360, 'high', 'p', 'Motorola_68000'],
    ['motorala', 1984, 6, '68020', 'Motorola 68020', 2000, 190000, 85, 16, 1, 1, 0.25, 0, 0, 1.8, 487, 'high', '', 'Motorola_68020'],
    ['motorala', 1987, 9, '68030', 'Motorola 68030', 800, 273000, 102, 16, 1, 1, 0.5, 0, 0, 2.6, 395, 'high', 'p', 'Motorola_68030'],
    ['motorala', 1989, 6, '68332', 'Motorola 68332 (CPU32)', 1500, 0, 60, 16, 1, 1, 0, 0, 0, 0.6, 30, 'emb', 'ps', 'Freescale_683XX'],
    ['motorala', 1990, 1, '68040', 'Motorola 68040', 650, 1200000, 152, 25, 1, 1, 8, 0, 0, 6, 800, 'high', 'p', 'Motorola_68040'],
    ['motorala', 1994, 4, '68060', 'Motorola 68060', 600, 2500000, 218, 50, 1, 1, 16, 0, 0, 4, 263, 'mid', 'p', 'Motorola_68060'],
    ['motorala', 1994, 10, 'KoldFire 5102', 'Motorola ColdFire MCF5102', 600, 0, 50, 33, 1, 1, 2, 0, 0, 1, 20, 'emb', 'ps', 'NXP_ColdFire'],
    ['motorala', 1997, 1, 'PowerKUICC 860', 'Motorola MPC860 PowerQUICC', 500, 0, 50, 50, 1, 1, 8, 0, 0, 1.5, 60, 'emb', 'ps', 'PowerQUICC'],
    ['motorala', 1994, 12, 'PowerPS 604', 'PowerPC 604', 500, 3600000, 197, 100, 1, 1, 32, 0, 0, 14, 650, 'high', 'p', 'PowerPC_600'],
    ['motorala', 1999, 8, 'PowerPS G4 7400', 'PowerPC 7400 (G4)', 200, 10500000, 83, 400, 1, 1, 64, 0, 0, 8, 400, 'mid', 'p', 'PowerPC_7400'],
    ['motorala', 2002, 3, 'KoldFire 5282', 'Motorola ColdFire MCF5282', 250, 0, 40, 66, 1, 1, 2, 0, 0, 0.6, 15, 'emb', 'ps', 'NXP_ColdFire'],
    ['motorala', 2003, 11, 'PowerPS G4 7447', 'PowerPC 7447 (G4)', 130, 58000000, 98, 1000, 1, 1, 64, 512, 0, 15, 300, 'mid', 'p', 'PowerPC_7400'],
    ['motorala', 2006, 6, 'PowerPS e600 8641D', 'Freescale MPC8641D', 90, 0, 200, 1500, 2, 2, 64, 2048, 0, 25, 600, 'mid', 'ps', 'PowerPC_e600'],
    // ---------------------------------------------------------------- MOZ Technology (MOS Technology)
    ['moz', 1975, 9, '6502', 'MOS 6502', 8000, 4528, 21, 1, 1, 1, 0, 0, 0, 0.5, 25, 'low', '', 'MOS_Technology_6502'],
    ['moz', 1982, 1, '6510', 'MOS 6510', 8000, 4600, 0, 1, 1, 1, 0, 0, 0, 0.5, 10, 'emb', 'ps', 'MOS_Technology_6510'],
    ['moz', 1985, 6, '8502', 'MOS 8502', 3000, 5000, 0, 2, 1, 1, 0, 0, 0, 0.5, 8, 'emb', 'ps', 'MOS_Technology_8502'],
    // ---------------------------------------------------------------- Zilag (Zilog)
    ['zilag', 1976, 7, 'Z-80', 'Zilog Z80', 4000, 8500, 18, 2.5, 1, 1, 0, 0, 0, 1, 200, 'mid', 'p', 'Zilog_Z80'],
    ['zilag', 1979, 6, 'Z-8000', 'Zilog Z8000', 5000, 17500, 39.31, 4, 1, 1, 0, 0, 0, 1.5, 195, 'high', 'p', 'Zilog_Z8000'],
    ['zilag', 1986, 6, 'Z-80000', 'Zilog Z80000', 2000, 91000, 0, 10, 1, 1, 0.25, 0, 0, 1.5, 300, 'mid', 'ps', 'Zilog_Z80000'],
    ['zilag', 1987, 6, 'Z-280', 'Zilog Z280', 1500, 68000, 0, 10, 1, 1, 0.25, 0, 0, 1, 60, 'emb', 'ps', 'Zilog_Z280'],
    // ---------------------------------------------------------------- AMB (AMD)
    ['amb', 1975, 6, 'Am9080', 'AMD Am9080 (8080 clone)', 6000, 6000, 20, 2, 1, 1, 0, 0, 0, 1.3, 200, 'mid', 'p', 'AMD_Am9080'],
    ['amb', 1982, 6, 'Am8086', 'AMD 8086 (second source)', 3000, 29000, 33, 8, 1, 1, 0, 0, 0, 1.7, 90, 'mid', 'p', 'Intel_8086'],
    ['amb', 1984, 6, 'Am286', 'AMD 80286 (second source)', 1500, 134000, 49, 10, 1, 1, 0, 0, 0, 3, 150, 'mid', 'p', 'Intel_80286'],
    ['amb', 1991, 3, 'Am386DX-40', 'AMD Am386DX-40', 800, 275000, 0, 40, 1, 1, 0, 0, 0, 2.5, 281, 'mid', 'ps', 'Am386'],
    ['amb', 1993, 4, 'Am486DX2-66', 'AMD Am486DX2-66', 700, 1200000, 0, 66, 1, 1, 8, 0, 0, 6, 450, 'mid', 'ps', 'Am486'],
    ['amb', 1995, 11, 'Am5x86-133', 'AMD Am5x86-133', 350, 1600000, 0, 133, 1, 1, 16, 0, 0, 4, 150, 'low', 'ps', 'Am5x86'],
    ['amb', 1996, 3, 'K-5 PR100', 'AMD K5 PR100', 500, 4300000, 251, 100, 1, 1, 24, 0, 0, 12, 192, 'mid', 'p', 'AMD_K5'],
    ['amb', 1997, 4, 'K-6 233', 'AMD K6-233', 350, 8800000, 162, 233, 1, 1, 64, 0, 0, 28, 476, 'mid', 'p', 'AMD_K6'],
    ['amb', 1998, 5, 'K-6-2 300', 'AMD K6-2 300', 250, 9300000, 81, 300, 1, 1, 64, 0, 0, 17, 281, 'mid', 'p', 'AMD_K6-2'],
    ['amb', 1999, 2, 'K-6-III 400', 'AMD K6-III 400', 250, 21300000, 118, 400, 1, 1, 64, 256, 0, 26, 284, 'mid', '', 'AMD_K6-III'],
    ['amb', 1999, 6, 'Athlone 600', 'AMD Athlon 600 (K7)', 250, 22000000, 184, 600, 1, 1, 128, 512, 0, 45, 615, 'high', '', 'Athlon'],
    ['amb', 2000, 6, 'Athlone 1000', 'AMD Athlon 1 GHz (Thunderbird)', 180, 37000000, 120, 1000, 1, 1, 128, 256, 0, 54, 799, 'high', 'p', 'Athlon'],
    ['amb', 2000, 6, 'Duroh 700', 'AMD Duron 700', 180, 25000000, 100, 700, 1, 1, 128, 64, 0, 29, 112, 'low', 'p', 'Duron'],
    ['amb', 2001, 10, 'Athlone XP 1800+', 'AMD Athlon XP 1800+', 180, 37500000, 128, 1533, 1, 1, 128, 256, 0, 66, 252, 'mid', 'p', 'Athlon_XP'],
    ['amb', 2003, 2, 'Athlone XP 3000+', 'AMD Athlon XP 3000+ (Barton)', 130, 54300000, 101, 2167, 1, 1, 128, 512, 0, 74, 588, 'high', 'p', 'Athlon_XP'],
    ['amb', 2003, 9, 'Athlone 64 3200+', 'AMD Athlon 64 3200+', 130, 105900000, 193, 2000, 1, 1, 128, 1024, 0, 89, 417, 'high', '', 'Athlon_64'],
    ['amb', 2003, 9, 'Athlone 64 FX-51', 'AMD Athlon 64 FX-51', 130, 105900000, 193, 2200, 1, 1, 128, 1024, 0, 89, 733, 'high', '', 'Athlon_64'],
    ['amb', 2004, 7, 'Semperon 2800+', 'AMD Sempron 2800+', 130, 37500000, 84, 2000, 1, 1, 128, 256, 0, 62, 122, 'low', 'p', 'Sempron'],
    ['amb', 2005, 5, 'Athlone 64 X2 4800+', 'AMD Athlon 64 X2 4800+', 90, 233200000, 199, 2400, 2, 2, 128, 2048, 0, 110, 1001, 'high', '', 'Athlon_64_X2'],
    ['amb', 2007, 11, 'Phenomenon 9600', 'AMD Phenom 9600', 65, 463000000, 283, 2300, 4, 4, 128, 2048, 2048, 95, 283, 'mid', '', 'AMD_Phenom'],
    ['amb', 2009, 1, 'Phenomenon II X4 940', 'AMD Phenom II X4 940', 45, 758000000, 258, 3000, 4, 4, 128, 2048, 6144, 125, 275, 'mid', '', 'Phenom_II'],
    ['amb', 2010, 4, 'Phenomenon II X6 1090T', 'AMD Phenom II X6 1090T', 45, 904000000, 346, 3200, 6, 6, 128, 3072, 6144, 125, 295, 'high', '', 'Phenom_II'],
    ['amb', 2011, 6, 'A8-3850', 'AMD A8-3850 (Llano)', 32, 1178000000, 228, 2900, 4, 4, 128, 4096, 0, 100, 135, 'low', '', 'AMD_Accelerated_Processing_Unit'],
    ['amb', 2011, 10, 'FX-8150 Bulldozzer', 'AMD FX-8150 (Bulldozer)', 32, 1200000000, 315, 3600, 8, 8, 48, 8192, 8192, 125, 245, 'mid', '', 'Bulldozer_(microarchitecture)'],
    ['amb', 2012, 10, 'FX-8350', 'AMD FX-8350 (Piledriver)', 32, 1200000000, 315, 4000, 8, 8, 48, 8192, 8192, 125, 195, 'mid', '', 'Piledriver_(microarchitecture)'],
    ['amb', 2014, 1, 'A10-7850K', 'AMD A10-7850K (Kaveri)', 28, 2410000000, 245, 3700, 4, 4, 112, 4096, 0, 95, 173, 'low', '', 'AMD_Accelerated_Processing_Unit'],
    ['amb', 2017, 3, 'Ryzon 7 1800X', 'AMD Ryzen 7 1800X', 14, 4800000000, 192, 3600, 8, 16, 96, 4096, 16384, 95, 499, 'high', '', 'Ryzen'],
    ['amb', 2017, 4, 'Ryzon 5 1600', 'AMD Ryzen 5 1600', 14, 4800000000, 192, 3200, 6, 12, 96, 3072, 16384, 65, 219, 'mid', '', 'Ryzen'],
    ['amb', 2018, 4, 'Ryzon 7 2700X', 'AMD Ryzen 7 2700X', 12, 4800000000, 192, 3700, 8, 16, 96, 4096, 16384, 105, 329, 'high', '', 'Ryzen'],
    ['amb', 2019, 7, 'Ryzon 9 3900X', 'AMD Ryzen 9 3900X', 7, 9890000000, 273, 3800, 12, 24, 64, 6144, 65536, 105, 499, 'high', 'c', 'Ryzen'],
    ['amb', 2019, 7, 'Ryzon 5 3600', 'AMD Ryzen 5 3600', 7, 5990000000, 199, 3600, 6, 12, 64, 3072, 32768, 65, 199, 'mid', 'c', 'Ryzen'],
    ['amb', 2019, 11, 'Ryzon 9 3950X', 'AMD Ryzen 9 3950X', 7, 9890000000, 273, 3500, 16, 32, 64, 8192, 65536, 105, 749, 'high', 'c', 'Ryzen'],
    ['amb', 2020, 11, 'Ryzon 9 5950X', 'AMD Ryzen 9 5950X', 7, 10390000000, 287, 3400, 16, 32, 64, 8192, 65536, 105, 799, 'high', 'c', 'Ryzen'],
    ['amb', 2020, 11, 'Ryzon 5 5600X', 'AMD Ryzen 5 5600X', 7, 6240000000, 206, 3700, 6, 12, 64, 3072, 32768, 65, 299, 'mid', 'c', 'Ryzen'],
    ['amb', 2022, 4, 'Ryzon 7 5800X3D', 'AMD Ryzen 7 5800X3D', 7, 0, 247, 3400, 8, 16, 64, 4096, 98304, 105, 449, 'high', 'c', 'Ryzen'],
    ['amb', 2022, 9, 'Ryzon 9 7950X', 'AMD Ryzen 9 7950X', 5, 13140000000, 264, 4500, 16, 32, 64, 16384, 65536, 170, 699, 'high', 'c', 'Ryzen'],
    ['amb', 2022, 9, 'Ryzon 5 7600X', 'AMD Ryzen 5 7600X', 5, 0, 193, 4700, 6, 12, 64, 6144, 32768, 105, 299, 'mid', 'c', 'Ryzen'],
    ['amb', 2024, 8, 'Ryzon 9 9950X', 'AMD Ryzen 9 9950X', 4, 0, 263, 4300, 16, 32, 80, 16384, 65536, 170, 649, 'high', 'c', 'Ryzen'],
    ['amb', 2024, 8, 'Ryzon 5 9600X', 'AMD Ryzen 5 9600X', 4, 0, 193, 3900, 6, 12, 80, 6144, 32768, 65, 279, 'mid', 'c', 'Ryzen'],
    ['amb', 2025, 3, 'Ryzon 9 9950X3D', 'AMD Ryzen 9 9950X3D', 4, 0, 263, 4300, 16, 32, 80, 16384, 131072, 170, 699, 'high', 'c', 'Ryzen'],
    // ---------------------------------------------------------------- Cirix (Cyrix)
    ['cirix', 1992, 6, 'Cx-486SLC', 'Cyrix Cx486SLC', 800, 600000, 0, 25, 1, 1, 1, 0, 0, 2, 119, 'low', 'ps', 'Cyrix_Cx486SLC'],
    ['cirix', 1993, 10, 'Cx-486DX-40', 'Cyrix Cx486DX-40', 650, 1100000, 0, 40, 1, 1, 8, 0, 0, 3, 150, 'low', 'ps', 'Cyrix_Cx486'],
    ['cirix', 1996, 2, '6x86 PR166+', 'Cyrix 6x86 PR166+', 650, 3000000, 394, 133, 1, 1, 16, 0, 0, 21, 450, 'mid', 's', 'Cyrix_6x86'],
    ['cirix', 1997, 5, '6x86MX PR233', 'Cyrix 6x86MX PR233', 350, 6500000, 197, 188, 1, 1, 64, 0, 0, 20, 192, 'low', 'p', 'Cyrix_6x86'],
    ['cirix', 1998, 6, 'M-II 300', 'Cyrix MII 300', 250, 6500000, 0, 233, 1, 1, 64, 0, 0, 22, 100, 'low', 'ps', 'Cyrix_6x86'],
    // ---------------------------------------------------------------- Nexgem (NexGen)
    ['nexgem', 1994, 3, 'Nx-586 P90', 'NexGen Nx586 P90', 500, 3500000, 196, 84, 1, 1, 32, 0, 0, 10, 466, 'mid', 'p', 'NexGen'],
    ['nexgem', 1995, 6, 'Nx-586 P120', 'NexGen Nx586 P120', 500, 3500000, 196, 111, 1, 1, 32, 0, 0, 15, 310, 'mid', 'p', 'NexGen'],
    // ---------------------------------------------------------------- IBN (IBM)
    ['ibn', 1993, 10, 'PowerPS 601', 'PowerPC 601', 600, 2800000, 121, 66, 1, 1, 32, 0, 0, 9, 450, 'high', 'p', 'PowerPC_600'],
    ['ibn', 1994, 6, 'PowerPS 603', 'PowerPC 603', 500, 1600000, 84.76, 80, 1, 1, 16, 0, 0, 3, 165, 'mid', 'p', 'PowerPC_600'],
    ['ibn', 1997, 11, 'PowerPS 750 G3', 'PowerPC 750 (G3)', 250, 6350000, 67, 233, 1, 1, 64, 0, 0, 5.7, 250, 'mid', 'p', 'PowerPC_7xx'],
    ['ibn', 2003, 6, 'PowerPS 970 G5', 'PowerPC 970 (G5)', 130, 58000000, 118, 1800, 1, 1, 96, 512, 0, 42, 400, 'high', 'p', 'PowerPC_970'],
    ['ibn', 2005, 7, 'PowerPS 970MP', 'PowerPC 970MP', 90, 183000000, 154, 2000, 2, 2, 96, 2048, 0, 100, 500, 'high', 'p', 'PowerPC_970'],
    // ---------------------------------------------------------------- VIYA (VIA)
    ['viya', 2000, 2, 'Cirix III 533', 'VIA Cyrix III (Samuel)', 180, 11300000, 75, 533, 1, 1, 128, 0, 0, 11, 85, 'low', 'p', 'VIA_C3'],
    ['viya', 2001, 6, 'C-3 800', 'VIA C3 800 (Ezra)', 130, 15400000, 52, 800, 1, 1, 128, 64, 0, 7, 60, 'low', 'p', 'VIA_C3'],
    ['viya', 2003, 3, 'C-3 1000', 'VIA C3 1 GHz (Nehemiah)', 130, 20500000, 52, 1000, 1, 1, 128, 64, 0, 11, 50, 'low', 'p', 'VIA_C3'],
    ['viya', 2005, 5, 'C-7 1500', 'VIA C7 1.5 GHz', 90, 26000000, 30, 1500, 1, 1, 128, 128, 0, 12, 45, 'emb', 'p', 'VIA_C7'],
    ['viya', 2008, 5, 'Nanu L2100', 'VIA Nano L2100', 65, 94000000, 63, 1800, 1, 1, 128, 1024, 0, 25, 50, 'emb', 'p', 'VIA_Nano'],
    ['viya', 2011, 3, 'Nanu X2 L4350', 'VIA Nano X2 L4350', 40, 0, 66, 1600, 2, 2, 128, 2048, 0, 27, 60, 'emb', 'ps', 'VIA_Nano'],
    // ---------------------------------------------------------------- Transmeda (Transmeta)
    ['transmeda', 2000, 1, 'Krusoe TM5400', 'Transmeta Crusoe TM5400', 180, 36800000, 73, 600, 1, 1, 128, 256, 0, 2, 119, 'emb', 'p', 'Transmeta_Crusoe'],
    ['transmeda', 2004, 1, 'Effyceon TM8600', 'Transmeta Efficeon TM8600', 130, 0, 119, 1000, 1, 1, 192, 1024, 0, 7, 200, 'low', 'p', 'Transmeta_Efficeon'],
    // ---------------------------------------------------------------- Qualcon (Qualcomm)
    ['qualcon', 2007, 11, 'Snapdragone S1', 'Snapdragon S1 QSD8250', 65, 0, 40, 1000, 1, 1, 64, 256, 0, 2, 30, 'emb', 'ps', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2010, 6, 'Snapdragone S3', 'Snapdragon S3 MSM8660', 45, 0, 50, 1500, 2, 2, 64, 512, 0, 3, 30, 'emb', 'ps', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2012, 4, 'Snapdragone S4 Pro', 'Snapdragon S4 Pro APQ8064', 28, 0, 90, 1500, 4, 4, 64, 2048, 0, 4, 35, 'emb', 'ps', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2013, 11, 'Snapdragone 800', 'Snapdragon 800', 28, 0, 118, 2260, 4, 4, 64, 2048, 0, 5, 40, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2015, 3, 'Snapdragone 810', 'Snapdragon 810', 20, 0, 90, 2000, 8, 8, 80, 2560, 0, 6, 70, 'emb', 'ps', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2017, 3, 'Snapdragone 835', 'Snapdragon 835', 10, 3000000000, 72.3, 2450, 8, 8, 128, 3072, 0, 5, 60, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2018, 1, 'Snapdragone 845', 'Snapdragon 845', 10, 5300000000, 94, 2800, 8, 8, 128, 1792, 2048, 5, 60, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2018, 12, 'Snapdragone 8cx', 'Snapdragon 8cx', 7, 8500000000, 112, 2840, 8, 8, 128, 2560, 2048, 7, 120, 'low', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2019, 1, 'Snapdragone 855', 'Snapdragon 855', 7, 6700000000, 73, 2840, 8, 8, 128, 1792, 2048, 5, 65, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2020, 2, 'Snapdragone 865', 'Snapdragon 865', 7, 10300000000, 83.54, 2840, 8, 8, 128, 1792, 4096, 5, 85, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2022, 1, 'Snapdragone 8 Gen 1', 'Snapdragon 8 Gen 1', 4, 0, 110, 3000, 8, 8, 128, 2048, 6144, 7, 120, 'emb', 'ps', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2022, 11, 'Snapdragone 8 Gen 2', 'Snapdragon 8 Gen 2', 4, 16000000000, 120, 3200, 8, 8, 128, 2560, 8192, 7, 160, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    ['qualcon', 2024, 6, 'Snapdragone X Elite', 'Snapdragon X Elite X1E-80-100', 4, 0, 169, 3400, 12, 12, 288, 36864, 6144, 45, 300, 'mid', 'ps', 'Snapdragon_X'],
    ['qualcon', 2025, 9, 'Snapdragone 8 Elite Gen 5', 'Snapdragon 8 Elite Gen 5', 3, 24000000000, 126.2, 4600, 8, 8, 192, 24576, 0, 8, 280, 'emb', 'p', 'List_of_Qualcomm_Snapdragon_systems_on_chips'],
    // ---------------------------------------------------------------- Nvidea (NVIDIA Tegra)
    ['nvidea', 2010, 1, 'Tegro 2', 'Tegra 2', 40, 0, 49, 1000, 2, 2, 64, 1024, 0, 2, 25, 'emb', 'ps', 'Tegra'],
    ['nvidea', 2011, 11, 'Tegro 3', 'Tegra 3', 40, 0, 80, 1400, 4, 4, 64, 1024, 0, 3, 25, 'emb', 'ps', 'Tegra'],
    ['nvidea', 2013, 1, 'Tegro 4', 'Tegra 4', 28, 0, 80, 1900, 4, 4, 64, 2048, 0, 5, 30, 'emb', 'ps', 'Tegra'],
    ['nvidea', 2015, 1, 'Tegro X1', 'Tegra X1', 20, 0, 118, 1900, 4, 4, 80, 2048, 0, 10, 40, 'emb', 'ps', 'Tegra'],
    // ---------------------------------------------------------------- Samsong (Samsung Exynos)
    ['samsong', 2011, 2, 'Exinos 4210', 'Exynos 4210', 45, 0, 118, 1200, 2, 2, 64, 1024, 0, 3, 30, 'emb', 'ps', 'Exynos'],
    ['samsong', 2012, 5, 'Exinos 4412', 'Exynos 4412', 32, 0, 108, 1400, 4, 4, 64, 1024, 0, 4, 30, 'emb', 'ps', 'Exynos'],
    ['samsong', 2015, 4, 'Exinos 7420', 'Exynos 7420', 14, 0, 78, 2100, 8, 8, 80, 2560, 0, 5, 45, 'emb', 'ps', 'Exynos'],
    ['samsong', 2018, 3, 'Exinos 9810', 'Exynos 9810', 10, 0, 118, 2900, 8, 8, 128, 2560, 4096, 6, 55, 'emb', 'ps', 'Exynos'],
    ['samsong', 2020, 3, 'Exinos 990', 'Exynos 990', 7, 0, 91, 2730, 8, 8, 128, 3072, 3072, 6, 65, 'emb', 'ps', 'Exynos'],
    ['samsong', 2022, 2, 'Exinos 2200', 'Exynos 2200', 4, 0, 100, 2800, 8, 8, 128, 4096, 6144, 7, 100, 'emb', 'ps', 'Exynos'],
    ['samsong', 2025, 7, 'Exinos 2500', 'Exynos 2500', 3, 0, 110, 3300, 10, 10, 128, 8192, 16384, 8, 150, 'emb', 'ps', 'Exynos'],
    // ---------------------------------------------------------------- MediaTeq (MediaTek)
    ['mediateq', 2015, 3, 'Helios X10', 'Helio X10', 28, 0, 75, 2000, 8, 8, 64, 2048, 0, 5, 25, 'emb', 'ps', 'List_of_MediaTek_systems_on_chips'],
    ['mediateq', 2018, 3, 'Helios P60', 'Helio P60', 12, 0, 70, 2000, 8, 8, 64, 2048, 0, 5, 25, 'emb', 'ps', 'List_of_MediaTek_systems_on_chips'],
    ['mediateq', 2019, 11, 'Dimensiti 1000', 'Dimensity 1000', 7, 0, 90, 2600, 8, 8, 128, 2048, 2048, 6, 50, 'emb', 'ps', 'List_of_MediaTek_systems_on_chips'],
    ['mediateq', 2021, 11, 'Dimensiti 9000', 'Dimensity 9000', 4, 15300000000, 0, 3050, 8, 8, 128, 2560, 8192, 7, 100, 'emb', 'p', 'List_of_MediaTek_systems_on_chips'],
    ['mediateq', 2023, 11, 'Dimensiti 9300', 'Dimensity 9300', 4, 22700000000, 0, 3250, 8, 8, 128, 7168, 18432, 8, 155, 'emb', 'p', 'List_of_MediaTek_systems_on_chips'],
    ['mediateq', 2025, 9, 'Dimensiti 9500', 'Dimensity 9500', 3, 0, 120, 4210, 8, 8, 128, 8192, 16384, 8, 180, 'emb', 'ps', 'List_of_MediaTek_systems_on_chips'],
    // ---------------------------------------------------------------- Mikrochip (Microchip Technology), Hitachy (Hitachi SuperH), Atmal (Atmel)
    ['mikrochip', 1989, 6, 'PIK 16C54', 'Microchip PIC16C54', 1200, 0, 8, 20, 1, 1, 0, 0, 0, 0.05, 3, 'emb', 'ps', 'PIC_microcontrollers'],
    ['mikrochip', 1993, 6, 'PIK 16C84', 'Microchip PIC16C84 (EEPROM)', 1200, 0, 10, 10, 1, 1, 0, 0, 0, 0.05, 5, 'emb', 'ps', 'PIC16x84'],
    ['mikrochip', 1998, 6, 'PIK 16F84', 'Microchip PIC16F84 (Flash)', 800, 0, 8, 20, 1, 1, 0, 0, 0, 0.05, 3, 'emb', 'ps', 'PIC16x84'],
    ['mikrochip', 2002, 6, 'PIK 18F452', 'Microchip PIC18F452', 500, 0, 20, 40, 1, 1, 0, 0, 0, 0.1, 6, 'emb', 'ps', 'PIC_microcontrollers'],
    ['mikrochip', 2007, 11, 'PIK32 MX360', 'Microchip PIC32MX360 (MIPS M4K)', 180, 0, 25, 80, 1, 1, 0, 0, 0, 0.2, 5, 'emb', 'ps', 'PIC_microcontrollers'],
    ['mikrochip', 2013, 11, 'PIK32 MZ', 'Microchip PIC32MZ (MIPS microAptiv)', 65, 0, 30, 200, 1, 1, 32, 0, 0, 0.4, 8, 'emb', 'ps', 'PIC_microcontrollers'],
    ['hitachy', 1992, 6, 'SuperX SH-1', 'Hitachi SuperH SH-1', 800, 0, 50, 20, 1, 1, 8, 0, 0, 0.5, 20, 'emb', 'ps', 'SuperH'],
    ['hitachy', 1994, 6, 'SuperX SH-2', 'Hitachi SuperH SH-2 (Sega Saturn)', 500, 0, 40, 28.6, 1, 1, 4, 0, 0, 0.6, 25, 'emb', 'ps', 'SuperH'],
    ['hitachy', 1998, 6, 'SuperX SH-4', 'Hitachi SuperH SH-4 (Dreamcast)', 250, 3200000, 42, 200, 1, 1, 24, 0, 0, 1.5, 40, 'emb', 'ps', 'SuperH'],
    ['atmal', 1996, 9, 'AT-90S1200', 'Atmel AVR AT90S1200', 800, 0, 6, 12, 1, 1, 0, 0, 0, 0.05, 2, 'emb', 'ps', 'AVR_microcontrollers'],
    ['atmal', 1998, 6, 'AT-90S8515', 'Atmel AVR AT90S8515', 600, 0, 15, 8, 1, 1, 0, 0, 0, 0.05, 5, 'emb', 'ps', 'AVR_microcontrollers'],
    ['atmal', 2002, 6, 'ATmegga 128', 'Atmel ATmega128', 350, 0, 25, 16, 1, 1, 0, 0, 0, 0.1, 8, 'emb', 'ps', 'ATmega'],
    ['atmal', 2009, 1, 'ATmegga 328P', 'Atmel ATmega328P (Arduino)', 250, 0, 10, 20, 1, 1, 0, 0, 0, 0.05, 2, 'emb', 'ps', 'ATmega328'],
    ['atmal', 2010, 6, 'SAMM 3U', 'Atmel SAM3U (ARM Cortex-M3)', 130, 0, 25, 96, 1, 1, 0, 0, 0, 0.2, 5, 'emb', 'ps', 'Atmel_ARM-based_processors'],
    ['atmal', 2014, 6, 'SAMM D21', 'Atmel SAM D21 (ARM Cortex-M0+)', 90, 0, 10, 48, 1, 1, 0, 0, 0, 0.05, 2, 'emb', 'ps', 'Atmel_ARM-based_processors'],
    // ---------------------------------------------------------------- Appel Silicon (Apple M-series)
    ['appel', 2020, 11, 'M-1', 'Apple M1', 5, 16000000000, 119, 3200, 8, 8, 192, 16384, 8192, 20, 300, 'mid', 'p', 'Apple_M1'],
    ['appel', 2021, 10, 'M-1 Max', 'Apple M1 Max', 5, 57000000000, 420.2, 3230, 10, 10, 192, 28672, 49152, 60, 600, 'high', 'p', 'Apple_M1'],
    ['appel', 2022, 6, 'M-2', 'Apple M2', 5, 20000000000, 155, 3490, 8, 8, 192, 20480, 8192, 22, 300, 'mid', 'p', 'Apple_M2'],
    ['appel', 2023, 10, 'M-3', 'Apple M3', 3, 25000000000, 0, 4050, 8, 8, 192, 20480, 8192, 22, 300, 'mid', 'p', 'Apple_M3'],
    ['appel', 2023, 10, 'M-3 Max', 'Apple M3 Max', 3, 92000000000, 0, 4050, 16, 16, 192, 36864, 49152, 75, 700, 'high', 'p', 'Apple_M3'],
    ['appel', 2024, 5, 'M-4', 'Apple M4', 3, 28000000000, 0, 4400, 10, 10, 192, 20480, 8192, 22, 300, 'mid', 'p', 'Apple_M4'],
    ['appel', 2024, 10, 'M-4 Max', 'Apple M4 Max', 3, 0, 450, 4510, 16, 16, 192, 36864, 49152, 80, 700, 'high', 'ps', 'Apple_M4'],
    ['appel', 2025, 10, 'M-5', 'Apple M5', 3, 0, 160, 4610, 10, 10, 192, 20480, 8192, 22, 320, 'mid', 'ps', 'Apple_M5']
  ];
  CT.HIST_CHIPS = H.map(function (r, i) {
    return { idx: i, co: r[0], y: r[1], m: r[2], name: r[3], ref: r[4], nm: r[5], T: r[6], die: r[7], mhz: r[8], cores: r[9], thr: r[10],
      l1: r[11], l2: r[12], l3: r[13], tdp: r[14], price: r[15], seg: r[16], flags: r[17], src: r[18], yf: r[1] + (r[2] - 1) / 12 };
  });
  // chips of x86 vendors that are not x86 (pre-8086 parts, 8051 MCU) do not get the x86 platform bonus
  CT.histNonX86 = function (idx) {
    var c = CT.HIST_CHIPS[idx]; return !!c && (c.flags.indexOf('n') >= 0 || c.yf < 1978);
  };
  // Four dated history events that build the x86 software lock-in (historical-rivals mode only).
  // lvl = platform attractiveness multiplier for x86 vendors' chips from that date on; dem = temporary segment demand boost.
  // Sources: IBM PC (Aug 12 1981) https://en.wikipedia.org/wiki/IBM_Personal_Computer ;
  // Intel–AMD second-source contract (Feb 1982) https://en.wikipedia.org/wiki/AMD ; Wintel https://en.wikipedia.org/wiki/Wintel ,
  // Windows 3.0 (May 22 1990) https://en.wikipedia.org/wiki/Windows_3.0 ; Windows 95 (Aug 24 1995) https://en.wikipedia.org/wiki/Windows_95
  CT.X86_EVENTS = [
    { id: 'ibnpc', y: 1981, m: 8, d: 12, lvl: 1.8, dem: { mid: 1.3, high: 1.2 }, days: 720, replaces: 1981 },
    { id: 'second', y: 1982, m: 2, lvl: 2.0, joins: 'amb' },
    { id: 'wintel', y: 1990, m: 5, d: 22, lvl: 5.0, dem: { mid: 1.15, low: 1.1 }, days: 540 },
    { id: 'win95', y: 1995, m: 8, d: 24, lvl: 5.5, dem: { mid: 1.25, low: 1.2 }, days: 540, replaces: 1995 }
  ];
  // The player can join x86 only through three historical windows (closed for good from 2000):
  //  second — 1981.6–1985: direct second-source contract with Intol (needs the IBN PC); fee + royalty
  //  clone  — 1988–1995: clean-room reverse engineering (Cirix/AMB style); cheap up front, then lawsuits: court costs,
  //           and a verdict after 2–4 years: cross-licence win, settlement (lump sum + royalty) or injunction (x86 lost)
  //  buy    — 1996–1999: buy an x86 start-up that holds a licence (AMB↔Nexgem 1996, VIYA↔Cirix and Centaur 1999)
  // Sources: https://www.stratrix.com/standards-war/amd-vs-intel-the-long-x86 ,
  // https://hackaday.com/2024/11/12/a-brief-history-of-cyrix-or-how-to-get-sued-by-intel-a-lot/ , https://www.edn.com/via-to-buy-idts-x86-processor-business/
  CT.X86_ROUTES = [
    { id: 'second', from: 1981 + 7 / 12, to: 1986, fee: 60e6, royalty: 0.06, share: 0.6, needs: 'ibnpc' },
    { id: 'clone', from: 1988, to: 1996, fee: 25e6, royalty: 0, share: 0.5, legalM: 1.5e6 },
    { id: 'buy', from: 1996, to: 2000, fee: 300e6, royalty: 0, share: 0.6 }
  ];
  CT.X86_CLOSED = 2000;
  CT.x86Route = function (id) { return CT.X86_ROUTES.filter(function (r) { return r.id === id; })[0]; };
  // the route open right now (or null)
  CT.x86OpenRoute = function (S, yf) {
    if (!S.x86 || S.x86.licensed) return null;
    return CT.X86_ROUTES.filter(function (r) {
      return yf >= r.from && yf < r.to && (!r.needs || S.x86.fired.indexOf(r.needs) >= 0) && (S.x86.failed || []).indexOf(r.id) < 0;
    })[0] || null;
  };
  // current x86 multiplier for a vendor share (1 = full x86 vendor). Fades as mobile/ARM erodes the lock-in after 2008.
  CT.x86Mult = function (S, share, yf, segId) {
    if (!S.x86 || !share) return 1;
    var lvl = 1; S.x86.fired.forEach(function (id) { var e = CT.X86_EVENTS.filter(function (x) { return x.id === id; })[0]; if (e && e.lvl > lvl) lvl = e.lvl; });
    var fade = yf > 1998 ? Math.max(0.15, 1 - (yf - 1998) * 0.2) : 1;
    var seg = segId === 'emb' ? 0.3 : 1;
    return 1 + (lvl - 1) * fade * seg * share;
  };
  CT.x86Share = function (S, id) {
    if (!S.x86) return 0;
    if (id === 'you') return S.x86.licensed ? S.x86.share || 0.5 : 0;
    var c = CT.histCompany(id); if (!c || !c.x86) return 0;
    if (id === 'amb' && S.x86.fired.indexOf('second') < 0) return 0;
    return c.x86;
  };
  CT.x86Init = function (S, silentUpTo) {
    S.x86 = { fired: [], licensed: false, failed: [], told: [] };
    if (silentUpTo) {
      CT.X86_EVENTS.forEach(function (e) { if (e.y + (e.m - 1) / 12 <= silentUpTo) S.x86.fired.push(e.id); });
      CT.X86_ROUTES.forEach(function (r) { if (silentUpTo >= r.from) S.x86.told.push('x86_open_' + r.id); if (silentUpTo >= r.to) S.x86.told.push('x86_close_' + r.id); });
      if (silentUpTo >= CT.X86_CLOSED) S.x86.told.push('x86_closed');
    }
  };
  CT.histCompany = function (id) { for (var i = 0; i < CT.HIST_COMPANIES.length; i++) if (CT.HIST_COMPANIES[i].id === id) return CT.HIST_COMPANIES[i]; return null; };
  // Wikipedia "Instructions per second" table (Dhrystone-class MIPS; early chips "not Dhrystone").
  // Number < 50 → instructions per clock (× the chip's clock here); larger → absolute MIPS for that exact model.
  CT.HIST_MIPS_REF = { '4004': 0.124, '8080': 0.145, '8085': 0.145, '6502': 0.43, 'Z-80': 0.145, '6809': 0.42, '8086': 0.066, '8088': 0.075,
    '68000': 0.175, 'Z-8000': 0.25, '80286': 0.107, '68020': 0.303, '386DX': 0.134, '68030': 0.36, '486DX': 0.348, '68040': 1.1,
    'Am386DX-40': 0.225, '486DX2-66': 0.388, 'PowerPS 601': 1.971, '486DX4-100': 0.7, '68060': 1.33, 'Pentagon 100': 1.88, 'PowerPS 603': 1.414,
    'Pentagon Pro 200': 2.7, 'PowerPS 750 G3': 2.3, 'Pentagon III 500': 3.4, 'Athlone 1000': 3.0, 'Athlone XP 3000+': 4.1, 'C-7 1500': 1.4,
    'Athlone 64 X2 4800+': 7.3, 'Kore 2 Extreme X6800': 27079, 'Atomic N270': 3846, 'Kore i7-920': 82300, 'Phenomenon II X4 940': 42820,
    'Kore i5-2500K': 83000, 'FX-8150 Bulldozzer': 90749, 'Kore i7-2600K': 117160, 'FX-8350': 97125, 'Kore i7-3770K': 106924,
    'Kore i7-4770K': 133740, 'Kore i7-5960X': 298190, 'Kore i7-6950X': 320440, 'Krusoe TM5400': 1.2, '486SX': 0.348, 'Pentagon 60': 1.88, '386SX': 0.134, 'Kore 2 Duo E6600': 9.24, 'Kore 2 Duo E8400': 9.24, 'Kore 2 Quad Q6600': 18.4, 'Am486DX2-66': 0.388, 'Tegro 3': 13800,
    // family estimates (no published Dhrystone figure): IPC of the same micro-architecture class
    'Cx-486SLC': 0.2, 'Cx-486DX-40': 0.35, 'Nx-586 P120': 1.9, 'Pentagon MMX 200': 2.0, 'K-6 233': 2.2, '6x86MX PR233': 2.2, 'Pentagon II 300': 3.0, 'Celerity 266': 3.0,
    'Pentagon III 733': 3.4, 'Celerity 600': 3.4, 'Pentagon 4 1.5': 3.0, 'Pentagon 4 2.2': 3.0, 'Pentagon 4 3.2E': 3.0, 'Snapdragone S1': 2.1, 'Ryzon 7 1800X': 304510, 'Kore i9-9900K': 412090, 'Ryzon 9 3950X': 749070 };
})(typeof window !== 'undefined' ? window : globalThis);
