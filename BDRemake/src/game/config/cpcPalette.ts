/** Amstrad CPC hardware palette (27 colors, levels 0/50/100 %), keyed by lowercase BDCFF color name. */
const CPC_PALETTE: Record<string, number> = {
	black: 0x000000,
	white: 0xffffff,
	red: 0x800000,
	cyan: 0x00ffff,
	purple: 0x800080,
	green: 0x008000,
	blue: 0x000080,
	yellow: 0xffff00,
	orange: 0xff8000,
	brown: 0x808000,
	lightred: 0xff8080,
	gray1: 0x808080,
	gray2: 0x808080,
	lightgreen: 0x80ff80,
	lightblue: 0x8080ff,
	gray3: 0xffffff,
};

/** Returns the RGB value of a BDCFF color name on CPC, or undefined when it is unknown. */
export function cpcColor(name: string): number | undefined {
	return CPC_PALETTE[name.toLowerCase()];
}
