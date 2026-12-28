import { Container, Sprite, Texture } from "pixi.js";

import { CellType } from "@/game/config/CellType";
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

/** A sprite sliding from one cell position to another during a cave tick. */
interface TileMotion {
	sprite: Sprite;
	fromX: number;
	fromY: number;
	toX: number;
	toY: number;
}

/**
 * Pixi representation of the cave cells: one sprite per cell, updated through `setCell`.
 * Cells without a texture or placeholder (space, spawn) are hidden.
 */
export class TileLayer {
	public readonly container = new Container();

	private readonly sprites: Sprite[][] = [];
	private readonly motions: TileMotion[] = [];
	private readonly cells: readonly (readonly CellType[])[];
	private readonly tileSize: number;
	private readonly textures: TileTextures;
	private revealOrder: number[] = [];
	private revealedCount = 0;

	constructor(cells: readonly (readonly CellType[])[], tileSize: number, textures: TileTextures) {
		this.cells = cells;
		this.tileSize = tileSize;
		this.textures = textures;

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

		sprite.position.set(column * this.tileSize, row * this.tileSize);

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

	/**
	 * Makes the sprite of the destination cell start from the source cell position.
	 * Call after `setCell` for both cells, then drive it with `updateMotions`.
	 */
	public startMotion(fromColumn: number, fromRow: number, toColumn: number, toRow: number): void {
		const motion: TileMotion = {
			sprite: this.sprites[toRow][toColumn],
			fromX: fromColumn * this.tileSize,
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
	}

	public destroy(): void {
		this.container.destroy({ children: true });
	}
}
