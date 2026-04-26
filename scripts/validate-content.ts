import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

type JsonObject = Record<string, unknown>;

type ValidationIssue = {
  file: string;
  message: string;
};

type ParsedLine = {
  indent: number;
  text: string;
};

const root = process.cwd();
const skills = ["combat", "intellect", "vigor", "charm", "mobility"] as const;
const issues: ValidationIssue[] = [];

const paths = {
  tagRegistry: join(root, "data/source/content-tags.yaml"),
  heroes: join(root, "data/source/hero"),
  scenarios: join(root, "data/source/scenario"),
  heroSchema: join(root, "docs/spec/hero-source.schema.json"),
  scenarioSchema: join(root, "docs/spec/scenario-source.schema.json"),
  tagSchema: join(root, "docs/spec/content-tags-schema.json")
};

function readJson(file: string): JsonObject {
  return JSON.parse(readFileSync(file, "utf8")) as JsonObject;
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string")
    ? value
    : [];
}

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

  if (!first) {
    return [{}, start];
  }

  if (first.indent < indent) {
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

    if (!next) {
      object[key] = null;
      index += 1;
      continue;
    }

    if (next.indent <= indent && !next.text.startsWith("- ")) {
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

function parseYamlDocument(source: string, file: string): unknown {
  const lines = source
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, "  "))
    .filter((line) => line.trim() !== "" && !line.trimStart().startsWith("#"))
    .map((line): ParsedLine => ({
      indent: line.match(/^ */)?.[0].length ?? 0,
      text: line.trim()
    }));

  if (lines.length === 0) {
    issues.push({ file, message: "YAML document is empty" });
    return {};
  }

  const [document] = parseYamlBlock(lines, 0, lines[0].indent);
  return document;
}

function readYamlDocuments(file: string): unknown[] {
  const source = readFileSync(file, "utf8");

  return source
    .split(/^---\s*$/m)
    .map((document) => document.trim())
    .filter(Boolean)
    .map((document) => parseYamlDocument(document, file));
}

function yamlFiles(directory: string): string[] {
  if (!existsSync(directory)) {
    issues.push({ file: directory, message: "Directory does not exist" });
    return [];
  }

  return readdirSync(directory)
    .filter((file) => file.endsWith(".yaml") || file.endsWith(".yml"))
    .sort()
    .map((file) => join(directory, file));
}

function requireFields(file: string, value: unknown, fields: string[]): void {
  if (!isObject(value)) {
    issues.push({ file, message: "Document must be an object" });
    return;
  }

  for (const field of fields) {
    if (!(field in value)) {
      issues.push({ file, message: `Missing required field '${field}'` });
    }
  }
}

function validateSchemasExist(): void {
  for (const schema of [paths.heroSchema, paths.scenarioSchema, paths.tagSchema]) {
    if (!existsSync(schema)) {
      issues.push({ file: schema, message: "Schema file does not exist" });
      continue;
    }

    try {
      readJson(schema);
    } catch (error) {
      issues.push({
        file: schema,
        message: `Schema JSON parse failed: ${error instanceof Error ? error.message : String(error)}`
      });
    }
  }
}

function validateNumberRange(file: string, label: string, value: unknown, min: number, max: number): void {
  if (typeof value !== "number" || value < min || value > max) {
    issues.push({ file, message: `${label} must be a number from ${min} to ${max}` });
  }
}

validateSchemasExist();

const tagRegistryDocuments = readYamlDocuments(paths.tagRegistry);
const tagRegistry = tagRegistryDocuments[0];

requireFields(paths.tagRegistry, tagRegistry, ["tags"]);

const validTags = new Set(isObject(tagRegistry) ? asStringArray(tagRegistry.tags) : []);

if (validTags.size === 0) {
  issues.push({ file: paths.tagRegistry, message: "Tag registry must define at least one tag" });
}

const heroFiles = yamlFiles(paths.heroes);
const scenarioFiles = yamlFiles(paths.scenarios);
const heroIds = new Set<string>();
const scenarioIds = new Set<string>();

for (const file of heroFiles) {
  const documents = readYamlDocuments(file);

  if (documents.length !== 1) {
    issues.push({ file, message: "Hero files must contain exactly one YAML document" });
  }

  const hero = documents[0];
  requireFields(file, hero, ["id", "codename", "skills", "passive"]);

  if (!isObject(hero)) {
    continue;
  }

  if (typeof hero.id === "string") {
    if (heroIds.has(hero.id)) {
      issues.push({ file, message: `Duplicate hero id '${hero.id}'` });
    }
    heroIds.add(hero.id);
  }

  const heroSkills = isObject(hero.skills) ? hero.skills : {};

  for (const skill of skills) {
    validateNumberRange(file, `Skill '${skill}'`, heroSkills[skill], 1, 10);
  }

  if (!isObject(hero.passive)) {
    issues.push({ file, message: "Passive must be an object" });
    continue;
  }

  if (hero.passive.type !== "tag_bonus") {
    issues.push({ file, message: "Passive type must be 'tag_bonus'" });
  }

  const passiveTags = asStringArray(hero.passive.tags);

  if (passiveTags.length === 0) {
    issues.push({ file, message: "Passive tags must be a non-empty string array" });
  }

  for (const tag of passiveTags) {
    if (!validTags.has(tag)) {
      issues.push({ file, message: `Passive tag '${tag}' is not in content tag registry` });
    }
  }
}

for (const file of scenarioFiles) {
  const documents = readYamlDocuments(file);

  for (const scenario of documents) {
    requireFields(file, scenario, ["scenario_id", "clue_text", "slot_count", "tags", "hidden_requirements"]);

    if (!isObject(scenario)) {
      continue;
    }

    const scenarioId = typeof scenario.scenario_id === "string" ? scenario.scenario_id : "<missing>";

    if (scenarioIds.has(scenarioId)) {
      issues.push({ file, message: `Duplicate scenario id '${scenarioId}'` });
    }
    scenarioIds.add(scenarioId);

    validateNumberRange(file, `${scenarioId}: slot_count`, scenario.slot_count, 1, 3);

    const scenarioTags = asStringArray(scenario.tags);

    if (scenarioTags.length === 0) {
      issues.push({ file, message: `${scenarioId}: tags must be a non-empty string array` });
    }

    for (const tag of scenarioTags) {
      if (!validTags.has(tag)) {
        issues.push({ file, message: `${scenarioId}: tag '${tag}' is not in content tag registry` });
      }
    }

    const requirements = isObject(scenario.hidden_requirements) ? scenario.hidden_requirements : {};

    for (const skill of skills) {
      validateNumberRange(file, `${scenarioId}: hidden requirement '${skill}'`, requirements[skill], 1, 10);
    }
  }
}

if (heroFiles.length !== 6) {
  issues.push({ file: paths.heroes, message: `Expected 6 hero YAML files, found ${heroFiles.length}` });
}

if (scenarioIds.size !== 48) {
  issues.push({
    file: paths.scenarios,
    message: `Expected 48 scenario documents, found ${scenarioIds.size}`
  });
}

if (issues.length > 0) {
  console.error(`Content validation failed with ${issues.length} issue(s):`);
  for (const issue of issues) {
    console.error(`- ${issue.file}: ${issue.message}`);
  }
  process.exit(1);
}

console.log("Content validation passed.");
console.log(`Heroes: ${heroFiles.length}`);
console.log(`Scenarios: ${scenarioIds.size}`);
console.log(`Tags: ${validTags.size}`);
