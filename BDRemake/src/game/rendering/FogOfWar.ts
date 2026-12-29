import { Sprite, Texture } from "pixi.js";

/** Resolution of the fog mask: the sprite is stretched over the cave, so the bilinear filter softens its edges. */
const PIXELS_PER_TILE = 4;

/** Warm light around the player, as red, green, blue and its opacity at the center. */
const TORCH_RGB = "255, 150, 40";
const TORCH_ALPHA = 0.3;

/** The flame sways slowly, as if pushed by drafts: peak offset of the light, in tiles. */
const TORCH_SWAY_TILES = 1;
/** Share of the sway followed by the vision hole, so the lit zone moves with the light. */
const VISION_SWAY_SHARE = 1;
/** Share of the flicker applied to the radius of the vision hole, which then pulses with the flame. */
const VISION_FLICKER_SHARE = 0.6;
/** Slow breathing of the vision radius, as a fraction of the radius. */
const VISION_BREATH = 0.05;

export interface FogOfWarOptions {
	columns: number;
	rows: number;
	tileSize: number;
	/** Distance from the player, in tiles, where the fog is fully opaque. */
	visionRadiusTiles: number;
	/** Width, in tiles, of the fade between the fully visible zone and the fog. */
	fadeTiles: number;
	/** Revealed amount (0..1) of each cell, row by row. Owned by the caller so it outlives the fog. */
	explored: Float32Array;
}

function createContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
	const context = canvas.getContext("2d");

	if (!context) {
		throw new Error("2D canvas context is not available");
	}

	return context;
}

/**
 * Black overlay over the cave with a soft hole around the player. Cells the player has been close to
 * stay revealed. Draw order: add `sprite` above the tiles and the player.
 */
export class FogOfWar {
	public readonly sprite: Sprite;

	private readonly options: FogOfWarOptions;
	private readonly canvas = document.createElement("canvas");
	private readonly context: CanvasRenderingContext2D;
	private readonly texture: Texture;

	// One texel per cell: how much of the cell has been revealed (0..1), stretched over the fog canvas.
	private readonly exploredCanvas = document.createElement("canvas");
	private readonly exploredContext: CanvasRenderingContext2D;
	private readonly exploredImage: ImageData;
	private readonly explored: Float32Array;
	private lastColumn = -1;
	private lastRow = -1;
	// Integrating a varying speed keeps the flicker continuous when it speeds up or slows down.
	private flickerPhase = 0;
	private lastTime = performance.now() / 1000;

	constructor(options: FogOfWarOptions) {
		this.options = options;

		const { columns, rows, tileSize } = options;

		this.canvas.width = columns * PIXELS_PER_TILE;
		this.canvas.height = rows * PIXELS_PER_TILE;
		this.context = createContext(this.canvas);

		this.exploredCanvas.width = columns;
		this.exploredCanvas.height = rows;
		this.exploredContext = createContext(this.exploredCanvas);
		this.exploredImage = this.exploredContext.createImageData(columns, rows);
		this.explored = options.explored;

		for (let index = 0; index < this.explored.length; index += 1) {
			this.exploredImage.data[index * 4 + 3] = Math.round(this.explored[index] * 255);
		}

		this.exploredContext.putImageData(this.exploredImage, 0, 0);

		this.texture = Texture.from(this.canvas);
		this.sprite = new Sprite(this.texture);
		this.sprite.width = columns * tileSize;
		this.sprite.height = rows * tileSize;
	}

	/** Moves the vision to the given world position, in pixels. Call every frame. */
	public update(worldX: number, worldY: number): void {
		const { columns, rows, tileSize, visionRadiusTiles, fadeTiles } = this.options;
		const x = worldX / tileSize;
		const y = worldY / tileSize;

		this.explore(x, y);

		const { canvas, context } = this;

		// Sums of slow sines with unrelated periods look irregular without being random.
		const time = performance.now() / 1000;
		const swayX = (0.18 * Math.sin(time * 1.3) + 0.1 * Math.sin(time * 2.9 + 1.3)) * TORCH_SWAY_TILES;
		const swayY = (0.14 * Math.sin(time * 1.7 + 0.6) + 0.08 * Math.sin(time * 3.7 + 2.1)) * TORCH_SWAY_TILES;

		const flickerSpeed = 1 + 0.4 * Math.sin(time * 0.6) + 0.2 * Math.sin(time * 1.1 + 1);
		this.flickerPhase += Math.min(time - this.lastTime, 0.1) * flickerSpeed;
		this.lastTime = time;
		const flicker = 1 + 0.08 * Math.sin(this.flickerPhase * 9) + 0.05 * Math.sin(this.flickerPhase * 23);

		// The vision hole follows the flame: it sways, pulses with the flicker and breathes slowly.
		const radiusScale = 1 + (flicker - 1) * VISION_FLICKER_SHARE + VISION_BREATH * Math.sin(time * 0.8 + 0.5);
		const radius = visionRadiusTiles * PIXELS_PER_TILE;
		const visionRadius = radius * radiusScale;
		const visionX = (x + swayX * VISION_SWAY_SHARE) * PIXELS_PER_TILE;
		const visionY = (y + swayY * VISION_SWAY_SHARE) * PIXELS_PER_TILE;

		const gradient = context.createRadialGradient(visionX, visionY, 0, visionX, visionY, visionRadius);
		gradient.addColorStop(0, "rgba(0, 0, 0, 1)");
		const innerStop = Math.max(0, (visionRadiusTiles - fadeTiles) / visionRadiusTiles);
		gradient.addColorStop(innerStop, "rgba(0, 0, 0, 1)");
		// Smoothstep falloff: the fade starts and ends gently instead of linearly.
		gradient.addColorStop(innerStop + (1 - innerStop) * 0.25, "rgba(0, 0, 0, 0.9)");
		gradient.addColorStop(innerStop + (1 - innerStop) * 0.5, "rgba(0, 0, 0, 0.5)");
		gradient.addColorStop(innerStop + (1 - innerStop) * 0.75, "rgba(0, 0, 0, 0.1)");
		gradient.addColorStop(1, "rgba(0, 0, 0, 0)");

		context.globalCompositeOperation = "source-over";
		context.fillStyle = "#000";
		context.fillRect(0, 0, canvas.width, canvas.height);

		// Both the explored cells and the current vision are cut out of the black.
		context.globalCompositeOperation = "destination-out";
		context.imageSmoothingEnabled = true;
		context.drawImage(this.exploredCanvas, 0, 0, columns * PIXELS_PER_TILE, rows * PIXELS_PER_TILE);
		context.fillStyle = gradient;
		context.fillRect(0, 0, canvas.width, canvas.height);

		// Torch glow: a flickering orange tint, swaying around the player.
		const glowAlpha = TORCH_ALPHA * flicker;
		const glowX = (x + swayX) * PIXELS_PER_TILE;
		const glowY = (y + swayY) * PIXELS_PER_TILE;
		const glow = context.createRadialGradient(glowX, glowY, 0, glowX, glowY, radius);
		glow.addColorStop(0, `rgba(${TORCH_RGB}, ${glowAlpha})`);
		glow.addColorStop(0.5, `rgba(${TORCH_RGB}, ${glowAlpha * 0.4})`);
		glow.addColorStop(1, `rgba(${TORCH_RGB}, 0)`);

		context.globalCompositeOperation = "source-over";
		context.fillStyle = glow;
		context.fillRect(0, 0, canvas.width, canvas.height);

		this.texture.source.update();
	}

	/** Remembers the cells around the player; only recomputed when the player changes cell. */
	private explore(x: number, y: number): void {
		const { columns, rows, visionRadiusTiles, fadeTiles } = this.options;
		const column = Math.floor(x);
		const row = Math.floor(y);

		if (column === this.lastColumn && row === this.lastRow) {
			return;
		}

		this.lastColumn = column;
		this.lastRow = row;

		const data = this.exploredImage.data;

		for (let r = Math.max(0, Math.floor(y - visionRadiusTiles)); r <= Math.min(rows - 1, Math.ceil(y + visionRadiusTiles)); r += 1) {
			for (let c = Math.max(0, Math.floor(x - visionRadiusTiles)); c <= Math.min(columns - 1, Math.ceil(x + visionRadiusTiles)); c += 1) {
				const distance = Math.hypot(c + 0.5 - x, r + 0.5 - y);
				const visibility = Math.min(1, Math.max(0, (visionRadiusTiles - distance) / fadeTiles));
				const index = r * columns + c;

				if (visibility > this.explored[index]) {
					this.explored[index] = visibility;
					data[index * 4 + 3] = Math.round(visibility * 255);
				}
			}
		}

		this.exploredContext.putImageData(this.exploredImage, 0, 0);
	}

	public destroy(): void {
		this.sprite.destroy({ texture: true, textureSource: true });
	}
}
