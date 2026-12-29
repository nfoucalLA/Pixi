import type { AnimatedSprite, Ticker } from "pixi.js";

import type { PlayerAnimationName, PlayerAnimations } from "./playerAnimations";

const IDLE_FIDGET_DELAY_MS = 3000;

// Indices in the "Run" tag where a foot is planted on the ground.
const RUN_FOOTSTEP_FRAMES: readonly number[] = [0, 4];

/**
 * Picks the player animation from the running state and advances the sprite.
 *
 * Idle shows a still frame; after IDLE_FIDGET_DELAY_MS without input, the full idle animation
 * loops until the player runs again.
 *
 * Calls `onFootstep` on each planted-foot frame of the run animation, and when the run stops.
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

	public update(sprite: AnimatedSprite, ticker: Ticker, isRunning: boolean): void {
		if (isRunning) {
			this.idleElapsedMs = 0;
			this.play(sprite, "run");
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
		if (this.current === "run" && RUN_FOOTSTEP_FRAMES.includes(frame)) {
			this.onFootstep();
		}
	};

	private play(sprite: AnimatedSprite, name: PlayerAnimationName): void {
		if (name === this.current && sprite.playing) {
			return;
		}

		this.current = name;
		// Setting textures resets to the first frame and stops the sprite.
		sprite.textures = this.animations[name];
		sprite.play();
	}
}
