import type { BusGenId, CoolerDef, CoolingId } from '../types/platform';

export const COOLERS: Record<CoolingId, CoolerDef> = {
  passive: {
    id: 'passive', cost: 0, rthMult: 1.25, maxPow: 15, silent: true,
    nameRu: 'Пассивное ($0)', nameEn: 'Passive ($0)',
  },
  box: {
    id: 'box', cost: 10, rthMult: 0.85, maxPow: 140, silent: false,
    nameRu: 'Штатный кулер ($10)', nameEn: 'Box cooler ($10)',
  },
  tower: {
    id: 'tower', cost: 42, rthMult: 0.58, maxPow: 500, silent: false,
    nameRu: 'Башня / СВО ($42)', nameEn: 'Tower / AIO ($42)',
  },
};

export const COOLER_LIST: CoolerDef[] = [COOLERS.passive, COOLERS.box, COOLERS.tower];

export const BUS_GENS: { id: BusGenId; year: number; label: string }[] = [
  { id: 'isa', year: 1971, label: 'ISA / Local Bus' },
  { id: 'pci', year: 1993, label: 'PCI / AGP' },
  { id: 'pcie', year: 2004, label: 'PCIe 1–4' },
  { id: 'pcie5', year: 2022, label: 'PCIe 5 / CXL' },
];

/**
 * T-28 (audit 058 #13): display name of a bus generation, dated by when the socket was created. The IBM PC bus
 * (later ISA) is 1981; before it microprocessor boards used S-100 (Altair, 1975) or Intel Multibus (1974–75), and in
 * 1971–73 a CPU simply sat in a DIP on the maker's own board.
 */
export function busLabel(id: BusGenId, yf: number): string {
  if (id === 'isa') return yf < 1974 ? 'DIP' : yf < 1981 ? 'S-100 / Multibus' : 'ISA';
  if (id === 'pci') return 'PCI';
  if (id === 'pcie') return 'PCIe';
  return 'PCIe 5';
}

export function busGenAt(yf: number): BusGenId {
  let id: BusGenId = 'isa';
  for (const b of BUS_GENS) if (yf >= b.year) id = b.id;
  return id;
}

export function coolerById(id?: CoolingId): CoolerDef {
  return COOLERS[id || 'box'] || COOLERS.box;
}
