import { Assets, Spritesheet, type FrameObject, type Texture } from "pixi.js";

import sheetData from "@/assets/sprites/IndianaBrones.json";
import sheetImageUrl from "@/assets/sprites/IndianaBrones.png";

export type PlayerAnimationName = "idle" | "idleFidget" | "run" | "dig";
export type PlayerAnimations = Record<PlayerAnimationName, FrameObject[]>;

/**
 * Aseprite frame tag used for each animation.
 * `idle` is the first frame of the "Idle" tag; `idleFidget` plays the whole tag.
 */
const FRAME_TAG_BY_ANIMATION: Record<PlayerAnimationName, string> = {
	idle: "Idle",
	idleFidget: "Idle",
	run: "Run",
	dig: "Dig",
};

/**
 * Loads the player spritesheet and builds one FrameObject[] per animation.
 *
 * Pixi ignores Aseprite `frameTags` (it only reads `data.animations`), so the animations
 * are built here from the tags, keeping the per-frame durations authored in Aseprite.
 */
export async function loadPlayerAnimations(): Promise<PlayerAnimations> {
	const texture = await Assets.load<Texture>(sheetImageUrl);
	texture.source.scaleMode = "nearest";

	const spritesheet = new Spritesheet(texture, sheetData);
	await spritesheet.parse();

	const frameNames = Object.keys(sheetData.frames) as (keyof typeof sheetData.frames)[];

	const buildAnimation = (tagName: string): FrameObject[] => {
		const tag = sheetData.meta.frameTags.find((frameTag) => frameTag.name === tagName);

		if (!tag) {
			throw new Error(`Frame tag "${tagName}" not found in the player spritesheet.`);
		}

		return frameNames.slice(tag.from, tag.to + 1).map((frameName) => ({
			texture: spritesheet.textures[frameName],
			time: sheetData.frames[frameName].duration,
		}));
	};

	const idleFidget = buildAnimation(FRAME_TAG_BY_ANIMATION.idleFidget);

	return {
		idle: idleFidget.slice(0, 1),
		idleFidget,
		run: buildAnimation(FRAME_TAG_BY_ANIMATION.run),
		dig: buildAnimation(FRAME_TAG_BY_ANIMATION.dig),
	};
}
