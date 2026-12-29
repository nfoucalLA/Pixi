import { Assets, Texture } from "pixi.js";

import diamondUrl from "@/assets/sprites/diamond.png";
import dirtUrl from "@/assets/sprites/dirt.png";
import rockUrl from "@/assets/sprites/rock.png";
import wallUrl from "@/assets/sprites/wall.png";
import { CellType } from "@/game/config/CellType";
import type { LevelDefinition } from "@/game/types";

export type TileTextures = Partial<Record<CellType, Texture>>;

const recoloredTextures = new Map<string, Texture>();

function luminance(red: number, green: number, blue: number): number {
	return 0.299 * red + 0.587 * green + 0.114 * blue;
}

/**
 * Redraws a texture with the given color: each pixel keeps its brightness relative to the
 * brightest pixel of the texture, so the detail is preserved. Results are cached.
 */
function recolorTexture(texture: Texture, color: number): Texture {
	const key = `${texture.uid}:${color}`;
	const cached = recoloredTextures.get(key);

	if (cached) {
		return cached;
	}

	const { pixelWidth: width, pixelHeight: height } = texture.source;
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;

	const context = canvas.getContext("2d");

	if (!context) {
		return texture;
	}

	context.drawImage(texture.source.resource as CanvasImageSource, 0, 0, width, height);

	const image = context.getImageData(0, 0, width, height);
	const { data } = image;
	let maxLuminance = 0;

	for (let i = 0; i < data.length; i += 4) {
		if (data[i + 3] > 0) {
			maxLuminance = Math.max(maxLuminance, luminance(data[i], data[i + 1], data[i + 2]));
		}
	}

	if (maxLuminance === 0) {
		return texture;
	}

	const red = (color >> 16) & 0xff;
	const green = (color >> 8) & 0xff;
	const blue = color & 0xff;

	for (let i = 0; i < data.length; i += 4) {
		const scale = luminance(data[i], data[i + 1], data[i + 2]) / maxLuminance;

		data[i] = Math.round(red * scale);
		data[i + 1] = Math.round(green * scale);
		data[i + 2] = Math.round(blue * scale);
	}

	context.putImageData(image, 0, 0);

	const recolored = Texture.from(canvas);
	recolored.source.scaleMode = "nearest";
	recoloredTextures.set(key, recolored);

	return recolored;
}

/** Replaces the dirt and brick wall textures by the colors of the level. Other cells are unchanged. */
export function applyLevelColors(textures: TileTextures, level: Pick<LevelDefinition, "dirtColor" | "wallColor">): TileTextures {
	const result = { ...textures };
	const { [CellType.Dirt]: dirt, [CellType.Wall]: wall } = textures;

	if (dirt && level.dirtColor !== undefined) {
		result[CellType.Dirt] = recolorTexture(dirt, level.dirtColor);
	}

	if (wall && level.wallColor !== undefined) {
		result[CellType.Wall] = recolorTexture(wall, level.wallColor);
	}

	return result;
}

export async function loadTileTextures(): Promise<TileTextures> {
	const [dirt, wall, rock, diamond] = await Promise.all([dirtUrl, wallUrl, rockUrl, diamondUrl].map((url) => Assets.load<Texture>(url)));

	for (const texture of [dirt, wall, rock, diamond]) {
		texture.source.scaleMode = "nearest";
	}

	return {
		[CellType.Dirt]: dirt,
		[CellType.Wall]: wall,
		[CellType.MagicWall]: wall,
		[CellType.Boulder]: rock,
		[CellType.Diamond]: diamond,
	};
}
