const STORAGE_KEY = "bdremake.volume";

export const DEFAULT_VOLUME = 1;

export function loadVolume(): number {
	try {
		const value = Number(localStorage.getItem(STORAGE_KEY));

		return localStorage.getItem(STORAGE_KEY) !== null && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : DEFAULT_VOLUME;
	} catch {
		return DEFAULT_VOLUME;
	}
}

export function saveVolume(volume: number): void {
	try {
		localStorage.setItem(STORAGE_KEY, String(volume));
	} catch {
		// Storage can be unavailable or full: the volume is then only kept for this session.
	}
}
