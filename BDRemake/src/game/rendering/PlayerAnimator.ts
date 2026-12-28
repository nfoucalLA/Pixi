import type { AnimatedSprite, Ticker } from "pixi.js";

import type { PlayerAnimationName, PlayerAnimations } from "./playerAnimations";

const IDLE_FIDGET_DELAY_MS = 3000;

/**
 * Picks the player animation from the running state and advances the sprite.
 *
 * Idle shows a still frame; after IDLE_FIDGET_DELAY_MS without input, the full idle animation
 * loops until the player runs again.
 */
export class PlayerAnimator {
	private current: PlayerAnimationName = "idle";
	private idleElapsedMs = 0;

	private readonly animations: PlayerAnimations;
	private readonly idleFidgetDelayMs: number;

	constructor(animations: PlayerAnimations, idleFidgetDelayMs = IDLE_FIDGET_DELAY_MS) {
		this.animations = animations;
		this.idleFidgetDelayMs = idleFidgetDelayMs;
	}

	/**
	 * Back to the still idle frame.
	 */
	public reset(sprite: AnimatedSprite): void {
		this.idleElapsedMs = 0;
		this.play(sprite, "idle");
	}

	public update(sprite: AnimatedSprite, ticker: Ticker, isRunning: boolean): void {
		if (isRunning) {
			this.idleElapsedMs = 0;
			this.play(sprite, "run");
		} else {
			this.idleElapsedMs += ticker.deltaMS;
			this.play(sprite, this.idleElapsedMs >= this.idleFidgetDelayMs ? "idleFidget" : "idle");
		}

		sprite.update(ticker);
	}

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
