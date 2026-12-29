/** Time given to every cave, whatever the cave time defined in the BDCFF file. */
export const DEFAULT_TIME_LIMIT_SECONDS = 120;

/** Duration of the random cell reveal played before the cave starts. */
export const INTRO_REVEAL_SECONDS = 2.5;

/** Higher values reveal more cells at the start and slow down more toward the end. */
export const INTRO_REVEAL_EASING_POWER = 0.8;

/** Duration of the quick fade-in of the cave while it is being revealed. */
export const CAVE_FADE_IN_SECONDS = 0.2;

export const BACKGROUND_COLOR = 0x101510;

/** Pause between two plays of the title theme in the menus. */
export const TITLE_THEME_REPLAY_DELAY_SECONDS = 2;

/** Duration of the multicolor background flash played when the exit opens. */
export const EXIT_FLASH_SECONDS = 0.8;

/** Time each color of the exit flash stays on screen. */
export const EXIT_FLASH_STEP_SECONDS = 0.07;

export const EXIT_FLASH_COLORS = [0xffffff, 0xff3b30, 0xffd60a, 0x34c759, 0x32d2ff, 0x5e5ce6, 0xff2d92] as const;

/** Time the player must lean against a boulder before it moves. */
export const BOULDER_PUSH_DELAY_SECONDS = 0.75;

/** Fraction of the normal player speed while pushing a boulder. */
export const BOULDER_PUSH_SPEED_MULTIPLIER = 0.7;

export const STARTING_LIVES = 3;
export const POINTS_PER_DIAMOND = 10;

/** An extra life is granted each time the score crosses a multiple of this value. */
export const POINTS_PER_EXTRA_LIFE = 500;

/** Time the death banner stays fully visible before the cave restarts. */
export const DEATH_MESSAGE_SECONDS = 2;

/** Time the death banner takes to fade out once the cave restarts. */
export const DEATH_FADE_SECONDS = 1;

/** Fog of war option: how far the player sees, and how wide the fade at the edge of that zone is, in tiles. */
export const FOG_VISION_RADIUS_TILES = 5;
export const FOG_FADE_TILES = 3.5;
