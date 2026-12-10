// T-28 (audit 058 #10): early-era goals, 1971–1975. Deadlines follow the real calendar of the period:
// the first microprocessors shipped in 1971–72 (4004, 8008), ion implantation (Mostek, 1970) and the projection
// aligner (Perkin-Elmer Micralign, 1973) were the cheap process wins, NMOS arrived with the 8080 (1974), and
// milestone-based venture rounds were how young chip firms were funded (Intel's first round, 1968; IPO, 1971).
// Text lives in i18n (goal_<id>); rewards are paid by sim/goals.ts.

export interface EraGoal {
  id: 'chip' | 'proc' | 'tender' | 'nmos' | 'profit';
  /** deadline: fractional game year (the goal counts if met before it) */
  by: number;
  reward: { brand?: number; cash?: number };
}

export const ERA_GOALS: EraGoal[] = [
  { id: 'chip', by: 1973, reward: { brand: 3 } },
  { id: 'proc', by: 1974, reward: { brand: 2 } },
  { id: 'tender', by: 1974, reward: { cash: 3e6 } },
  { id: 'nmos', by: 1976, reward: { cash: 5e6 } },
  { id: 'profit', by: 1976, reward: { brand: 4 } },
];
