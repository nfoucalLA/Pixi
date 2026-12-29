import type { Point, Rectangle, Size } from "@/game/types";

export interface GridCell {
	column: number;
	row: number;
}

const PLAYER_ANCHORS: Record<PlayerAnchorPreset, Point> = {
	"top-left": {
		x: 0,
		y: 0,
	},
	center: {
		x: 0.5,
		y: 0.5,
	},
	"bottom-center": {
		x: 0.5,
		y: 1,
	},
};

type PlayerAnchorPreset = "top-left" | "center" | "bottom-center";

export interface PlayerPhysicsDefinition {
	/**
	 * Logical collision box dimensions.
	 */
	readonly hitboxSize: Size;

	/**
	 * Speed at which the player slides toward the next cell, expressed in world pixels per second.
	 */
	readonly speed: number;
}

export interface PlayerVisualDefinition {
	/**
	 * Displayed sprite dimensions.
	 */
	readonly spriteSize: Size;

	/**
	 * Position of the hitbox relative to the top-left corner of the unanchored sprite.
	 */
	readonly hitboxOffset: Point;

	/**
	 * Pixi anchor used to display the sprite.
	 */
	readonly anchorPreset: PlayerAnchorPreset;
}

export interface PlayerDefinition {
	readonly physics: PlayerPhysicsDefinition;
	readonly visual: PlayerVisualDefinition;
}

export interface PlayerState {
	/**
	 * Top-left corner of the logical hitbox in world coordinates.
	 * Interpolated between cells while the player is moving.
	 */
	position: Point;

	/**
	 * Cell the player occupies, or is currently moving toward.
	 */
	cell: GridCell;

	/**
	 * Current velocity in world pixels per second.
	 */
	velocity: Point;

	/**
	 * Horizontal direction the player faces: 1 for right, -1 for left.
	 */
	facing: 1 | -1;

	/**
	 * Whether a movement key is held, even if the player is blocked.
	 */
	hasMovementInput: boolean;

	/**
	 * Will be used later by platform physics.
	 */
	grounded: boolean;
}

/**
 * Represents the player character, including its logical state, physics, and visual representation.
 */
export class Player {
	public readonly state: PlayerState;
	public readonly physics: PlayerPhysicsDefinition;
	public readonly visual: PlayerVisualDefinition;

	private tileSize = 1;

	constructor(initialPosition: Point, physics: PlayerPhysicsDefinition, visual: PlayerVisualDefinition) {
		this.state = {
			position: { ...initialPosition },
			cell: { column: 0, row: 0 },
			velocity: { x: 0, y: 0 },
			facing: 1,
			hasMovementInput: false,
			grounded: false,
		};
		this.physics = physics;
		this.visual = visual;
	}

	/**
	 * Puts the player back on the given cell, with its hitbox centered in the tile and no velocity.
	 */
	public reset(cell: GridCell, tileSize: number): void {
		this.tileSize = tileSize;
		this.state.cell.column = cell.column;
		this.state.cell.row = cell.row;

		const cellPosition = this.getCellPosition(cell);
		this.state.position.x = cellPosition.x;
		this.state.position.y = cellPosition.y;
		this.state.velocity.x = 0;
		this.state.velocity.y = 0;
		this.state.hasMovementInput = false;
		this.state.grounded = false;
	}

	/**
	 * Updates the logical state from the input. Knows nothing about Pixi.
	 *
	 * The direction is only read once the player has reached its current target cell,
	 * so a move is never interrupted. Leftover distance of the frame is carried over
	 * to the next move to keep the speed constant when a key is held.
	 * Moves toward cells for which `isBlocked` returns true are refused.
	 * `speedMultiplier` scales the movement speed (for example while pushing a boulder).
	 */
	public update(
		movementDirection: Point,
		deltaSeconds: number,
		worldSize: Size,
		isBlocked: (column: number, row: number) => boolean,
		speedMultiplier = 1,
	): void {
		const { position, velocity, cell } = this.state;

		const columns = Math.floor(worldSize.width / this.tileSize);
		const rows = Math.floor(worldSize.height / this.tileSize);

		this.state.hasMovementInput = movementDirection.x !== 0 || movementDirection.y !== 0;

		if (movementDirection.x !== 0) {
			this.state.facing = movementDirection.x > 0 ? 1 : -1;
		}

		const speed = this.physics.speed * speedMultiplier;
		let remainingDistance = speed * deltaSeconds;

		while (remainingDistance > 0) {
			const target = this.getCellPosition(cell);
			const deltaX = target.x - position.x;
			const deltaY = target.y - position.y;
			const distanceToTarget = Math.abs(deltaX) + Math.abs(deltaY);

			if (distanceToTarget === 0) {
				const nextColumn = cell.column + movementDirection.x;
				const nextRow = cell.row + movementDirection.y;
				const isIdle = movementDirection.x === 0 && movementDirection.y === 0;
				const isOutOfBounds = nextColumn < 0 || nextColumn >= columns || nextRow < 0 || nextRow >= rows;

				if (isIdle || isOutOfBounds || isBlocked(nextColumn, nextRow)) {
					break;
				}

				cell.column = nextColumn;
				cell.row = nextRow;

				continue;
			}

			if (remainingDistance >= distanceToTarget) {
				position.x = target.x;
				position.y = target.y;
				remainingDistance -= distanceToTarget;
			} else {
				position.x += Math.sign(deltaX) * remainingDistance;
				position.y += Math.sign(deltaY) * remainingDistance;
				remainingDistance = 0;
			}
		}

		const finalTarget = this.getCellPosition(cell);
		velocity.x = Math.sign(finalTarget.x - position.x) * speed;
		velocity.y = Math.sign(finalTarget.y - position.y) * speed;
	}

	/**
	 * Whether the player should be shown running: sliding toward a cell, or pushing against an obstacle.
	 */
	public isRunning(): boolean {
		return this.state.hasMovementInput || this.state.velocity.x !== 0 || this.state.velocity.y !== 0;
	}

	/**
	 * Hitbox top-left position when the player is centered in the given cell.
	 */
	private getCellPosition(cell: GridCell): Point {
		const { hitboxSize } = this.physics;

		return {
			x: cell.column * this.tileSize + (this.tileSize - hitboxSize.width) / 2,
			y: cell.row * this.tileSize + (this.tileSize - hitboxSize.height) / 2,
		};
	}

	/**
	 * Returns the current logical hitbox of the player in world coordinates.
	 */
	public getHitbox(): Rectangle {
		return {
			x: this.state.position.x,
			y: this.state.position.y,
			width: this.physics.hitboxSize.width,
			height: this.physics.hitboxSize.height,
		};
	}

	/**
	 * Returns the anchor point of the player sprite relative to its hitbox.
	 */
	public getAnchor(): Point {
		return PLAYER_ANCHORS[this.visual.anchorPreset];
	}

	/**
	 * Converts the hitbox position into the position expected by the anchored Pixi sprite.
	 */
	public getSpritePosition(): Point {
		const { spriteSize, hitboxOffset } = this.visual;
		const anchor = this.getAnchor();

		return {
			x: this.state.position.x - hitboxOffset.x + spriteSize.width * anchor.x,
			y: this.state.position.y - hitboxOffset.y + spriteSize.height * anchor.y,
		};
	}
}
