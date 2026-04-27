import type { PassiveDefinition } from "../types/content.ts";

export const DEFAULT_PASSIVE_TAG_BONUS = 0.05;

export type PassiveBonusInput = {
  eventTags: readonly string[];
  passiveTags: readonly string[];
  bonusAmount?: number;
};

export type PassiveBonusResult = {
  triggered: boolean;
  matchingTags: string[];
  bonus: number;
};

export function calculatePassiveBonus(input: PassiveBonusInput): PassiveBonusResult {
  const eventTagSet = new Set(input.eventTags);
  const matchingTags = input.passiveTags.filter((tag) => eventTagSet.has(tag));
  const triggered = matchingTags.length > 0;

  return {
    triggered,
    matchingTags,
    bonus: triggered ? input.bonusAmount ?? DEFAULT_PASSIVE_TAG_BONUS : 0
  };
}

export function calculateTagBonusPassive(
  passive: PassiveDefinition,
  eventTags: readonly string[],
  bonusAmount = DEFAULT_PASSIVE_TAG_BONUS
): PassiveBonusResult {
  return calculatePassiveBonus({
    eventTags,
    passiveTags: passive.tags,
    bonusAmount
  });
}
