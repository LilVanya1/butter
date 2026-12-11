// T-30: regressions for the post-audit polish (B14 rival share, B15 console timelines, B6 smart draft, Hard difficulty).
import { describe, expect, it } from 'vitest';
import { HIST_TENDERS } from '../../src/data/contracts';
import { HIST_CHIPS, histChipsOf } from '../../src/data/history/chips';
import { CHIPS_GRADES } from '../../src/data/history/chips-grades';
import { X86_EVENTS } from '../../src/data/x86/events';
import { histStats } from '../../src/sim/rivals/hist-model';
import { SMART_TARGET, smartDraft } from '../../src/sim/design/smart';
import { newGame } from '../../src/sim/tick/new-game';

/** Launch dates (first market) of the consoles whose CPU is a historical tender. Sources: Sony / Nintendo / Sega / Microsoft press. */
const CONSOLE_LAUNCH: Record<string, number> = {
  atarri_1977: 1977 + 8 / 12, // Atari VCS, Sep 1977
  nintendu_1983: 1983 + 6 / 12, // Famicom, 15 Jul 1983
  gameboy_1987: 1989 + 3 / 12, // Game Boy, 21 Apr 1989
  sega_genesis_1988: 1988 + 9.9 / 12, // Mega Drive, 29 Oct 1988
  n64_1994: 1996 + 5.7 / 12, // Nintendo 64, 23 Jun 1996
  sony_ps1_1994: 1994 + 11 / 12, // PlayStation, 3 Dec 1994
  dreamcast_1997: 1998 + 10.9 / 12, // Dreamcast, 27 Nov 1998
  sany_ps2_1999: 2000 + 2.1 / 12, // PlayStation 2, 4 Mar 2000
  gamecube_1999: 2001 + 8.5 / 12, // GameCube, 14 Sep 2001
  xbox_2000: 2001 + 10.5 / 12, // Xbox, 15 Nov 2001
  ps3_cell_2001: 2006 + 10.4 / 12, // PlayStation 3, 11 Nov 2006
  ds_2004: 2004 + 10.7 / 12, // Nintendo DS, 21 Nov 2004
  xboks_2004: 2005 + 10.7 / 12, // Xbox 360, 22 Nov 2005
  wii_2004: 2006 + 10.6 / 12, // Wii, 19 Nov 2006
  ps4_2011: 2013 + 10.5 / 12, // PlayStation 4, 15 Nov 2013
  xbox_one_2012: 2013 + 10.7 / 12, // Xbox One, 22 Nov 2013
  switch_2015: 2017 + 2 / 12, // Switch, 3 Mar 2017
  sany_ps5_2019: 2020 + 10.4 / 12, // PlayStation 5, 12 Nov 2020
};

describe('T-30 B15: console CPU tenders follow the real launch calendar', () => {
  for (const [id, launch] of Object.entries(CONSOLE_LAUNCH)) {
    it(`${id}: opens before launch and a chip won on day one ships by launch`, () => {
      const t = HIST_TENDERS.find((x) => x.id === id);
      expect(t, id).toBeDefined();
      expect(t!.yearOpen).toBeLessThanOrEqual(launch - 0.15);
      expect(t!.yearOpen + t!.devDays / 365).toBeLessThanOrEqual(launch + 0.25);
    });
  }
});

describe('T-30 B14: Intol speed grades and the 1986 x86 lock-in step', () => {
  it('speed-grade chips are appended after every older chip, so saved `hist` indices do not move', () => {
    const first = HIST_CHIPS.length - CHIPS_GRADES.length;
    CHIPS_GRADES.forEach((c, i) => expect(HIST_CHIPS[first + i].name).toBe(c.name));
    expect(HIST_CHIPS[0].name).toBe('4004');
  });
  it('80286-12 and 386DX-20 are faster than the launch parts by their clock ratio and come in date order', () => {
    const intol = histChipsOf('intol');
    const by = (n: string) => intol.find((c) => c.name === n)!;
    expect(histStats(by('80286-12')).perf / histStats(by('80286')).perf).toBeCloseTo(12.5 / 6, 2);
    expect(histStats(by('386DX-20')).perf / histStats(by('386DX')).perf).toBeCloseTo(20 / 16, 2);
    const names = intol.map((c) => c.name);
    expect(names.indexOf('80286-12')).toBeGreaterThan(names.indexOf('80286'));
    expect(names.indexOf('80286-12')).toBeLessThan(names.indexOf('386DX'));
    expect(names.indexOf('386DX-20')).toBeLessThan(names.indexOf('386SX'));
  });
  it('the x86 lock-in rises in steps: IBN PC 1981, second source 1982, 386 clones Sep 1986, Windows 3.0 1990', () => {
    const lv = X86_EVENTS.map((e) => [e.id, e.lvl, e.y + (e.m - 1) / 12] as const);
    for (let i = 1; i < lv.length; i++) {
      expect(lv[i][2]).toBeGreaterThan(lv[i - 1][2]);
      expect(lv[i][1]).toBeGreaterThanOrEqual(lv[i - 1][1]);
    }
    expect(lv.find((x) => x[0] === 'clones386')![2]).toBeCloseTo(1986 + 8 / 12, 3);
  });
});

describe('T-30 B6: the smart draft prefers a chip that reaches the target on its release day', () => {
  it('in 1971 the draft is a valid, affordable chip close to the frontier on its release day', () => {
    const S = newGame({ difficulty: 'normal', seed: 3, name: 'T', founder: 'A' });
    const d = smartDraft(S);
    expect(d.eval.errors).toEqual([]);
    expect(d.rel).toBeGreaterThan(0.7);
    expect(d.rel).toBeLessThanOrEqual(SMART_TARGET + 0.5);
  });
});
