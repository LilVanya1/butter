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

export function busGenAt(yf: number): BusGenId {
  let id: BusGenId = 'isa';
  for (const b of BUS_GENS) if (yf >= b.year) id = b.id;
  return id;
}

export function coolerById(id?: CoolingId): CoolerDef {
  return COOLERS[id || 'box'] || COOLERS.box;
}
