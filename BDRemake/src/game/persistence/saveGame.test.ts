import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { EMPTY_SAVE_GAME, loadSaveGame, persistSaveGame, recordCaveResult, withCampaign } from "./saveGame";

describe("saveGame", () => {
	let store: Record<string, string>;

	beforeEach(() => {
		store = {};
		vi.stubGlobal("localStorage", {
			getItem: (key: string) => store[key] ?? null,
			setItem: (key: string, value: string) => {
				store[key] = value;
			},
		});
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	test("starts empty with the first cave unlocked", () => {
		expect(loadSaveGame()).toEqual(EMPTY_SAVE_GAME);
	});

	test("persists and reloads the save", () => {
		const save = recordCaveResult(
			withCampaign(EMPTY_SAVE_GAME, { levelIndex: 1, lives: 2, score: 120 }),
			0,
			"level-01",
			{ diamondsCollected: 12, exitUnlockedSeconds: 30.04, completionSeconds: 45.26 },
			5,
		);

		persistSaveGame(save);

		expect(loadSaveGame()).toEqual({
			campaign: { levelIndex: 1, lives: 2, score: 120 },
			unlockedCaves: 2,
			records: { "level-01": { score: 120, diamondsCollected: 12, exitUnlockedSeconds: 30, completionSeconds: 45.3 } },
		});
	});

	test("ignores corrupted storage content", () => {
		store["bdremake.saveGame"] = "not json";

		expect(loadSaveGame()).toEqual(EMPTY_SAVE_GAME);
	});

	test("drops malformed entries", () => {
		store["bdremake.saveGame"] = JSON.stringify({
			campaign: { levelIndex: "x" },
			unlockedCaves: -3,
			records: { "level-01": { score: 10 } },
		});

		expect(loadSaveGame()).toEqual(EMPTY_SAVE_GAME);
	});

	test("keeps the best run only", () => {
		const first = recordCaveResult(
			EMPTY_SAVE_GAME,
			0,
			"level-01",
			{ diamondsCollected: 10, exitUnlockedSeconds: 20, completionSeconds: 40 },
			5,
		);
		const worse = recordCaveResult(first, 0, "level-01", { diamondsCollected: 8, exitUnlockedSeconds: 10, completionSeconds: 20 }, 5);
		const faster = recordCaveResult(first, 0, "level-01", { diamondsCollected: 10, exitUnlockedSeconds: 15, completionSeconds: 30 }, 5);
		const better = recordCaveResult(first, 0, "level-01", { diamondsCollected: 14, exitUnlockedSeconds: 50, completionSeconds: 90 }, 5);

		expect(worse.records["level-01"]).toEqual(first.records["level-01"]);
		expect(faster.records["level-01"].completionSeconds).toBe(30);
		expect(better.records["level-01"]).toMatchObject({ score: 140, diamondsCollected: 14 });
	});

	test("unlocks the next cave, up to the last one", () => {
		const result = { diamondsCollected: 0, exitUnlockedSeconds: 0, completionSeconds: 1 };
		const afterFirst = recordCaveResult(EMPTY_SAVE_GAME, 0, "level-01", result, 2);
		const afterReplay = recordCaveResult(afterFirst, 0, "level-01", result, 2);
		const afterLast = recordCaveResult(afterReplay, 1, "level-02", result, 2);

		expect(afterFirst.unlockedCaves).toBe(2);
		expect(afterReplay.unlockedCaves).toBe(2);
		expect(afterLast.unlockedCaves).toBe(2);
	});
});
