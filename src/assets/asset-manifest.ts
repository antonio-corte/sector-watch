export type AssetPath = `/assets/${string}`;

export type HeroAssetKey =
  | "daystar"
  | "breakline"
  | "slipstream"
  | "circuit"
  | "harbor"
  | "relay";

export type EventArchetypeKey =
  | "combat"
  | "rescue"
  | "pursuit"
  | "disaster"
  | "socialNegotiation"
  | "technicalAnomaly";

export type HeroStateKey =
  | "ready"
  | "traveling"
  | "resolving"
  | "returning"
  | "resting"
  | "injured"
  | "down";

export type GradeKey = "s" | "a" | "b" | "c" | "d";

export type SkillKey = "combat" | "intellect" | "vigor" | "charm" | "mobility";

export const GRADE_KEYS = ["s", "a", "b", "c", "d"] as const satisfies readonly GradeKey[];

type HeroAssetEntry = {
  bio: AssetPath;
  levelUp: AssetPath;
  portrait: AssetPath;
  rosterIcon: AssetPath;
  portraits: Record<HeroPortraitVariant, AssetPath>;
};

type IconAssetEntry = {
  icon: AssetPath;
};

export const HERO_PORTRAIT_VARIANTS = ["ready", "injured", "down"] as const;

export type HeroPortraitVariant = (typeof HERO_PORTRAIT_VARIANTS)[number];

export const RuntimeHeroAssetKeys = {
  "HERO-001": "daystar",
  "HERO-002": "breakline",
  "HERO-003": "slipstream",
  "HERO-004": "circuit",
  "HERO-005": "harbor",
  "HERO-006": "relay"
} as const satisfies Record<string, HeroAssetKey>;

export const AssetManifest = {
  branding: {
    logo: "/assets/branding/logo/sector-watch-logo-black.png",
    mainMenuBackground: "/assets/branding/dispatch-main-background.png",
    wordmark: "/assets/placeholders/ui/placeholder-wordmark.svg"
  },
  heroes: {
    daystar: {
      bio: "/assets/heroes/bios/hero-daystar-bio.png",
      levelUp: "/assets/heroes/level-up/hero-daystar-level-up.png",
      portrait: "/assets/heroes/portraits/hero-daystar-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-daystar-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-daystar-portrait.png",
        injured: "/assets/heroes/portraits/hero-daystar-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-daystar-portrait-down.png"
      }
    },
    breakline: {
      bio: "/assets/heroes/bios/hero-breakline-bio.png",
      levelUp: "/assets/heroes/level-up/hero-breakline-level-up.png",
      portrait: "/assets/heroes/portraits/hero-breakline-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-breakline-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-breakline-portrait.png",
        injured: "/assets/heroes/portraits/hero-breakline-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-breakline-portrait-down.png"
      }
    },
    slipstream: {
      bio: "/assets/heroes/bios/hero-slipstream-bio.png",
      levelUp: "/assets/heroes/level-up/hero-slipstream-level-up.png",
      portrait: "/assets/heroes/portraits/hero-slipstream-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-slipstream-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-slipstream-portrait.png",
        injured: "/assets/heroes/portraits/hero-slipstream-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-slipstream-portrait-down.png"
      }
    },
    circuit: {
      bio: "/assets/heroes/bios/hero-circuit-bio.png",
      levelUp: "/assets/heroes/level-up/hero-circuit-level-up.png",
      portrait: "/assets/heroes/portraits/hero-circuit-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-circuit-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-circuit-portrait.png",
        injured: "/assets/heroes/portraits/hero-circuit-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-circuit-portrait-down.png"
      }
    },
    harbor: {
      bio: "/assets/heroes/bios/hero-harbor-bio.png",
      levelUp: "/assets/heroes/level-up/hero-harbor-level-up.png",
      portrait: "/assets/heroes/portraits/hero-harbor-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-harbor-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-harbor-portrait.png",
        injured: "/assets/heroes/portraits/hero-harbor-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-harbor-portrait-down.png"
      }
    },
    relay: {
      bio: "/assets/heroes/bios/hero-relay-bio.png",
      levelUp: "/assets/heroes/level-up/hero-relay-level-up.png",
      portrait: "/assets/heroes/portraits/hero-relay-portrait.png",
      rosterIcon: "/assets/heroes/portraits/hero-relay-portrait.png",
      portraits: {
        ready: "/assets/heroes/portraits/hero-relay-portrait.png",
        injured: "/assets/heroes/portraits/hero-relay-portrait-injured.png",
        down: "/assets/heroes/portraits/hero-relay-portrait-down.png"
      }
    }
  } satisfies Record<HeroAssetKey, HeroAssetEntry>,
  events: {
    genericMarker: "/assets/placeholders/events/placeholder-event-marker.svg",
    archetypes: {
      combat: {
        icon: "/assets/placeholders/events/placeholder-event-combat-icon.svg"
      },
      rescue: {
        icon: "/assets/placeholders/events/placeholder-event-rescue-icon.svg"
      },
      pursuit: {
        icon: "/assets/placeholders/events/placeholder-event-pursuit-icon.svg"
      },
      disaster: {
        icon: "/assets/placeholders/events/placeholder-event-disaster-icon.svg"
      },
      socialNegotiation: {
        icon: "/assets/placeholders/events/placeholder-event-social-negotiation-icon.svg"
      },
      technicalAnomaly: {
        icon: "/assets/placeholders/events/placeholder-event-technical-anomaly-icon.svg"
      }
    } satisfies Record<EventArchetypeKey, IconAssetEntry>
  },
  ui: {
    assignmentSlot: "/assets/placeholders/ui/placeholder-assignment-slot.svg",
    dispatchButton: "/assets/placeholders/ui/placeholder-dispatch-button.svg",
    panel: "/assets/placeholders/ui/placeholder-panel.svg",
    grades: {
      s: "/assets/ui/badges/ui-grade-s-badge.svg",
      a: "/assets/ui/badges/ui-grade-a-badge.svg",
      b: "/assets/ui/badges/ui-grade-b-badge.svg",
      c: "/assets/ui/badges/ui-grade-c-badge.svg",
      d: "/assets/ui/badges/ui-grade-d-badge.svg"
    } satisfies Record<GradeKey, AssetPath>,
    skills: {
      combat: "/assets/placeholders/ui/placeholder-skill-combat-icon.svg",
      intellect: "/assets/placeholders/ui/placeholder-skill-intellect-icon.svg",
      vigor: "/assets/placeholders/ui/placeholder-skill-vigor-icon.svg",
      charm: "/assets/placeholders/ui/placeholder-skill-charm-icon.svg",
      mobility: "/assets/placeholders/ui/placeholder-skill-mobility-icon.svg"
    } satisfies Record<SkillKey, AssetPath>,
    states: {
      ready: "/assets/placeholders/ui/placeholder-state-ready-icon.svg",
      traveling: "/assets/placeholders/ui/placeholder-state-traveling-icon.svg",
      resolving: "/assets/placeholders/ui/placeholder-state-resolving-icon.svg",
      returning: "/assets/placeholders/ui/placeholder-state-returning-icon.svg",
      resting: "/assets/placeholders/ui/placeholder-state-resting-icon.svg",
      injured: "/assets/placeholders/ui/placeholder-state-injured-icon.svg",
      down: "/assets/placeholders/ui/placeholder-state-down-icon.svg"
    } satisfies Record<HeroStateKey, AssetPath>
  },
  map: {
    cityBoard: "/assets/map/backgrounds/map-downtown.png",
    overlay: "/assets/placeholders/ui/placeholder-map-overlay.svg"
  }
} as const;

export function getHeroAssetKey(heroId: string): HeroAssetKey {
  return RuntimeHeroAssetKeys[heroId as keyof typeof RuntimeHeroAssetKeys] ?? "daystar";
}

export function getHeroBioAsset(heroId: string): AssetPath {
  return AssetManifest.heroes[getHeroAssetKey(heroId)].bio;
}

export function getHeroBioTextureKey(heroId: string): string {
  return `hero-${getHeroAssetKey(heroId)}-bio`;
}

export function getHeroLevelUpAsset(heroId: string): AssetPath {
  return AssetManifest.heroes[getHeroAssetKey(heroId)].levelUp;
}

export function getHeroLevelUpTextureKey(heroId: string): string {
  return `hero-${getHeroAssetKey(heroId)}-level-up`;
}

export function getHeroPortraitAsset(heroId: string, variant: HeroPortraitVariant): AssetPath {
  return AssetManifest.heroes[getHeroAssetKey(heroId)].portraits[variant];
}

export function getHeroPortraitTextureKey(heroId: string, variant: HeroPortraitVariant): string {
  return `hero-${getHeroAssetKey(heroId)}-portrait-${variant}`;
}

export function getGradeBadgeAsset(grade: GradeKey): AssetPath {
  return AssetManifest.ui.grades[grade];
}

export function getGradeBadgeTextureKey(grade: GradeKey): string {
  return `ui-grade-${grade}-badge`;
}
