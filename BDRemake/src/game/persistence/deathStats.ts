import type { DeathCause } from "@/game/types";

const STORAGE_KEY = "bdremake.deathStats";

export type DeathStats = Record<DeathCause, number>;

function toCount(value: unknown): number {
	return typeof value === "number" && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

export function loadDeathStats(): DeathStats {
	try {
		const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Record<DeathCause, unknown>>;

		return { boulder: toCount(parsed.boulder), diamond: toCount(parsed.diamond) };
	} catch {
		return { boulder: 0, diamond: 0 };
	}
}

/** Adds one death to the persistent stats and returns the updated stats. */
export function recordDeath(cause: DeathCause): DeathStats {
	const stats = loadDeathStats();
	stats[cause] += 1;

	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
	} catch {
		// Storage can be unavailable or full: the stat is then only kept for this call.
	}

	return stats;
}
