export interface Logo {
  shape: string; h: number; s: number; l: number;
  mode?: 'type' | 'geometry' | 'image';
  initials?: string; word?: string; style?: number;
  primary?: string; secondary?: string;
  symbol?: number; angle?: number; outline?: boolean;
  png?: string;
}
