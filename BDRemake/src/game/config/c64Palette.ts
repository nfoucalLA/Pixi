/** C64 palette (Colodore), keyed by lowercase BDCFF color name. */
const C64_PALETTE: Record<string, number> = {
	black: 0x000000,
	white: 0xffffff,
	red: 0x813338,
	cyan: 0x75cec8,
	purple: 0x8e3c97,
	green: 0x56ac4d,
	blue: 0x2e2c9b,
	yellow: 0xedf171,
	orange: 0x8e5029,
	brown: 0x553800,
	lightred: 0xc46c71,
	gray1: 0x4a4a4a,
	gray2: 0x7b7b7b,
	lightgreen: 0xa9ff9f,
	lightblue: 0x706deb,
	gray3: 0xb2b2b2,
};

/** Returns the RGB value of a BDCFF color name, or undefined when it is unknown. */
export function c64Color(name: string): number | undefined {
	return C64_PALETTE[name.toLowerCase()];
}
