import heroes from "../../data/runtime/heroes.json";

import type { RuntimeHero } from "../types/content";

export const runtimeHeroes = heroes as RuntimeHero[];
