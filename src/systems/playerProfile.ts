import { createInitialBondStates, deriveBondLevel } from "./bondProgression.ts";
import {
  createHeroLevelMap,
  createHeroXpMap,
  HERO_STARTING_LEVEL,
  MAX_HERO_LEVEL
} from "./xpSystem.ts";
import { SKILLS, type BondState, type PlayerProfile, type RuntimeHero, type SkillSet } from "../types/content.ts";

export const PLAYER_PROFILE_STORAGE_KEY = "dispatch-mvp.player-profile.v1";

export type ProfileStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type RuntimeProgressionState = {
  heroXp: Map<string, number>;
  heroLevels: Map<string, number>;
  heroSkillSets: Map<string, SkillSet>;
  bondStates: BondState[];
};

export function createDefaultPlayerProfile(heroes: readonly RuntimeHero[]): PlayerProfile {
  const heroIds = heroes.map((hero) => hero.id);

  return {
    heroes: Object.fromEntries(
      heroes.map((hero) => [
        hero.id,
        {
          heroId: hero.id,
          xp: 0,
          level: HERO_STARTING_LEVEL,
          skills: { ...hero.skills }
        }
      ])
    ),
    bonds: createInitialBondStates(heroIds)
  };
}

export function profileToRuntimeProgression(
  profile: PlayerProfile,
  heroes: readonly RuntimeHero[]
): RuntimeProgressionState {
  const defaultProfile = createDefaultPlayerProfile(heroes);
  const heroIds = heroes.map((hero) => hero.id);
  const heroXp = createHeroXpMap(heroIds);
  const heroLevels = createHeroLevelMap(heroIds);
  const heroSkillSets = new Map<string, SkillSet>();

  for (const hero of heroes) {
    const heroProgression = profile.heroes[hero.id] ?? defaultProfile.heroes[hero.id];

    heroXp.set(hero.id, sanitizeNumber(heroProgression.xp, 0));
    heroLevels.set(hero.id, clampInteger(heroProgression.level, HERO_STARTING_LEVEL, MAX_HERO_LEVEL));
    heroSkillSets.set(hero.id, sanitizeSkillSet(heroProgression.skills, hero.skills));
  }

  return {
    heroXp,
    heroLevels,
    heroSkillSets,
    bondStates: sanitizeBondStates(profile.bonds, defaultProfile.bonds)
  };
}

export function runtimeProgressionToProfile(
  heroes: readonly RuntimeHero[],
  heroXp: ReadonlyMap<string, number>,
  heroLevels: ReadonlyMap<string, number>,
  heroSkillSets: ReadonlyMap<string, SkillSet>,
  bondStates: readonly BondState[]
): PlayerProfile {
  return {
    heroes: Object.fromEntries(
      heroes.map((hero) => [
        hero.id,
        {
          heroId: hero.id,
          xp: sanitizeNumber(heroXp.get(hero.id), 0),
          level: clampInteger(heroLevels.get(hero.id), HERO_STARTING_LEVEL, MAX_HERO_LEVEL),
          skills: sanitizeSkillSet(heroSkillSets.get(hero.id), hero.skills)
        }
      ])
    ),
    bonds: sanitizeBondStates(bondStates, createInitialBondStates(heroes.map((hero) => hero.id)))
  };
}

export function loadPlayerProfile(storage: ProfileStorage | undefined, heroes: readonly RuntimeHero[]): PlayerProfile {
  if (!storage) {
    return createDefaultPlayerProfile(heroes);
  }

  const storedProfile = storage.getItem(PLAYER_PROFILE_STORAGE_KEY);

  if (!storedProfile) {
    return createDefaultPlayerProfile(heroes);
  }

  try {
    return normalizePlayerProfile(JSON.parse(storedProfile), heroes);
  } catch {
    return createDefaultPlayerProfile(heroes);
  }
}

export function savePlayerProfile(storage: ProfileStorage | undefined, profile: PlayerProfile): void {
  storage?.setItem(PLAYER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function resetPlayerProfile(storage: ProfileStorage | undefined): void {
  storage?.removeItem(PLAYER_PROFILE_STORAGE_KEY);
}

export function getBrowserProfileStorage(): ProfileStorage | undefined {
  if (typeof window === "undefined") {
    return undefined;
  }

  return window.localStorage;
}

function normalizePlayerProfile(value: unknown, heroes: readonly RuntimeHero[]): PlayerProfile {
  if (!isRecord(value)) {
    return createDefaultPlayerProfile(heroes);
  }

  const storedHeroes = isRecord(value.heroes) ? value.heroes : {};

  return runtimeProgressionToProfile(
    heroes,
    new Map(
      heroes.map((hero) => {
        const storedHero = getStoredHeroRecord(storedHeroes, hero.id);

        return [hero.id, storedHero ? sanitizeNumber(storedHero.xp, 0) : 0];
      })
    ),
    new Map(
      heroes.map((hero) => {
        const storedHero = getStoredHeroRecord(storedHeroes, hero.id);

        return [
          hero.id,
          storedHero ? clampInteger(storedHero.level, HERO_STARTING_LEVEL, MAX_HERO_LEVEL) : HERO_STARTING_LEVEL
        ];
      })
    ),
    new Map(
      heroes.map((hero) => {
        const storedHero = getStoredHeroRecord(storedHeroes, hero.id);

        return [hero.id, storedHero ? sanitizeSkillSet(storedHero.skills, hero.skills) : { ...hero.skills }];
      })
    ),
    Array.isArray(value.bonds) ? value.bonds.flatMap(normalizeBondState) : []
  );
}

function getStoredHeroRecord(heroes: Record<string, unknown>, heroId: string): Record<string, unknown> | undefined {
  const hero = heroes[heroId];

  return isRecord(hero) ? hero : undefined;
}

function sanitizeSkillSet(value: unknown, fallback: SkillSet): SkillSet {
  const candidate = isRecord(value) ? value : {};

  return Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      clampInteger(candidate[skill], 1, 10, fallback[skill])
    ])
  ) as SkillSet;
}

function sanitizeBondStates(value: readonly BondState[], fallback: readonly BondState[]): BondState[] {
  const bondByPair = new Map(value.map((bond) => [getBondKey(bond.heroAId, bond.heroBId), bond]));

  return fallback.map((fallbackBond) => {
    const storedBond = bondByPair.get(getBondKey(fallbackBond.heroAId, fallbackBond.heroBId));
    const points = sanitizeNumber(storedBond?.points, fallbackBond.points);

    return {
      heroAId: fallbackBond.heroAId,
      heroBId: fallbackBond.heroBId,
      points,
      level: deriveBondLevel(points)
    };
  });
}

function normalizeBondState(value: unknown): BondState[] {
  if (!isRecord(value) || typeof value.heroAId !== "string" || typeof value.heroBId !== "string") {
    return [];
  }

  const points = sanitizeNumber(value.points, 0);

  return [{
    heroAId: value.heroAId,
    heroBId: value.heroBId,
    points,
    level: deriveBondLevel(points)
  }];
}

function getBondKey(heroAId: string, heroBId: string): string {
  return [heroAId, heroBId].sort().join("::");
}

function sanitizeNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : fallback;
}

function clampInteger(value: unknown, min: number, max: number, fallback = min): number {
  const numberValue = sanitizeNumber(value, fallback);

  return Math.min(max, Math.max(min, numberValue));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
