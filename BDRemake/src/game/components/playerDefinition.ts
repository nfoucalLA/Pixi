import type { PlayerDefinition } from "./Player";

export const PLAYER_DEFINITION: PlayerDefinition = {
	physics: {
		hitboxSize: {
			width: 16,
			height: 24,
		},
		speed: 180,
	},

	visual: {
		spriteSize: {
			width: 32,
			height: 32,
		},

		/*
		 * The hitbox starts at (x, y) relative to the top-left corner of the sprite.
		 */
		hitboxOffset: {
			x: 8,
			y: 8,
		},

		anchorPreset: "bottom-center",
	},
};
