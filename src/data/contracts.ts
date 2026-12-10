import type { ClientDef, HistTenderDef } from '../types/contracts';
import { HIST_TENDERS_BASE } from './contracts-base';
import { HIST_TENDERS_EXTRA } from './contracts-extra';

export const CONTRACT_CLIENTS: Record<string, ClientDef> = {
  busicom: { id: 'busicom', nameRu: 'Busicom (Nippon Calc)', nameEn: 'Busicom (Nippon Calc)', sector: 'consumer' },
  ibn: { id: 'ibn', nameRu: 'IBM', nameEn: 'IBM', sector: 'pc' },
  atarri: { id: 'atarri', nameRu: 'Atari', nameEn: 'Atari', sector: 'console' },
  nintendu: { id: 'nintendu', nameRu: 'Nintendo', nameEn: 'Nintendo', sector: 'console' },
  sega: { id: 'sega', nameRu: 'Sega', nameEn: 'Sega', sector: 'console' },
  sany: { id: 'sany', nameRu: 'Sony PlayStation', nameEn: 'Sony PlayStation', sector: 'console' },
  xboks: { id: 'xboks', nameRu: 'Microsoft Xbox', nameEn: 'Microsoft Xbox', sector: 'console' },
  appel: { id: 'appel', nameRu: 'Apple', nameEn: 'Apple', sector: 'pc' },
  aerospace: { id: 'aerospace', nameRu: 'NASA / JPL', nameEn: 'NASA / JPL', sector: 'gov' },
  automotors: { id: 'automotors', nameRu: 'GM / Delco Electronics', nameEn: 'GM / Delco Electronics', sector: 'auto' },
  oem_pc: { id: 'oem_pc', nameRu: 'Compaq / Dell OEM', nameEn: 'Compaq / Dell OEM', sector: 'pc' },
  // T-28 (audit 058 #13): before Compaq (1982) and Dell (1984) the volume OEM buyers were terminal and desktop-computer
  // makers — Datapoint commissioned the 8008 (1970), HP and DEC built desktop calculators and terminals.
  oem_term: { id: 'oem_term', nameRu: 'Datapoint / HP / DEC', nameEn: 'Datapoint / HP / DEC', sector: 'pc' },
  cloud_dc: { id: 'cloud_dc', nameRu: 'AWS / Cloud DC', nameEn: 'AWS / Cloud DC', sector: 'cloud' },
  industrial: { id: 'industrial', nameRu: 'Siemens / Rockwell Control', nameEn: 'Siemens / Rockwell Control', sector: 'auto' },
  casio: { id: 'casio', nameRu: 'Casio / Sharp', nameEn: 'Casio / Sharp', sector: 'consumer' },
  tandy: { id: 'tandy', nameRu: 'Tandy / RadioShack', nameEn: 'Tandy / RadioShack', sector: 'pc' },
  taito: { id: 'taito', nameRu: 'Taito / Namco / Midway', nameEn: 'Taito / Namco / Midway', sector: 'console' },
  bosch: { id: 'bosch', nameRu: 'Bosch', nameEn: 'Bosch', sector: 'auto' },
  sinclair: { id: 'sinclair', nameRu: 'Sinclair Research', nameEn: 'Sinclair Research', sector: 'pc' },
  dod: { id: 'dod', nameRu: 'Минобороны США (DoD)', nameEn: 'US DoD', sector: 'gov' },
  commodore: { id: 'commodore', nameRu: 'Commodore', nameEn: 'Commodore', sector: 'pc' },
  cisco: { id: 'cisco', nameRu: 'Cisco Systems', nameEn: 'Cisco Systems', sector: 'net' },
  cray: { id: 'cray', nameRu: 'Cray / DOE', nameEn: 'Cray / DOE', sector: 'hpc' },
  palm: { id: 'palm', nameRu: 'Palm Computing', nameEn: 'Palm Computing', sector: 'consumer' },
  directv: { id: 'directv', nameRu: 'DirecTV / Hughes', nameEn: 'DirecTV / Hughes', sector: 'consumer' },
  nokia: { id: 'nokia', nameRu: 'Nokia', nameEn: 'Nokia', sector: 'consumer' },
  amazon: { id: 'amazon', nameRu: 'Amazon', nameEn: 'Amazon', sector: 'consumer' },
  samsung: { id: 'samsung', nameRu: 'Samsung Electronics', nameEn: 'Samsung Electronics', sector: 'consumer' },
  rpi: { id: 'rpi', nameRu: 'Raspberry Pi Foundation', nameEn: 'Raspberry Pi Foundation', sector: 'consumer' },
};

export type { HistTenderDef };

/** All historical tenders, sorted by opening year. */
export const HIST_TENDERS: HistTenderDef[] = [...HIST_TENDERS_BASE, ...HIST_TENDERS_EXTRA].sort((a, b) => a.yearOpen - b.yearOpen);

export const CONTRACT_ARCHIVE_LIMIT = 40;
export const TENDER_MAX_OPEN = 4;

/** T-28: the generated PC-OEM tender is Compaq/Dell only from Dell's founding year; before that, terminal makers. */
export const OEM_PC_FROM = 1984;

/** Titles / descriptions of generated (non-historical) tenders by client. */
export const PROC_TITLE: Record<string, [string, string]> = {
  oem_pc: ['CPU для массовых ПК', 'Mainstream PC CPU supply'],
  oem_term: ['CPU для терминалов и настольных ЭВМ', 'Terminal and desktop-computer CPU supply'],
  industrial: ['Контроллеры промавтоматики', 'Industrial automation controllers'],
  automotors: ['Автомобильные ЭБУ', 'Automotive ECU supply'],
  aerospace: ['Бортовая авионика (рад-стойкая)', 'Rad-hard avionics'],
  cloud_dc: ['Серверные CPU для ЦОД', 'Data-center server CPUs'],
};

export const PROC_DESC: Record<string, [string, string]> = {
  oem_pc: ['Сборщик ПК ищет поставщика CPU для массовой линейки на 4 года.', 'A PC maker needs a CPU supplier for its mainstream line for 4 years.'],
  oem_term: ['Производитель терминалов и настольных ЭВМ ищет поставщика процессора на 4 года.', 'A terminal and desktop-computer maker needs a CPU supplier for 4 years.'],
  industrial: ['Производитель ПЛК и станков с ЧПУ закупает проверенный экономичный чип.', 'A PLC / CNC maker buys a proven, low-power chip.'],
  automotors: ['Автоконцерн закупает контроллеры двигателя и бортовой электроники на 5 лет: важны цена и надёжность.', 'A carmaker buys engine and body controllers for 5 years: price and reliability matter.'],
  aerospace: ['Малая серия рад-стойких бортовых процессоров, оплата «себестоимость + маржа».', 'A small batch of rad-hard flight processors, paid cost-plus.'],
  cloud_dc: ['Облачный провайдер закупает серверные процессоры для новых ЦОД.', 'A cloud provider buys server CPUs for new data centers.'],
};

