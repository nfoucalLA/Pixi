import type { MovementDirection } from "./Keyboard";

// Indices of the D-pad buttons in the browser's "standard" gamepad mapping (DualSense, Xbox, etc.).
export const DPAD_UP = 12;
export const DPAD_DOWN = 13;
export const DPAD_LEFT = 14;
export const DPAD_RIGHT = 15;

export const STICK_DEADZONE = 0.5;

export class GamepadInput {
	public getMovementDirection(): MovementDirection {
		for (const pad of navigator.getGamepads()) {
			if (!pad?.connected) {
				continue;
			}

			const { buttons, axes } = pad;

			// Single axis only (no diagonals), like the keyboard: the D-pad wins over the stick.
			if (buttons[DPAD_LEFT]?.pressed) return { x: -1, y: 0 };
			if (buttons[DPAD_RIGHT]?.pressed) return { x: 1, y: 0 };
			if (buttons[DPAD_UP]?.pressed) return { x: 0, y: -1 };
			if (buttons[DPAD_DOWN]?.pressed) return { x: 0, y: 1 };

			const stickX = axes[0] ?? 0;
			const stickY = axes[1] ?? 0;

			if (Math.max(Math.abs(stickX), Math.abs(stickY)) > STICK_DEADZONE) {
				return Math.abs(stickX) >= Math.abs(stickY) ? { x: Math.sign(stickX), y: 0 } : { x: 0, y: Math.sign(stickY) };
			}
		}

		return { x: 0, y: 0 };
	}
}
