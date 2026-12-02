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

/** 0.0.3b joke-scandal shape, kept so old saves and command logs type-check. Always null after 0.0.4b. */
export interface Incident {
  id: 'fdiv' | 'leak';
  pid: number;
  name: string;
  day: number;
  until: number;
  cost: number;
}

/** Achievements and bankruptcy-recovery flag. Joke fields from 0.0.3b are dropped on load. */
export interface FunState {
  ach: Record<string, number>;
  inc: Incident | null;
  red: boolean;
}
