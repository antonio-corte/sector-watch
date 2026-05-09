import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createDefaultPlayerProfile,
  loadPlayerProfile,
  PLAYER_PROFILE_STORAGE_KEY,
  profileToRuntimeProgression,
  resetPlayerProfile,
  runtimeProgressionToProfile,
  savePlayerProfile,
  type ProfileStorage
} from "../src/systems/playerProfile.ts";
import { bondStoreToArray, createBondStore } from "../src/systems/bondStore.ts";
import type { BondState, RuntimeHero, SkillSet } from "../src/types/content.ts";

class MemoryStorage implements ProfileStorage {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const skills = (value: number): SkillSet => ({
  combat: value,
  intellect: value,
  vigor: value,
  charm: value,
  mobility: value
});

const heroes: RuntimeHero[] = [
  {
    id: "hero1",
    codename: "One",
    skills: skills(2),
    passive: {
      type: "tag_bonus",
      tags: ["fire"]
    }
  },
  {
    id: "hero2",
    codename: "Two",
    skills: skills(3),
    passive: {
      type: "tag_bonus",
      tags: ["water"]
    }
  }
];

describe("player profile", () => {
  it("creates one default profile from authored hero progression baselines", () => {
    const profile = createDefaultPlayerProfile(heroes);

    assert.deepEqual(profile.heroes.hero1, {
      heroId: "hero1",
      xp: 0,
      level: 1,
      skills: skills(2)
    });
    assert.deepEqual(profile.heroes.hero2, {
      heroId: "hero2",
      xp: 0,
      level: 1,
      skills: skills(3)
    });
    assert.deepEqual(profile.bonds, [
      {
        heroAId: "hero1",
        heroBId: "hero2",
        points: 0,
        level: 0
      }
    ]);
  });

  it("converts runtime XP, levels, skill upgrades, and bonds into a saved profile", () => {
    const heroXp = new Map([
      ["hero1", 1125],
      ["hero2", 625]
    ]);
    const heroLevels = new Map([
      ["hero1", 2],
      ["hero2", 1]
    ]);
    const heroSkillSets = new Map([
      ["hero1", { ...skills(2), combat: 3 }],
      ["hero2", skills(3)]
    ]);
    const bonds: BondState[] = [{
      heroAId: "hero1",
      heroBId: "hero2",
      points: 3,
      level: 1
    }];

    const profile = runtimeProgressionToProfile(heroes, heroXp, heroLevels, heroSkillSets, createBondStore(bonds));

    assert.equal(profile.heroes.hero1.xp, 1125);
    assert.equal(profile.heroes.hero1.level, 2);
    assert.equal(profile.heroes.hero1.skills.combat, 3);
    assert.deepEqual(profile.bonds, bonds);
  });

  it("loads saved progression back into runtime maps", () => {
    const storage = new MemoryStorage();
    const profile = runtimeProgressionToProfile(
      heroes,
      new Map([["hero1", 1125]]),
      new Map([["hero1", 2]]),
      new Map([["hero1", { ...skills(2), combat: 3 }]]),
      createBondStore([{
        heroAId: "hero1",
        heroBId: "hero2",
        points: 9,
        level: 2
      }])
    );

    savePlayerProfile(storage, profile);
    const progression = profileToRuntimeProgression(loadPlayerProfile(storage, heroes), heroes);

    assert.equal(progression.heroXp.get("hero1"), 1125);
    assert.equal(progression.heroLevels.get("hero1"), 2);
    assert.equal(progression.heroSkillSets.get("hero1")?.combat, 3);
    assert.deepEqual(bondStoreToArray(progression.bondStates), [
      {
        heroAId: "hero1",
        heroBId: "hero2",
        points: 9,
        level: 2
      }
    ]);
  });

  it("loads an already-normalized saved profile without changing its shape", () => {
    const storage = new MemoryStorage();
    const profile = runtimeProgressionToProfile(
      heroes,
      new Map([
        ["hero1", 1125],
        ["hero2", 625]
      ]),
      new Map([
        ["hero1", 2],
        ["hero2", 1]
      ]),
      new Map([
        ["hero1", { ...skills(2), combat: 3 }],
        ["hero2", skills(3)]
      ]),
      createBondStore([{
        heroAId: "hero1",
        heroBId: "hero2",
        points: 9,
        level: 2
      }])
    );

    savePlayerProfile(storage, profile);

    assert.deepEqual(loadPlayerProfile(storage, heroes), profile);
  });

  it("resets the single saved profile", () => {
    const storage = new MemoryStorage();

    savePlayerProfile(storage, createDefaultPlayerProfile(heroes));
    assert.ok(storage.getItem(PLAYER_PROFILE_STORAGE_KEY));

    resetPlayerProfile(storage);

    assert.equal(storage.getItem(PLAYER_PROFILE_STORAGE_KEY), null);
  });

  it("falls back to a default profile when saved data is missing or invalid", () => {
    const storage = new MemoryStorage();

    storage.setItem(PLAYER_PROFILE_STORAGE_KEY, "{not json");

    assert.deepEqual(loadPlayerProfile(storage, heroes), createDefaultPlayerProfile(heroes));
  });
});
