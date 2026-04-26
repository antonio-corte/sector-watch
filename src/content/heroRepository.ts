import { runtimeHeroes } from "../data/runtimeHeroes";

import type { RuntimeHero } from "../types/content";

export function getRuntimeHeroes(): RuntimeHero[] {
  return runtimeHeroes;
}
