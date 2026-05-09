import { runtimeHeroes } from "../data/runtimeHeroes";

import type { RuntimeHero } from "../types/content";

const runtimeHeroById = new Map(runtimeHeroes.map((hero) => [hero.id, hero]));

export function getRuntimeHeroes(): RuntimeHero[] {
  return runtimeHeroes;
}

export function getHeroById(id: string): RuntimeHero | undefined {
  return runtimeHeroById.get(id);
}
