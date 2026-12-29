// Side-effect import: registers the sound loader parser in Pixi's Assets.
import "@pixi/sound";
import type { Sound } from "@pixi/sound";
import { Assets } from "pixi.js";

import diamondPickupUrl from "@/assets/sounds/diamond_pickup.wav";
import caveUncoverUrl from "@/assets/sounds/cave_uncover.wav";
import footstepUrl from "@/assets/sounds/footstep_single.wav";
import titleThemeUrl from "@/assets/sounds/title_theme.ogg";

export interface GameSounds {
	footstep: Sound;
	diamondPickup: Sound;
	caveUncover: Sound;
	titleTheme: Sound;
}

export async function loadGameSounds(): Promise<GameSounds> {
	const [footstep, diamondPickup, caveUncover, titleTheme] = await Promise.all([
		Assets.load<Sound>(footstepUrl),
		Assets.load<Sound>(diamondPickupUrl),
		Assets.load<Sound>(caveUncoverUrl),
		Assets.load<Sound>(titleThemeUrl),
	]);

	return { footstep, diamondPickup, caveUncover, titleTheme };
}
