import type { AnimatedSprite, Ticker } from "pixi.js";

import type { PlayerAnimationName, PlayerAnimations } from "./playerAnimations";

const IDLE_FIDGET_DELAY_MS = 3000;

/**
 * What the player is doing, which selects its animation.
 * `idle` shows a still frame, then the idle animation after a delay.
 */
export type PlayerActivity = "idle" | "run" | "dig";

// Indices in each animation where a footstep sound is played (planted foot, pickaxe impact).
const FOOTSTEP_FRAMES: Partial<Record<PlayerAnimationName, readonly number[]>> = {
	run: [0, 4],
	dig: [4],
};

// Playback speed multiplier per animation, 1 by default.
const ANIMATION_SPEED: Partial<Record<PlayerAnimationName, number>> = {
	dig: 2,
};

/**
 * Picks the player animation from the running state and advances the sprite.
 *
 * Idle shows a still frame; after IDLE_FIDGET_DELAY_MS without input, the full idle animation
 * loops until the player runs again.
 *
 * Calls `onFootstep` on each footstep frame of the run and dig animations, and when the run stops.
 */
export class PlayerAnimator {
	private current: PlayerAnimationName = "idle";
	private idleElapsedMs = 0;

	private readonly animations: PlayerAnimations;
	private readonly onFootstep: () => void;
	private readonly idleFidgetDelayMs: number;

	constructor(animations: PlayerAnimations, onFootstep: () => void, idleFidgetDelayMs = IDLE_FIDGET_DELAY_MS) {
		this.animations = animations;
		this.onFootstep = onFootstep;
		this.idleFidgetDelayMs = idleFidgetDelayMs;
	}

	/**
	 * Back to the still idle frame. Also hooks the footstep detection on the sprite.
	 */
	public reset(sprite: AnimatedSprite): void {
		this.idleElapsedMs = 0;
		sprite.onFrameChange = this.handleFrameChange;
		this.play(sprite, "idle");
	}

	public update(sprite: AnimatedSprite, ticker: Ticker, activity: PlayerActivity): void {
		if (activity !== "idle") {
			this.idleElapsedMs = 0;
			this.play(sprite, activity);
		} else {
			if (this.current === "run") {
				this.onFootstep();
			}

			this.idleElapsedMs += ticker.deltaMS;
			this.play(sprite, this.idleElapsedMs >= this.idleFidgetDelayMs ? "idleFidget" : "idle");
		}

		sprite.update(ticker);
	}

	// Setting `textures` also fires this with frame 0, which is not a footstep frame.
	private readonly handleFrameChange = (frame: number): void => {
		if (FOOTSTEP_FRAMES[this.current]?.includes(frame)) {
			this.onFootstep();
		}
	};

	private play(sprite: AnimatedSprite, name: PlayerAnimationName): void {
		if (name === this.current && sprite.playing) {
			return;
		}

		this.current = name;
		sprite.animationSpeed = ANIMATION_SPEED[name] ?? 1;
		// Setting textures resets to the first frame and stops the sprite.
		sprite.textures = this.animations[name];
		sprite.play();
	}
}
