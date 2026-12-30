import { caveScore } from "@/game/simulation/scoring";
import type { CaveResult } from "@/game/types";

const STORAGE_KEY = "bdremake.saveGame";

/** Best run of a cave: its score, the diamonds collected and the times (in seconds since the cave started). */
export interface CaveRecord extends CaveResult {
	readonly score: number;
}

/** Checkpoint of the campaign: the cave to start and the progress carried into it. */
export interface CampaignSave {
	readonly levelIndex: number;
	readonly lives: number;
	readonly score: number;
}

export interface SaveGame {
	readonly campaign: CampaignSave | null;
	/** Number of caves available for replay, counted from the first one. */
	readonly unlockedCaves: number;
	/** Best run per cave, indexed by level id. */
	readonly records: Readonly<Record<string, CaveRecord>>;
}

export const EMPTY_SAVE_GAME: SaveGame = { campaign: null, unlockedCaves: 1, records: {} };

function isObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function toNonNegative(value: unknown): number | undefined {
	return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function parseCampaign(value: unknown): CampaignSave | null {
	if (!isObject(value)) {
		return null;
	}

	const levelIndex = toNonNegative(value.levelIndex);
	const lives = toNonNegative(value.lives);
	const score = toNonNegative(value.score);

	if (levelIndex === undefined || lives === undefined || score === undefined) {
		return null;
	}

	return { levelIndex: Math.floor(levelIndex), lives: Math.floor(lives), score: Math.floor(score) };
}

function parseCaveRecord(value: unknown): CaveRecord | null {
	if (!isObject(value)) {
		return null;
	}

	const score = toNonNegative(value.score);
	const diamondsCollected = toNonNegative(value.diamondsCollected);
	const exitUnlockedSeconds = toNonNegative(value.exitUnlockedSeconds);
	const completionSeconds = toNonNegative(value.completionSeconds);

	if (score === undefined || diamondsCollected === undefined || exitUnlockedSeconds === undefined || completionSeconds === undefined) {
		return null;
	}

	return { score, diamondsCollected: Math.floor(diamondsCollected), exitUnlockedSeconds, completionSeconds };
}

export function loadSaveGame(): SaveGame {
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");

		if (!isObject(parsed)) {
			return EMPTY_SAVE_GAME;
		}

		const records: Record<string, CaveRecord> = {};

		if (isObject(parsed.records)) {
			for (const [levelId, value] of Object.entries(parsed.records)) {
				const record = parseCaveRecord(value);

				if (record) {
					records[levelId] = record;
				}
			}
		}

		return {
			campaign: parseCampaign(parsed.campaign),
			unlockedCaves: Math.max(1, Math.floor(toNonNegative(parsed.unlockedCaves) ?? 1)),
			records,
		};
	} catch {
		return EMPTY_SAVE_GAME;
	}
}

export function persistSaveGame(save: SaveGame): void {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
	} catch {
		// Storage can be unavailable or full: the progress is then only kept for this session.
	}
}

export function withCampaign(save: SaveGame, campaign: CampaignSave): SaveGame {
	return { ...save, campaign };
}

/** A higher score wins; with an equal score, the faster run wins. */
export function isBetterRecord(candidate: CaveRecord, best: CaveRecord | undefined): boolean {
	return !best || candidate.score > best.score || (candidate.score === best.score && candidate.completionSeconds < best.completionSeconds);
}

function roundSeconds(seconds: number): number {
	return Math.round(seconds * 10) / 10;
}

/** Unlocks the cave following the completed one, and keeps the run if it beats the cave's record. */
export function recordCaveResult(save: SaveGame, levelIndex: number, levelId: string, result: CaveResult, caveCount: number): SaveGame {
	const candidate: CaveRecord = {
		score: caveScore(result.diamondsCollected),
		diamondsCollected: result.diamondsCollected,
		exitUnlockedSeconds: roundSeconds(result.exitUnlockedSeconds),
		completionSeconds: roundSeconds(result.completionSeconds),
	};

	return {
		...save,
		unlockedCaves: Math.min(caveCount, Math.max(save.unlockedCaves, levelIndex + 2)),
		records: isBetterRecord(candidate, save.records[levelId]) ? { ...save.records, [levelId]: candidate } : save.records,
	};
}
