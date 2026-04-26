import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import type { DifficultyTier, RuntimeHero, RuntimeScenario, ShiftPhase, SkillSet } from "../src/types/content";

type JsonObject = Record<string, unknown>;

type ParsedLine = {
  indent: number;
  text: string;
};

type SourceHero = {
  id: string;
  codename: string;
  skills: SkillSet;
  passive: {
    type: "tag_bonus";
    tags: string[];
  };
};

type SourceScenario = {
  scenario_id: string;
  clue_text: string;
  slot_count: 1 | 2 | 3;
  tags: string[];
  distance_band: "near" | "mid" | "far";
  duration_band: "fast" | "standard" | "heavy";
  preferred_shift_phase?: ShiftPhase;
  difficulty_tier?: DifficultyTier;
  hidden_requirements: SkillSet;
};

const root = process.cwd();
const paths = {
  heroes: join(root, "data/source/hero"),
  scenarios: join(root, "data/source/scenario"),
  runtime: join(root, "data/runtime")
};

function parseScalar(value: string): unknown {
  const trimmed = value.trim();

  if (trimmed === "") {
    return "";
  }

  if (
    (trimmed.startsWith("\"") && trimmed.endsWith("\"")) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }

  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }

  if (trimmed === "true") {
    return true;
  }

  if (trimmed === "false") {
    return false;
  }

  if (trimmed === "null") {
    return null;
  }

  return trimmed;
}

function parseKeyValue(text: string): { key: string; value: string } {
  const separator = text.indexOf(":");

  if (separator === -1) {
    return { key: text.trim(), value: "" };
  }

  return {
    key: text.slice(0, separator).trim(),
    value: text.slice(separator + 1).trim()
  };
}

function parseYamlBlock(lines: ParsedLine[], start: number, indent: number): [unknown, number] {
  const first = lines[start];

  if (!first || first.indent < indent) {
    return [{}, start];
  }

  if (first.text.startsWith("- ")) {
    const array: unknown[] = [];
    let index = start;

    while (index < lines.length && lines[index].indent === indent && lines[index].text.startsWith("- ")) {
      array.push(parseScalar(lines[index].text.slice(2)));
      index += 1;
    }

    return [array, index];
  }

  const object: JsonObject = {};
  let index = start;

  while (index < lines.length && lines[index].indent === indent && !lines[index].text.startsWith("- ")) {
    const { key, value } = parseKeyValue(lines[index].text);

    if (!key) {
      index += 1;
      continue;
    }

    if (value !== "") {
      object[key] = parseScalar(value);
      index += 1;
      continue;
    }

    const next = lines[index + 1];

    if (!next || (next.indent <= indent && !next.text.startsWith("- "))) {
      object[key] = null;
      index += 1;
      continue;
    }

    const [child, nextIndex] = parseYamlBlock(lines, index + 1, next.indent);
    object[key] = child;
    index = nextIndex;
  }

  return [object, index];
}

function parseYamlDocument(source: string): unknown {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, "  "))
    .filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"))
    .map((line): ParsedLine => ({
      indent: line.match(/^ */)?.[0].length ?? 0,
      text: line.trim()
    }));

  const [document] = parseYamlBlock(lines, 0, lines[0]?.indent ?? 0);
  return document;
}

function readYamlDocuments(file: string): unknown[] {
  const source = readFileSync(file, "utf8");

  return source
    .split(/^---\s*$/m)
    .map((document) => document.trim())
    .filter(Boolean)
    .map((document) => parseYamlDocument(document));
}

function yamlFiles(directory: string): string[] {
  return readdirSync(directory)
    .filter((file) => file.endsWith(".yaml") || file.endsWith(".yml"))
    .sort()
    .map((file) => join(directory, file));
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asString(value: unknown, field: string): string {
  if (typeof value !== "string") {
    throw new Error(`Expected string field '${field}'`);
  }

  return value;
}

function asOptionalString(value: unknown, field: string): string | undefined {
  if (value === undefined) {
    return undefined;
  }

  return asString(value, field);
}

function asNumber(value: unknown, field: string): number {
  if (typeof value !== "number") {
    throw new Error(`Expected number field '${field}'`);
  }

  return value;
}

function asStringArray(value: unknown, field: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`Expected string array field '${field}'`);
  }

  return [...value].sort();
}

function readSkillSet(value: unknown, field: string): SkillSet {
  if (!isObject(value)) {
    throw new Error(`Expected skill object field '${field}'`);
  }

  return {
    combat: asNumber(value.combat, `${field}.combat`),
    intellect: asNumber(value.intellect, `${field}.intellect`),
    vigor: asNumber(value.vigor, `${field}.vigor`),
    charm: asNumber(value.charm, `${field}.charm`),
    mobility: asNumber(value.mobility, `${field}.mobility`)
  };
}

function readSourceHero(value: unknown): SourceHero {
  if (!isObject(value) || !isObject(value.passive)) {
    throw new Error("Expected hero source object");
  }

  return {
    id: asString(value.id, "id"),
    codename: asString(value.codename, "codename"),
    skills: readSkillSet(value.skills, "skills"),
    passive: {
      type: "tag_bonus",
      tags: asStringArray(value.passive.tags, "passive.tags")
    }
  };
}

function readSourceScenario(value: unknown): SourceScenario {
  if (!isObject(value)) {
    throw new Error("Expected scenario source object");
  }

  return {
    scenario_id: asString(value.scenario_id, "scenario_id"),
    clue_text: asString(value.clue_text, "clue_text"),
    slot_count: asNumber(value.slot_count, "slot_count") as 1 | 2 | 3,
    tags: asStringArray(value.tags, "tags"),
    distance_band: asString(value.distance_band, "distance_band") as "near" | "mid" | "far",
    duration_band: asString(value.duration_band, "duration_band") as "fast" | "standard" | "heavy",
    preferred_shift_phase: asOptionalString(value.preferred_shift_phase, "preferred_shift_phase") as
      | ShiftPhase
      | undefined,
    difficulty_tier: asOptionalString(value.difficulty_tier, "difficulty_tier") as DifficultyTier | undefined,
    hidden_requirements: readSkillSet(value.hidden_requirements, "hidden_requirements")
  };
}

function transformHero(source: SourceHero): RuntimeHero {
  return {
    id: source.id,
    codename: source.codename,
    skills: source.skills,
    passive: source.passive
  };
}

function transformScenario(source: SourceScenario): RuntimeScenario {
  return {
    id: source.scenario_id,
    clueText: source.clue_text,
    slotCount: source.slot_count,
    tags: source.tags,
    distanceBand: source.distance_band,
    durationBand: source.duration_band,
    preferredShiftPhase: source.preferred_shift_phase,
    difficultyTier: source.difficulty_tier,
    requirements: source.hidden_requirements
  };
}

function writeJson(file: string, value: unknown): void {
  writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
}

execFileSync(process.execPath, ["scripts/validate-content.ts"], { stdio: "inherit" });

mkdirSync(paths.runtime, { recursive: true });

const heroes = yamlFiles(paths.heroes)
  .flatMap((file) => readYamlDocuments(file))
  .map((document) => transformHero(readSourceHero(document)))
  .sort((a, b) => a.id.localeCompare(b.id));

const scenarios = yamlFiles(paths.scenarios)
  .flatMap((file) => readYamlDocuments(file))
  .map((document) => transformScenario(readSourceScenario(document)))
  .sort((a, b) => a.id.localeCompare(b.id));

for (const hero of heroes) {
  hero.passive.tags = [...hero.passive.tags].sort();
}

for (const scenario of scenarios) {
  scenario.tags = [...scenario.tags].sort();
}

writeJson(join(paths.runtime, "heroes.json"), heroes);
writeJson(join(paths.runtime, "scenarios.json"), scenarios);

console.log("Content transform complete.");
console.log(`Runtime heroes: ${heroes.length}`);
console.log(`Runtime scenarios: ${scenarios.length}`);
