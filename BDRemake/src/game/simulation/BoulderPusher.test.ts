import { describe, expect, test } from "vitest";

import { BOULDER_PUSH_DELAY_SECONDS } from "@/game/config/gameRules";
import { BoulderPusher } from "./BoulderPusher";

function attemptFor(pusher: BoulderPusher, direction: number, seconds: number, step = 0.05): boolean {
	let pushed = false;

	for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += step) {
		pusher.beginFrame(step);
		pushed = pusher.attempt(direction);
		pusher.endFrame(direction, false);
	}

	return pushed;
}

describe("BoulderPusher", () => {
	test("the boulder does not move before the delay has elapsed", () => {
		const pusher = new BoulderPusher();

		expect(attemptFor(pusher, 1, BOULDER_PUSH_DELAY_SECONDS - 0.1)).toBe(false);
	});

	test("the boulder moves once the delay has elapsed", () => {
		const pusher = new BoulderPusher();

		expect(attemptFor(pusher, 1, BOULDER_PUSH_DELAY_SECONDS + 0.1)).toBe(true);
	});

	test("keeps pushing without delay while the player moves in the same direction", () => {
		const pusher = new BoulderPusher();

		attemptFor(pusher, 1, BOULDER_PUSH_DELAY_SECONDS + 0.1);

		pusher.beginFrame(0.016);
		pusher.endFrame(1, true);
		pusher.beginFrame(0.016);

		expect(pusher.attempt(1)).toBe(true);
	});

	test("the delay restarts once the player stops leaning on a boulder", () => {
		const pusher = new BoulderPusher();

		attemptFor(pusher, 1, BOULDER_PUSH_DELAY_SECONDS + 0.1);

		pusher.beginFrame(0.016);
		pusher.endFrame(0, false);
		pusher.beginFrame(0.016);

		expect(pusher.attempt(1)).toBe(false);
	});

	test("the delay restarts when the direction changes", () => {
		const pusher = new BoulderPusher();

		attemptFor(pusher, 1, BOULDER_PUSH_DELAY_SECONDS + 0.1);

		pusher.beginFrame(0.016);

		expect(pusher.attempt(-1)).toBe(false);
	});
});
