import { Container, Sprite, Texture } from "pixi.js";

import { CellType } from "@/game/config/CellType";
import { DiamondAnimation } from "./DiamondAnimation";
import type { TileTextures } from "./tileTextures";

/** Flat-colored stand-ins for cell types that have no sprite yet. */
const PLACEHOLDER_TINTS: Partial<Record<CellType, number>> = {
	[CellType.Exit]: 0x39ff14,
	[CellType.Amoeba]: 0x7cfc00,
	[CellType.Firefly]: 0xff8c00,
	[CellType.Butterfly]: 0xff69b4,
};

const TINTS: Partial<Record<CellType, number>> = {
	[CellType.MagicWall]: 0x9a9aff,
};

const EXIT_BLINK_PERIOD_SECONDS = 1.2;

const DEFAULT_DIAMOND_COLOR = 0x8c56cc;

/** A sprite sliding from one cell position to another during a cave tick. */
interface TileMotion {
	sprite: Sprite;
	fromX: number;
	fromY: number;
	toX: number;
	toY: number;
}

/** A boulder sliding horizontally, kept one tile ahead of the player that pushes it. */
interface PushMotion {
	sprite: Sprite;
	column: number;
	row: number;
	fromX: number;
	toX: number;
}

/**
 * Pixi representation of the cave cells: one sprite per cell, updated through `setCell`.
 * Cells without a texture or placeholder (space, spawn) are hidden.
 */
export class TileLayer {
	public readonly container = new Container();

	private readonly sprites: Sprite[][] = [];
	private readonly motions: TileMotion[] = [];
	private pushMotion: PushMotion | null = null;
	// Where an interrupted push left its sprite, so a fall can start from there.
	private interruptedPush: { column: number; row: number; x: number } | null = null;
	private readonly cells: readonly (readonly CellType[])[];
	private readonly tileSize: number;
	private readonly textures: TileTextures;
	private readonly diamondAnimation: DiamondAnimation;
	private revealOrder: number[] = [];
	private revealedCount = 0;
	private exitOpen = false;
	private exitSprites: Sprite[] = [];
	private exitBlinkTime = 0;

	/** `diamondColor` is the main hue of the animated diamonds, usually the dirt color of the cave. */
	constructor(cells: readonly (readonly CellType[])[], tileSize: number, textures: TileTextures, diamondColor = DEFAULT_DIAMOND_COLOR) {
		this.cells = cells;
		this.tileSize = tileSize;
		this.diamondAnimation = new DiamondAnimation(diamondColor);
		this.textures = { ...textures, [CellType.Diamond]: this.diamondAnimation.texture };

		for (let row = 0; row < cells.length; row += 1) {
			const spriteRow: Sprite[] = [];

			for (let column = 0; column < cells[row].length; column += 1) {
				const sprite = new Sprite();
				sprite.position.set(column * tileSize, row * tileSize);

				this.container.addChild(sprite);
				spriteRow.push(sprite);
			}

			this.sprites.push(spriteRow);
		}

		for (let row = 0; row < cells.length; row += 1) {
			for (let column = 0; column < cells[row].length; column += 1) {
				this.setCell(column, row, cells[row][column]);
			}
		}
	}

	public setCell(column: number, row: number, cell: CellType): void {
		const sprite = this.sprites[row][column];
		const texture = this.textures[cell];
		const placeholderTint = PLACEHOLDER_TINTS[cell];

		if (this.pushMotion?.sprite === sprite) {
			this.interruptedPush = { column, row, x: sprite.x };
			this.pushMotion = null;
		}

		sprite.position.set(column * this.tileSize, row * this.tileSize);

		// The exit stays invisible until it is opened.
		if (cell === CellType.Exit && !this.exitOpen) {
			sprite.visible = false;

			return;
		}

		if (!texture && placeholderTint === undefined) {
			sprite.visible = false;

			return;
		}

		sprite.texture = texture ?? Texture.WHITE;
		sprite.width = this.tileSize;
		sprite.height = this.tileSize;
		sprite.tint = placeholderTint ?? TINTS[cell] ?? 0xffffff;
		sprite.visible = true;
	}

	/** Empties the whole cave visually, to be uncovered in random order by `revealCells`. */
	public cover(): void {
		const width = this.cells[0].length;
		const order = Array.from({ length: this.cells.length * width }, (_, index) => index);

		// Fisher-Yates shuffle.
		for (let i = order.length - 1; i > 0; i -= 1) {
			const j = Math.floor(Math.random() * (i + 1));
			[order[i], order[j]] = [order[j], order[i]];
		}

		this.revealOrder = order;
		this.revealedCount = 0;

		for (let row = 0; row < this.cells.length; row += 1) {
			for (let column = 0; column < width; column += 1) {
				this.setCell(column, row, CellType.Space);
			}
		}
	}

	public get cellCount(): number {
		return this.cells.length * this.cells[0].length;
	}

	/** Uncovers cells until `targetCount` are revealed. Returns whether the whole cave is uncovered. */
	public revealCells(targetCount: number): boolean {
		const width = this.cells[0].length;
		const end = Math.min(targetCount, this.revealOrder.length);

		while (this.revealedCount < end) {
			const index = this.revealOrder[this.revealedCount];
			const column = index % width;
			const row = Math.floor(index / width);

			this.setCell(column, row, this.cells[row][column]);
			this.revealedCount += 1;
		}

		return this.revealedCount >= this.revealOrder.length;
	}

	/** Shows the exit cells and makes them blink through `updateExitBlink`. */
	public openExit(): void {
		this.exitOpen = true;
		this.exitSprites = [];

		for (let row = 0; row < this.cells.length; row += 1) {
			for (let column = 0; column < this.cells[row].length; column += 1) {
				if (this.cells[row][column] === CellType.Exit) {
					this.setCell(column, row, CellType.Exit);
					this.exitSprites.push(this.sprites[row][column]);
				}
			}
		}
	}

	/** Advances the color animation shared by all the diamonds. */
	public updateDiamonds(deltaSeconds: number): void {
		this.diamondAnimation.update(deltaSeconds);
	}

	public updateExitBlink(deltaSeconds: number): void {
		if (this.exitSprites.length === 0) {
			return;
		}

		this.exitBlinkTime += deltaSeconds;

		const alpha = 0.7 + 0.3 * Math.cos((2 * Math.PI * this.exitBlinkTime) / EXIT_BLINK_PERIOD_SECONDS);

		for (const sprite of this.exitSprites) {
			sprite.alpha = alpha;
		}
	}

	/**
	 * Makes the sprite of the destination cell start from the source cell position.
	 * Call after `setCell` for both cells, then drive it with `updateMotions`.
	 */
	public startMotion(fromColumn: number, fromRow: number, toColumn: number, toRow: number): void {
		const interrupted = this.interruptedPush;
		const startsFromInterruptedPush = interrupted?.column === fromColumn && interrupted.row === fromRow;

		const motion: TileMotion = {
			sprite: this.sprites[toRow][toColumn],
			fromX: startsFromInterruptedPush ? interrupted.x : fromColumn * this.tileSize,
			fromY: fromRow * this.tileSize,
			toX: toColumn * this.tileSize,
			toY: toRow * this.tileSize,
		};

		motion.sprite.position.set(motion.fromX, motion.fromY);
		this.motions.push(motion);
	}

	/** Positions the moving sprites; `progress` goes from 0 to 1 over a cave tick. */
	public updateMotions(progress: number): void {
		for (const { sprite, fromX, fromY, toX, toY } of this.motions) {
			// Whole world pixels keep nearest-filtered pixel-art stable.
			sprite.position.set(Math.round(fromX + (toX - fromX) * progress), Math.round(fromY + (toY - fromY) * progress));
		}
	}

	/** Snaps the moving sprites to their destination and forgets them. */
	public finishMotions(): void {
		for (const { sprite, toX, toY } of this.motions) {
			sprite.position.set(toX, toY);
		}

		this.motions.length = 0;
		this.interruptedPush = null;
	}

	/**
	 * Makes the boulder just moved from `column` to `column + direction` start from its previous cell.
	 * Call after `setCell` for both cells, then drive it with `updatePush`.
	 */
	public startPush(column: number, row: number, direction: number): void {
		const sprite = this.sprites[row][column + direction];

		this.pushMotion = {
			sprite,
			column: column + direction,
			row,
			fromX: column * this.tileSize,
			toX: (column + direction) * this.tileSize,
		};

		sprite.x = this.pushMotion.fromX;
	}

	/** Keeps the pushed boulder one tile ahead of the player, whose hitbox center is at `playerCenterX`. */
	public updatePush(playerCenterX: number): void {
		const push = this.pushMotion;

		if (!push) {
			return;
		}

		const direction = Math.sign(push.toX - push.fromX);
		const x = playerCenterX + direction * this.tileSize - this.tileSize / 2;
		const clampedX = Math.min(Math.max(x, Math.min(push.fromX, push.toX)), Math.max(push.fromX, push.toX));

		push.sprite.x = Math.round(clampedX);

		if (clampedX === push.toX) {
			this.pushMotion = null;
		}
	}

	public destroy(): void {
		this.container.destroy({ children: true });
		this.diamondAnimation.destroy();
	}
}
