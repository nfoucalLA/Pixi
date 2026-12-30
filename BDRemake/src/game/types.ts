import type { CellType } from "./config/CellType";

export interface LevelDefinition {
	readonly id: string;
	readonly title: string;
	readonly widthInTiles: number;
	readonly heightInTiles: number;
	readonly tileSize: number;
	readonly map: CellType[][];
	readonly diamondsRequired: number;
	readonly timeLimit: number; // in seconds
	/** RGB colors of the dirt and brick walls, when the cave defines them. */
	readonly dirtColor?: number;
	readonly wallColor?: number;
	readonly playerStart: { readonly column: number; readonly row: number };
}

/** Values displayed by the HUD. */
export interface GameStats {
	readonly diamondsCollected: number;
	readonly secondsLeft: number;
}

/** What the player achieved in a completed cave. Times are in seconds since the cave started (intro and pauses excluded). */
export interface CaveResult {
	readonly diamondsCollected: number;
	/** When the exit opened. */
	readonly exitUnlockedSeconds: number;
	/** When the player entered the exit. */
	readonly completionSeconds: number;
}

export type DeathCause = "boulder" | "diamond";

/** Progress kept from one cave to the next. */
export interface PlayerProgress {
	readonly lives: number;
	readonly score: number;
}

export interface Point {
	x: number;
	y: number;
}

export interface Size {
	readonly width: number;
	readonly height: number;
}

export interface Rectangle {
	readonly x: number;
	readonly y: number;
	readonly width: number;
	readonly height: number;
}
