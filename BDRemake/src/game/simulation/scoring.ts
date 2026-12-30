import { POINTS_PER_DIAMOND, POINTS_PER_EXTRA_LIFE } from "@/game/config/gameRules";
import type { PlayerProgress } from "@/game/types";

/** Points earned in one cave. */
export function caveScore(diamondsCollected: number): number {
	return diamondsCollected * POINTS_PER_DIAMOND;
}

/** Adds points, and one life each time the score crosses a multiple of `POINTS_PER_EXTRA_LIFE`. */
export function addScore(progress: PlayerProgress, points: number): PlayerProgress {
	const score = progress.score + points;
	const extraLives = Math.floor(score / POINTS_PER_EXTRA_LIFE) - Math.floor(progress.score / POINTS_PER_EXTRA_LIFE);

	return { score, lives: progress.lives + extraLives };
}
