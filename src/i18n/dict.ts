import { GAME_STRINGS } from './strings/game';
import { MARKET_STRINGS } from './strings/market';
import { MENU_STRINGS } from './strings/menu';
import { NEWS_STRINGS } from './strings/news';
import { V002_STRINGS } from './strings/v002';

export const STR = { ...MENU_STRINGS, ...GAME_STRINGS, ...MARKET_STRINGS, ...NEWS_STRINGS, ...V002_STRINGS };

export type StrKey = keyof typeof STR;
