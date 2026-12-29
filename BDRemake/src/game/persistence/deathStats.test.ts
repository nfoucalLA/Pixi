import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { loadDeathStats, recordDeath } from "./deathStats";

describe("deathStats", () => {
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

	test("starts at zero", () => {
		expect(loadDeathStats()).toEqual({ boulder: 0, diamond: 0 });
	});

	test("counts deaths per cause and persists them", () => {
		recordDeath("boulder");
		recordDeath("boulder");

		expect(recordDeath("diamond")).toEqual({ boulder: 2, diamond: 1 });
		expect(loadDeathStats()).toEqual({ boulder: 2, diamond: 1 });
	});

	test("ignores corrupted storage content", () => {
		store["bdremake.deathStats"] = "not json";

		expect(loadDeathStats()).toEqual({ boulder: 0, diamond: 0 });
	});
});
