export const VERSION = "0.1.0-pre.1";
export const VERSION_LABEL = VERSION.split(".").slice(0, 2).join(".") + " Pre-release";
export const SAVE_FORMAT = 7;
export const MIN_SAVE_FORMAT = 2;
export const START_YEAR = 1971;
export const END_YEAR = 2030;
export const SAVE_SLOTS = 5;
/** T-28: rotating autosave slots, kept apart from the manual slots 1..SAVE_SLOTS. */
export const AUTO_SLOTS = [101, 102, 103] as const;
export const LOGO_SHAPES = ["circle","square","diamond","hexagon","triangle","chip"] as const;
