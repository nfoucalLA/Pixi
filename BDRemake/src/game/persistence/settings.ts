const STORAGE_KEY = "bdremake.volume";
const FOG_OF_WAR_STORAGE_KEY = "bdremake.fogOfWar";
const MUTED_STORAGE_KEY = "bdremake.muted";
const CONTROL_SCHEME_STORAGE_KEY = "bdremake.controlScheme";

export const DEFAULT_VOLUME = 1;

export type ControlScheme = "keyboard" | "gamepad";

export function loadControlScheme(): ControlScheme {
	try {
		return localStorage.getItem(CONTROL_SCHEME_STORAGE_KEY) === "gamepad" ? "gamepad" : "keyboard";
	} catch {
		return "keyboard";
	}
}

export function saveControlScheme(scheme: ControlScheme): void {
	try {
		localStorage.setItem(CONTROL_SCHEME_STORAGE_KEY, scheme);
	} catch {
		// Storage can be unavailable or full: the setting is then only kept for this session.
	}
}

export function loadMuted(): boolean {
	try {
		return localStorage.getItem(MUTED_STORAGE_KEY) === "true";
	} catch {
		return false;
	}
}

export function saveMuted(muted: boolean): void {
	try {
		localStorage.setItem(MUTED_STORAGE_KEY, String(muted));
	} catch {
		// Storage can be unavailable or full: the setting is then only kept for this session.
	}
}

export function loadVolume(): number {
	try {
		const value = Number(localStorage.getItem(STORAGE_KEY));

		return localStorage.getItem(STORAGE_KEY) !== null && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : DEFAULT_VOLUME;
	} catch {
		return DEFAULT_VOLUME;
	}
}

export function loadFogOfWar(): boolean {
	try {
		return localStorage.getItem(FOG_OF_WAR_STORAGE_KEY) === "true";
	} catch {
		return false;
	}
}

export function saveFogOfWar(enabled: boolean): void {
	try {
		localStorage.setItem(FOG_OF_WAR_STORAGE_KEY, String(enabled));
	} catch {
		// Storage can be unavailable or full: the setting is then only kept for this session.
	}
}

export function saveVolume(volume: number): void {
	try {
		localStorage.setItem(STORAGE_KEY, String(volume));
	} catch {
		// Storage can be unavailable or full: the volume is then only kept for this session.
	}
}
