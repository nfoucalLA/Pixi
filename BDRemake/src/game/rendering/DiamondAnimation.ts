import { Texture } from "pixi.js";

const SIZE = 24;
const DIAMETER = 22;
const MARGIN = (SIZE - DIAMETER) / 2;
const STEP_SECONDS = 0.06;
const BAND_HEIGHT = 2;
const BAND_COUNT = DIAMETER / BAND_HEIGHT;
// Between 1 (rhombus) and 2 (circle).
const SHAPE_EXPONENT = 1.5;
const OUTLINE_THICKNESS = 2;

const TRANSPARENT = 0;
const OUTLINE = 1;
const FIRST_BAND = 2;

type Rgb = readonly [number, number, number];

function mix(color: number, target: number, amount: number): Rgb {
	const channel = (shift: number): number => {
		const from = (color >> shift) & 0xff;
		const to = (target >> shift) & 0xff;

		return Math.round(from + (to - from) * amount);
	};

	return [channel(16), channel(8), channel(0)];
}

function isInsideShape(column: number, row: number): boolean {
	const radius = DIAMETER / 2;
	const dx = Math.abs(column - MARGIN + 0.5 - radius);
	const dy = Math.abs(row - MARGIN + 0.5 - radius);

	return dx ** SHAPE_EXPONENT + dy ** SHAPE_EXPONENT <= radius ** SHAPE_EXPONENT;
}

function isNearEdge(column: number, row: number): boolean {
	for (let dy = -OUTLINE_THICKNESS; dy <= OUTLINE_THICKNESS; dy += 1) {
		for (let dx = -OUTLINE_THICKNESS; dx <= OUTLINE_THICKNESS; dx += 1) {
			if (Math.abs(dx) + Math.abs(dy) <= OUTLINE_THICKNESS && !isInsideShape(column + dx, row + dy)) {
				return true;
			}
		}
	}

	return false;
}

/** Pixel code of every texel: transparent, outline, or `FIRST_BAND` + the index of its horizontal band. */
function buildPixelCodes(): Uint8Array {
	const codes = new Uint8Array(SIZE * SIZE);

	for (let row = 0; row < SIZE; row += 1) {
		for (let column = 0; column < SIZE; column += 1) {
			if (!isInsideShape(column, row)) {
				continue;
			}

			codes[row * SIZE + column] = isNearEdge(column, row) ? OUTLINE : FIRST_BAND + Math.floor((row - MARGIN) / BAND_HEIGHT);
		}
	}

	return codes;
}

const PIXEL_CODES = buildPixelCodes();

/**
 * One diamond texture shared by every diamond sprite of a cave. Its pixels are redrawn in place, so all the
 * diamonds blink in sync at the cost of a single 24x24 upload per step. The main hue comes from `baseColor`.
 */
export class DiamondAnimation {
	public readonly texture: Texture;

	private readonly context: CanvasRenderingContext2D;
	private readonly frames: ImageData[] = [];
	private elapsed = 0;
	private step = 0;

	constructor(baseColor: number) {
		const canvas = document.createElement("canvas");
		canvas.width = SIZE;
		canvas.height = SIZE;

		this.context = canvas.getContext("2d")!;

		const white = mix(baseColor, 0xffffff, 0.9);
		const base = mix(baseColor, 0x000000, 0);
		const shade = mix(baseColor, 0x000000, 0.4);
		const deep = mix(baseColor, 0x000000, 0.78);

		// Palette cycle from white to dark, then wrapping to white; each band is one color ahead of the previous one.
		const ramp = [white, base, shade, deep];

		for (let step = 0; step < ramp.length; step += 1) {
			const palette: Rgb[] = [[0, 0, 0], white];

			for (let band = 0; band < BAND_COUNT; band += 1) {
				palette.push(ramp[(band + step) % ramp.length]);
			}

			this.frames.push(this.buildFrame(palette));
		}

		this.texture = Texture.from(canvas);
		this.texture.source.scaleMode = "nearest";
		this.draw(0);
	}

	public update(deltaSeconds: number): void {
		this.elapsed += deltaSeconds;

		const step = Math.floor(this.elapsed / STEP_SECONDS) % this.frames.length;

		if (step !== this.step) {
			this.draw(step);
		}
	}

	public destroy(): void {
		this.texture.destroy(true);
	}

	private buildFrame(palette: readonly Rgb[]): ImageData {
		const image = this.context.createImageData(SIZE, SIZE);

		for (let i = 0; i < PIXEL_CODES.length; i += 1) {
			if (PIXEL_CODES[i] !== TRANSPARENT) {
				const [red, green, blue] = palette[PIXEL_CODES[i]];

				image.data.set([red, green, blue, 255], i * 4);
			}
		}

		return image;
	}

	private draw(step: number): void {
		this.step = step;
		this.context.putImageData(this.frames[step], 0, 0);
		this.texture.source.update();
	}
}
