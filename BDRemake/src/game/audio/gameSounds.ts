// Side-effect import: registers the sound loader parser in Pixi's Assets.
import "@pixi/sound";
import type { Sound } from "@pixi/sound";
import { Assets } from "pixi.js";

import diamondPickupUrl from "@/assets/sounds/diamond_pickup.wav";
import footstepUrl from "@/assets/sounds/footstep_single.wav";

export interface GameSounds {
	footstep: Sound;
	diamondPickup: Sound;
}

export async function loadGameSounds(): Promise<GameSounds> {
	const [footstep, diamondPickup] = await Promise.all([Assets.load<Sound>(footstepUrl), Assets.load<Sound>(diamondPickupUrl)]);

	return { footstep, diamondPickup };
}
