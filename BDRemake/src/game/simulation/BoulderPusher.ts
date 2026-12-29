import { BOULDER_PUSH_DELAY_SECONDS } from "@/game/config/gameRules";

/**
 * Timing of the boulder pushing: the player must lean against a boulder for a fixed delay before it
 * moves. Once it moves, the player keeps pushing without delay as long as the direction is held.
 */
export class BoulderPusher {
	private deltaSeconds = 0;
	private direction = 0;
	private elapsed = 0;
	private pushing = false;
	private attempted = false;

	/** Whether a push is in progress: the delay is over and the direction is still held. */
	public get isPushing(): boolean {
		return this.pushing;
	}

	/** Call once per frame, before the player update. */
	public beginFrame(deltaSeconds: number): void {
		this.deltaSeconds = deltaSeconds;
		this.attempted = false;
	}

	/**
	 * The player is leaning against a pushable boulder. Returns whether the boulder moves now.
	 */
	public attempt(direction: number): boolean {
		this.attempted = true;

		if (direction !== this.direction) {
			this.direction = direction;
			this.elapsed = 0;
			this.pushing = false;
		}

		if (!this.pushing) {
			this.elapsed += this.deltaSeconds;
			this.pushing = this.elapsed >= BOULDER_PUSH_DELAY_SECONDS;
		}

		return this.pushing;
	}

	/** Call once per frame, after the player update. */
	public endFrame(inputDirectionX: number, isPlayerMoving: boolean): void {
		if (!this.attempted && (inputDirectionX !== this.direction || !isPlayerMoving)) {
			this.direction = 0;
			this.elapsed = 0;
			this.pushing = false;
		}
	}
}
