import { ARCH } from './arch';
import type { ArchTech, PackageTech, ProcessNode, SegmentDef, TransistorTech } from './types';
import { NODES } from './nodes';
import { PACKAGES } from './packages';
import { SEGMENTS } from './segments';
import { TRANSISTORS } from './transistors';

export function nodeById(id: string): ProcessNode {
  return NODES.find((n) => n.id === id) ?? NODES[0];
}
export function transById(id: string): TransistorTech {
  return TRANSISTORS.find((t) => t.id === id) ?? TRANSISTORS[0];
}
export function pkgById(id: string): PackageTech {
  return PACKAGES.find((p) => p.id === id) ?? PACKAGES[0];
}
export function archById(id: string): ArchTech | undefined {
  return ARCH.find((a) => a.id === id);
}
export function segById(id: string): SegmentDef {
  return SEGMENTS.find((s) => s.id === id) ?? SEGMENTS[0];
}
