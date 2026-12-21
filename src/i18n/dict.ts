import { GAME_STRINGS } from './strings/game';
import { MARKET_STRINGS } from './strings/market';
import { MENU_STRINGS } from './strings/menu';
import { NEWS_STRINGS } from './strings/news';
import { V002_STRINGS } from './strings/v002';
import { V003_STRINGS } from './strings/v003';
import { V004_STRINGS } from './strings/v004';
import { V005_STRINGS } from './strings/v005';
import { LINES_STRINGS } from './strings/lines';
import { FOUNDER_STRINGS } from './strings/founders';
import { DEALS_STRINGS } from './strings/deals';
import { V006_STRINGS } from './strings/v006';

import { V007_STRINGS } from './strings/v007';
import { V008_STRINGS } from './strings/v008';
import { FLOORPLAN_STRINGS } from './strings/floorplan';
import { FACTORY_STRINGS } from './strings/factory';

export const STR = { ...FACTORY_STRINGS, ...FLOORPLAN_STRINGS, ...V008_STRINGS, ...V007_STRINGS, ...MENU_STRINGS, ...GAME_STRINGS, ...MARKET_STRINGS, ...NEWS_STRINGS, ...V002_STRINGS, ...V003_STRINGS, ...V004_STRINGS, ...V005_STRINGS, ...FOUNDER_STRINGS, ...LINES_STRINGS, ...DEALS_STRINGS, ...V006_STRINGS };

export type StrKey = keyof typeof STR;
