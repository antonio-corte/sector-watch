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

type HeroAssetEntry = {
  portrait: AssetPath;
  rosterIcon: AssetPath;
};

type IconAssetEntry = {
  icon: AssetPath;
};

export const AssetManifest = {
  branding: {
    logo: "/assets/placeholders/ui/placeholder-logo.svg",
    wordmark: "/assets/placeholders/ui/placeholder-wordmark.svg"
  },
  heroes: {
    daystar: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-daystar-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-daystar-roster-icon.svg"
    },
    breakline: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-breakline-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-breakline-roster-icon.svg"
    },
    slipstream: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-slipstream-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-slipstream-roster-icon.svg"
    },
    circuit: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-circuit-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-circuit-roster-icon.svg"
    },
    harbor: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-harbor-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-harbor-roster-icon.svg"
    },
    relay: {
      portrait: "/assets/placeholders/heroes/placeholder-hero-relay-portrait.svg",
      rosterIcon: "/assets/placeholders/heroes/placeholder-hero-relay-roster-icon.svg"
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
      s: "/assets/placeholders/ui/placeholder-grade-s-badge.svg",
      a: "/assets/placeholders/ui/placeholder-grade-a-badge.svg",
      b: "/assets/placeholders/ui/placeholder-grade-b-badge.svg",
      c: "/assets/placeholders/ui/placeholder-grade-c-badge.svg",
      d: "/assets/placeholders/ui/placeholder-grade-d-badge.svg"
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
    cityBoard: "/assets/placeholders/ui/placeholder-map-city-board.svg",
    overlay: "/assets/placeholders/ui/placeholder-map-overlay.svg"
  }
} as const;
