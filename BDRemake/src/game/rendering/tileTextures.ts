import { Assets, type Texture } from "pixi.js";

import diamondUrl from "@/assets/sprites/diamond.png";
import dirtUrl from "@/assets/sprites/dirt.png";
import rockUrl from "@/assets/sprites/rock.png";
import wallUrl from "@/assets/sprites/wall.png";
import { CellType } from "@/game/config/CellType";

export type TileTextures = Partial<Record<CellType, Texture>>;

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
