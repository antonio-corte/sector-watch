import type { BondState } from "../types/content.ts";

export type BondStore = ReadonlyMap<string, BondState>;

export function getBondKey(heroAId: string, heroBId: string): string {
  return [heroAId, heroBId].sort().join("::");
}

export function createBondStore(bonds: Iterable<BondState>): Map<string, BondState> {
  const bondStore = new Map<string, BondState>();

  for (const bond of bonds) {
    bondStore.set(getBondKey(bond.heroAId, bond.heroBId), { ...bond });
  }

  return bondStore;
}

export function getBondFromStore(bonds: BondStore, heroAId: string, heroBId: string): BondState | undefined {
  return bonds.get(getBondKey(heroAId, heroBId));
}

export function bondStoreToArray(bonds: BondStore): BondState[] {
  return [...bonds.values()].map((bond) => ({ ...bond }));
}
