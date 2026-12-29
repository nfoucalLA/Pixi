import { describe, expect, test } from "vitest";

import { addScore } from "./scoring";

describe("addScore", () => {
	test("adds the points without changing the lives below the threshold", () => {
		expect(addScore({ score: 100, lives: 3 }, 10)).toEqual({ score: 110, lives: 3 });
	});

	test("grants a life when the score reaches 500", () => {
		expect(addScore({ score: 490, lives: 3 }, 10)).toEqual({ score: 500, lives: 4 });
	});

	test("grants a life each time a multiple of 500 is crossed", () => {
		expect(addScore({ score: 990, lives: 3 }, 10)).toEqual({ score: 1000, lives: 4 });
		expect(addScore({ score: 510, lives: 4 }, 10)).toEqual({ score: 520, lives: 4 });
	});
});
