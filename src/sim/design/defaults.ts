import { L2_MIN_NODE, L3_MIN_NODE } from '../../data/economy';
import { nodeById, transById } from '../../data/lookup';
import { NODES } from '../../data/nodes';
import { PACKAGES } from '../../data/packages';
import { TRANSISTORS } from '../../data/transistors';
import type { DesignSpec } from '../../types/design';
import type { GameState } from '../../types/state';
import { maxFreq } from './yield';
import { gameYf } from '../calendar';

export function bestTech(S: GameState) {
  let node = NODES[0];
  let trans = TRANSISTORS[0];
  let pkg = PACKAGES[0];
  NODES.forEach((n) => { if (S.researched.node[n.id]) node = n; });
  TRANSISTORS.forEach((t) => { if (S.researched.trans[t.id]) trans = t; });
  PACKAGES.forEach((p) => { if (S.researched.pkg[p.id]) pkg = p; });
  return { node, trans, pkg };
}

export function defaultSpec(S: GameState): DesignSpec {
  const b = bestTech(S);
  return {
    name: '', brand: '', node: b.node.id, trans: b.trans.id, pkg: b.pkg.id,
    freq: +(maxFreq(b.node, b.trans) * 0.9).toPrecision(3),
    area: Math.min(12, b.pkg.maxArea), cores: 1, l1: 0, l2: 0, l3: 0, smt: false,
    // Before the 486 era CPUs shipped bare (no heatsink); a boxed cooler becomes standard around 1990.
    cooling: gameYf(S) < 1990 ? 'passive' : 'box',
  };
}

export function cacheUnlocked(S: GameState) {
  const node = nodeById(bestTech(S).node.id);
  return { l2: node.idx >= L2_MIN_NODE || !!S.researched.node[NODES[L2_MIN_NODE].id], l3: !!S.researched.node[NODES[L3_MIN_NODE].id] };
}

export function nodeAllowsCache(nodeId: string) {
  const node = nodeById(nodeId);
  return { l2: node.idx >= L2_MIN_NODE, l3: node.idx >= L3_MIN_NODE };
}

export { transById };
