export interface X86Suit {
  start: number;
  verdict: number;
  next: number;
  n?: number;
  done?: boolean;
}

export interface X86State {
  fired: string[];
  licensed: boolean;
  failed: string[];
  told: string[];
  route?: string | null;
  since?: number;
  share?: number;
  royalty?: number;
  suit?: X86Suit;
}

/** 0.0.3b: a pending «funny» incident waiting for the player's choice */
export interface Incident {
  id: 'fdiv' | 'leak';
  pid: number;
  name: string;
  day: number;
  until: number;
  cost: number;
}

/** 0.0.3b: gags, quirks, incidents and achievements (see sim/fun). */
export interface FunState {
  seed: number;
  ach: Record<string, number>;
  gags: number[];
  quirks: number[];
  quirkAt: number;
  ocAt: number;
  inc: Incident | null;
  incDone: string[];
  red: boolean;
}
