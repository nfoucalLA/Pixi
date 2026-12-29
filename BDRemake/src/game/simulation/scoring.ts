import { POINTS_PER_EXTRA_LIFE } from "@/game/config/gameRules";
import type { PlayerProgress } from "@/game/types";

/** Adds points, and one life each time the score crosses a multiple of `POINTS_PER_EXTRA_LIFE`. */
export function addScore(progress: PlayerProgress, points: number): PlayerProgress {
	const score = progress.score + points;
	const extraLives = Math.floor(score / POINTS_PER_EXTRA_LIFE) - Math.floor(progress.score / POINTS_PER_EXTRA_LIFE);

	return { score, lives: progress.lives + extraLives };
}
