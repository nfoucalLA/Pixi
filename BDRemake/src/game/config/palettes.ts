import { c64Color } from "./c64Palette";
import { cpcColor } from "./cpcPalette";

export type PaletteName = "cpc" | "c64";

export const DEFAULT_PALETTE: PaletteName = "cpc";

const PALETTES: Record<PaletteName, (name: string) => number | undefined> = {
	cpc: cpcColor,
	c64: c64Color,
};

/** Returns the RGB value of a BDCFF color name in the given palette, or undefined when it is unknown. */
export function paletteColor(palette: PaletteName, name: string): number | undefined {
	return PALETTES[palette](name);
}
