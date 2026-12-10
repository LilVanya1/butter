import type { PriceRef } from '../types/contracts';

/**
 * Sourced unit prices of historical deals, nominal dollars of `year` (converted to 2026 $ by the game CPI table when a
 * tender opens). For cost-plus (space / military) tenders `usd` is the per-chip qualification and rad-hard screening
 * cost that the buyer reimburses at cost + fee. `est: true` marks estimates where no public per-unit figure exists;
 * the reasoning is in `src` and in REALISM.md §14.
 */
export const PRICE_REFS: Record<string, PriceRef> = {
  busicom_1971: { usd: 19.5, year: 1970, down: 0.1, src: 'Intel–NCM agreement, 6 Feb 1970: ARU $19.50/chip for the first 50,000; 60,000 kits over 36 months; $60,000 development charge. Busicom won a price cut in 1971.' },
  casio_calc_1974: { usd: 2, year: 1974, down: 0.1, src: 'TI TMS1000 ≈ $2 in volume (Computer History Museum, Silicon Engine 1974).' },
  gm_delco_1976: { usd: 9, year: 1978, down: 0.03, est: true, src: 'Motorola 6801-class automotive MCU in volume; the 6800 family fell from $175 (1974) to single digits.' },
  atarri_1977: { usd: 6, year: 1975, down: 0.05, src: 'MOS 6507 + RIOT negotiated at $12 a pair in 1975; MOS quoted $5 per 6502 in large quantities (Wikipedia “Atari 2600”; J. Decuir, IEEE CES).' },
  apple_ii_1977: { usd: 8, year: 1977, down: 0.1, est: true, src: 'MOS 6502: $25 at launch (1975), $5 quoted for large quantities (Decuir); Apple volumes were small in 1977.' },
  trs80_1977: { usd: 10, year: 1977, down: 0.1, est: true, src: 'Z80 volume price in 1977, between the $5 6502 and 8080-class parts.' },
  aero_1978: { usd: 3000, year: 1978, est: true, src: 'Per-chip rad-hard screening and lot qualification of an SOS 1802 (estimate).' },
  spaceinv_1978: { usd: 8, year: 1978, down: 0.1, est: true, src: '8080-class CPU (incl. NEC µPD8080A second sources), 1978 volume price.' },
  atari_800_1979: { usd: 5, year: 1979, down: 0.08, est: true, src: 'MOS quoted $5 per 6502 in large quantities (Decuir).' },
  bosch_motronic_1979: { usd: 6, year: 1980, down: 0.03, est: true, src: '8048/8051-class MCU in automotive volume.' },
  ibn_pc_1980: { usd: 8, year: 1981, down: 0.2, src: 'IBM targeted ~$5 per 8088 in volume; Intel committed to reach $5 within two years; list $14.10 at 100 units, July 1981 (EEJournal 2022; Wikipedia “Intel 8088”).' },
  pacman_1980: { usd: 4, year: 1980, down: 0.1, est: true, src: 'Z80 volume price in 1980.' },
  zx_spectrum_1982: { usd: 3, year: 1982, down: 0.1, est: true, src: 'Z80A (incl. NEC µPD780) volume price in 1982.' },
  mil_1750a_1982: { usd: 1500, year: 1982, est: true, src: 'MIL-STD-883 screening and lot acceptance per chip (estimate).' },
  apple_mac_1983: { usd: 15, year: 1984, down: 0.1, src: 'Jobs got the 68000 at $15 for a one-million-chip commitment, average $14.76 (Wikipedia “Motorola 68000”).' },
  ibm_at_1983: { usd: 142, year: 1984, down: 0.2, src: '80286: $360 at 100 units (Feb 1982), $142 at 1,000 units (1984) (K. Polsson, Chronology of Microprocessors).' },
  nintendu_1983: { usd: 4, year: 1983, down: 0.08, est: true, src: '6502-class die in volume (MOS $5 in 1975); the Ricoh 2A03 price is not public.' },
  amiga_1985: { usd: 9, year: 1985, down: 0.1, est: true, src: 'Between Apple’s $15 (1984) and $18.90 list for a 16 MHz 68000 at 100 units (1988).' },
  compaq_386_1986: { usd: 220, year: 1986, down: 0.2, est: true, src: '386DX-16 list ≈ $299 at 100 units (1986); OEM volume discount assumed.' },
  gameboy_1987: { usd: 5, year: 1989, down: 0.08, est: true, src: 'Sharp LR35902 price not public; Z80-class SoC in volume.' },
  sega_genesis_1988: { usd: 3, year: 1988, down: 0.08, est: true, src: '68000-16 list $18.90 at 100+ (1988, Tech Monitor); Sega bought 300,000 Signetics 68000s at about a tenth of the normal price (Sega hardware history).' },
  appel_1993: { usd: 280, year: 1994, down: 0.15, src: 'PowerPC 601-66: $374 at 20,000 units (Motorola, MPR 10 May 1993); $257 at 1,000 units by July 1994 (MPR).' },
  n64_1994: { usd: 30, year: 1996, down: 0.12, est: true, src: 'NEC VR4300 $45 at 10,000 units, manufacturing cost ≈ $15 (MPR 8 May 1995); Nintendo volume price assumed.' },
  sony_ps1_1994: { usd: 25, year: 1995, down: 0.12, est: true, src: 'LSI Logic CW33300 (R3000A + GTE); R3000-class embedded parts ≈ $20–30 in volume.' },
  cisco_1994: { usd: 90, year: 1995, down: 0.1, est: true, src: 'IDT / NEC R4600-class 100 MHz RISC, OEM price.' },
  auto_1995: { usd: 15, year: 1996, down: 0.03, est: true, src: 'Motorola 68332 / MPC5xx automotive MCUs.' },
  cray_t3e_1995: { usd: 1200, year: 1996, down: 0.1, est: true, src: 'DEC Alpha 21164-300 list ≈ $2,900 at 1,000 units (1995); Cray volume price assumed.' },
  palm_pilot_1996: { usd: 15, year: 1996, down: 0.1, est: true, src: 'Motorola DragonBall MC68328 OEM price.' },
  directv_stb_1996: { usd: 15, year: 1997, down: 0.08, est: true, src: 'Set-top box CPU (ST20, LSI) OEM price.' },
  aero_1996: { usd: 100_000, year: 2002, src: 'RAD6000 ≈ $200,000 per board, RAD750 “comparable” (Military & Aerospace Electronics, 2002); half assumed to be the screened rad-hard CPU.' },
  dreamcast_1997: { usd: 30, year: 1998, down: 0.12, est: true, src: 'Hitachi SH-4 (SH7750) $40 at 10,000 units (1998, MPR / Hitachi); Sega volume price assumed.' },
  nokia_1997: { usd: 8, year: 1998, down: 0.12, est: true, src: 'ARM7TDMI-based baseband CPU share of a GSM phone BOM.' },
  sany_ps2_1999: { usd: 90, year: 2000, down: 0.15, est: true, src: 'Emotion Engine manufacturing cost estimated at $100–130 on 0.25 µm (NYT 4 May 1999; MPR 19 Apr 1999); falls with every shrink.' },
  gamecube_1999: { usd: 40, year: 2001, down: 0.1, est: true, src: 'IBM–Nintendo Gekko deal ≈ $1 bn over the console life (1999) ÷ ≈ 22 M GameCubes ≈ $45 incl. design.' },
  xbox_2000: { usd: 50, year: 2001, down: 0.1, est: true, src: 'Intel “cut its offer to the bone” to win Xbox (EE Times, 17 Mar 2000); Coppermine/Celeron OEM parts were $60–150 in 2001.' },
  ipod_2001: { usd: 11, year: 2004, down: 0.12, est: true, src: 'PortalPlayer revenue $92.6 M in 2004 (S-1) ÷ ≈ 8 M iPods ≈ $11 per SoC.' },
  ps3_cell_2001: { usd: 89, year: 2006, down: 0.25, src: 'Cell BE $89 (iSuppli PS3 teardown, Nov 2006) → $64 (2007) → $46 (2008, iSuppli).' },
  ds_2004: { usd: 10, year: 2005, down: 0.1, est: true, src: 'ARM9 + ARM7 handheld SoC.' },
  xboks_2004: { usd: 106, year: 2005, down: 0.15, src: 'Xbox 360 Xenon CPU $106 (iSuppli teardown, Nov 2005; EDN).' },
  wii_2004: { usd: 13, year: 2006, down: 0.1, src: 'IBM Broadway CPU $13 (Wii teardown, 2006).' },
  appel_2005: { usd: 200, year: 2006, down: 0.1, est: true, src: 'Core Duo list $241–637 at 1,000 units (Jan 2006); Apple volume discount assumed.' },
  iphone_2005: { usd: 14.25, year: 2007, down: 0.1, src: 'Samsung application processor $14.25 (iSuppli iPhone teardown, July 2007).' },
  kindle_2007: { usd: 12, year: 2008, down: 0.1, est: true, src: 'Freescale i.MX31 OEM price.' },
  smart_tv_2010: { usd: 15, year: 2011, down: 0.1, est: true, src: 'Dual Cortex-A9 TV SoC ASP $10–20.' },
  ps4_2011: { usd: 100, year: 2013, down: 0.1, src: 'AMD APU $100 in PS4 (IHS teardown, Nov 2013).' },
  xbox_one_2012: { usd: 110, year: 2013, down: 0.1, src: 'AMD APU $110 in Xbox One (IHS teardown, Nov 2013).' },
  raspberry_pi_2012: { usd: 6, year: 2012, down: 0.08, est: true, src: 'Broadcom BCM2835 for a $35 board.' },
  auto_2015: { usd: 45, year: 2016, down: 0.03, est: true, src: 'ADAS / infotainment SoC (Mobileye EyeQ3 ASP ≈ $45–50).' },
  switch_2015: { usd: 35, year: 2017, down: 0.08, est: true, src: 'Custom Tegra X1; Fomalhaut put tablet + dock at ≈ $167 without Joy-Cons (2017).' },
  iot_2016: { usd: 5, year: 2017, down: 0.1, est: true, src: 'IoT application processor ASP $2–6 (TI DM3725 in Echo Dot).' },
  sany_ps5_2019: { usd: 110, year: 2020, down: 0.08, est: true, src: 'Oberon SoC ≈ 308 mm² on N7, die ≈ $55–72; analysts put the packaged APU at $100–125.' },
  exascale_2019: { usd: 3000, year: 2021, down: 0.05, est: true, src: 'EPYC 7763-class list ≈ $7,890; DOE system prices imply a deep discount.' },
  cloud_aws_2022: { usd: 800, year: 2022, down: 0.08, est: true, src: '64-core server CPU at hyperscaler volume (EPYC list $4–8k, deep discounts).' },
  nasa_hpsc_2022: { usd: 20_000, year: 2022, est: true, src: 'NASA picked Microchip for HPSC at $50 M (Aug 2022) — that is the NRE; per-chip screening estimate.' },
};

/** Buyer's ceiling over the reference price: big console buyers squeeze hardest, HPC / network / cloud least. */
export const PRICE_SLACK: Record<string, number> = { console: 0.05, consumer: 0.06, auto: 0.06, pc: 0.08, net: 0.1, hpc: 0.1, cloud: 0.1, gov: 0.5 };

/** Procedural tenders: buyer volume discount off the cheapest comparable chip on the market. */
export const PROC_DISCOUNT: Record<string, number> = { oem_pc: 0.8, oem_term: 0.85, industrial: 0.9, automotors: 0.75, cloud_dc: 0.8, aerospace: 1 };

/** Procedural yearly price-down written into the supply agreement. */
export const PROC_DOWN: Record<string, number> = { oem_pc: 0.1, oem_term: 0.05, industrial: 0.03, automotors: 0.03, cloud_dc: 0.08, aerospace: 0 };

/** Cost-plus fee cap: FAR 15.404-4 limits the fee to 10 % of estimated cost (15 % for R&D). */
export const COST_PLUS_FEE_MAX = 0.15;
