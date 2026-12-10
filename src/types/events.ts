export interface NewsItem {
  day: number;
  k: string;
  p: Record<string, string | number>;
  t: string;
}

export type SimEvent =
  | { type: 'news'; k: string; p: Record<string, string | number>; t: string; day?: number }
  | { type: 'toast'; k: string; p?: Record<string, string | number>; t?: string }
  | { type: 'newYear'; y: number }
  | { type: 'gameOver' }
  /** T-28 (audit 058 #4): the UI pauses on these: runway under a month, cash below zero, 30 days to bankruptcy. */
  | { type: 'cashAlert'; level: 'low' | 'negative' | 'final'; days: number }
  | { type: 'incident'; id: string }
  | { type: 'regulator'; id: string };
