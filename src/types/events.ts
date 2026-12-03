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
  | { type: 'incident'; id: string }
  | { type: 'regulator'; id: string };
