import { createContext, useEffect, useRef } from "react";

import type { ControlScheme } from "@/game/persistence/settings";
import { DPAD_DOWN, DPAD_LEFT, DPAD_RIGHT, DPAD_UP, STICK_DEADZONE } from "./GamepadInput";

export const ControlSchemeContext = createContext<ControlScheme>("keyboard");

export type GamepadAction = "up" | "down" | "left" | "right" | "confirm" | "back" | "start";

const ACTIONS: readonly GamepadAction[] = ["up", "down", "left", "right", "confirm", "back", "start"];

// Standard mapping: 0 = Cross / A, 1 = Circle / B, 9 = Options / Start.
const BUTTON_CONFIRM = 0;
const BUTTON_BACK = 1;
const BUTTON_START = 9;

const REPEAT_DELAY_MS = 400;
const REPEAT_INTERVAL_MS = 120;

function readPressedActions(): Record<GamepadAction, boolean> {
	const pressed = { up: false, down: false, left: false, right: false, confirm: false, back: false, start: false };

	for (const pad of navigator.getGamepads()) {
		if (!pad?.connected) {
			continue;
		}

		const { buttons, axes } = pad;

		pressed.up ||= !!buttons[DPAD_UP]?.pressed || (axes[1] ?? 0) < -STICK_DEADZONE;
		pressed.down ||= !!buttons[DPAD_DOWN]?.pressed || (axes[1] ?? 0) > STICK_DEADZONE;
		pressed.left ||= !!buttons[DPAD_LEFT]?.pressed || (axes[0] ?? 0) < -STICK_DEADZONE;
		pressed.right ||= !!buttons[DPAD_RIGHT]?.pressed || (axes[0] ?? 0) > STICK_DEADZONE;
		pressed.confirm ||= !!buttons[BUTTON_CONFIRM]?.pressed;
		pressed.back ||= !!buttons[BUTTON_BACK]?.pressed;
		pressed.start ||= !!buttons[BUTTON_START]?.pressed;
	}

	return pressed;
}

/** Calls `onAction` on each gamepad press; directions repeat while held. */
export function useGamepadActions(enabled: boolean, onAction: (action: GamepadAction) => void): void {
	const onActionRef = useRef(onAction);

	useEffect(() => {
		onActionRef.current = onAction;
	});

	useEffect(() => {
		if (!enabled) {
			return;
		}

		// Seeded with the current state so that a button still held from the previous screen does not fire.
		let previous = readPressedActions();
		const nextRepeat: Partial<Record<GamepadAction, number>> = {};
		let frame = 0;

		const poll = (now: number): void => {
			const current = readPressedActions();

			for (const action of ACTIONS) {
				if (!current[action]) {
					continue;
				}

				const isDirection = action === "up" || action === "down" || action === "left" || action === "right";

				if (!previous[action]) {
					nextRepeat[action] = now + REPEAT_DELAY_MS;
					onActionRef.current(action);
				} else if (isDirection && now >= (nextRepeat[action] ?? Infinity)) {
					nextRepeat[action] = now + REPEAT_INTERVAL_MS;
					onActionRef.current(action);
				}
			}

			previous = current;
			frame = requestAnimationFrame(poll);
		};

		frame = requestAnimationFrame(poll);

		return () => cancelAnimationFrame(frame);
	}, [enabled]);
}
