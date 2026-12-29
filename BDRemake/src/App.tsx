import { Application, extend } from "@pixi/react";
import clsx from "clsx";
import { AnimatedSprite, Container, Graphics } from "pixi.js";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { Viewport } from "pixi-viewport";

import { DeathOverlay, type DeathState } from "./DeathOverlay";
import { GameWorld } from "./game/components/GameWorld";
import { caveLevels } from "./game/config/caveLevels";
import { loadGameSounds, type GameSounds } from "./game/audio/gameSounds";
import { loadPlayerAnimations, type PlayerAnimations } from "./game/rendering/playerAnimations";
import { BACKGROUND_COLOR, DEATH_FADE_SECONDS, DEATH_MESSAGE_SECONDS, POINTS_PER_DIAMOND, STARTING_LIVES } from "./game/config/gameRules";
import { recordDeath } from "./game/persistence/deathStats";
import { addScore } from "./game/simulation/scoring";
import { loadTileTextures, type TileTextures } from "./game/rendering/tileTextures";
import type { DeathCause, GameStats, PlayerProgress } from "./game/types";

import styles from "./App.module.css";

extend({ AnimatedSprite, Container, Graphics, Viewport });

interface GameAssets {
	playerAnimations: PlayerAnimations;
	sounds: GameSounds;
	tileTextures: TileTextures;
}

function formatTime(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function App() {
	const [assets, setAssets] = useState<GameAssets | null>(null);
	const [levelIndex, setLevelIndex] = useState(0);
	const level = caveLevels[levelIndex];
	const [stats, setStats] = useState<GameStats>({ diamondsCollected: 0, secondsLeft: level.timeLimit });
	const [progress, setProgress] = useState<PlayerProgress>({ lives: STARTING_LIVES, score: 0 });
	const [death, setDeath] = useState<DeathState | null>(null);
	// Changing the attempt remounts the cave, which restarts it from scratch.
	const [attempt, setAttempt] = useState(0);
	const gameContainerRef = useRef<HTMLDivElement>(null);

	const goToNextLevel = useCallback(() => setLevelIndex((index) => (index + 1) % caveLevels.length), []);
	const onDiamondCollected = useCallback(() => setProgress((current) => addScore(current, POINTS_PER_DIAMOND)), []);

	const onPlayerDied = useCallback(
		(cause: DeathCause) => {
			const gameOver = progress.lives === 0;

			if (!gameOver) {
				setProgress((current) => ({ ...current, lives: current.lives - 1 }));
			}

			setDeath({ cause, total: recordDeath(cause)[cause], gameOver, fading: false });
		},
		[progress.lives],
	);

	// After a death, the banner stays a moment, then fades out; the cave restarts once it is gone.
	useEffect(() => {
		if (!death || death.gameOver || death.fading) {
			return;
		}

		const timer = window.setTimeout(() => {
			setDeath((current) => current && { ...current, fading: true });
		}, DEATH_MESSAGE_SECONDS * 1000);

		return () => window.clearTimeout(timer);
	}, [death]);

	const isFadingOut = death?.fading ?? false;
	const isGameOver = death?.gameOver ?? false;

	useEffect(() => {
		if (!isFadingOut) {
			return;
		}

		const timer = window.setTimeout(() => {
			if (isGameOver) {
				setProgress({ lives: STARTING_LIVES, score: 0 });
				setLevelIndex(0);
			}

			setAttempt((current) => current + 1);
			setDeath(null);
		}, DEATH_FADE_SECONDS * 1000);

		return () => window.clearTimeout(timer);
	}, [isFadingOut, isGameOver]);

	// Game over: Enter or Space starts a new game.
	const isWaitingForRestart = isGameOver && !isFadingOut;

	useEffect(() => {
		if (!isWaitingForRestart) {
			return;
		}

		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.code !== "Enter" && event.code !== "Space") {
				return;
			}

			event.preventDefault();
			setDeath((current) => current && { ...current, fading: true });
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isWaitingForRestart]);

	useEffect(() => {
		void Promise.all([loadPlayerAnimations(), loadGameSounds(), loadTileTextures()]).then(([playerAnimations, sounds, tileTextures]) =>
			setAssets({ playerAnimations, sounds, tileTextures }),
		);
	}, []);

	return (
		<main className={styles.application}>
			<header className={styles.header}>
				<div>
					<h1 className={styles.title}>BROulder Dash</h1>
					<p className={styles.caveName}>{level.title}</p>
				</div>

				<div className={styles.hud}>
					<span className={styles.hudItem}>
						Vies <strong>{progress.lives}</strong>
					</span>
					<span className={styles.hudItem}>
						Temps <strong>{formatTime(stats.secondsLeft)}</strong>
					</span>
					<span className={styles.hudItem}>
						Diamants{" "}
						<strong>
							{stats.diamondsCollected} / {level.diamondsRequired}
						</strong>
					</span>
				</div>

				<span className={clsx(styles.hudItem, styles.hudScore)}>
					Points <strong>{progress.score}</strong>
				</span>
			</header>

			<div
				className={clsx(styles.gameContainer, isFadingOut && styles.fading)}
				style={{ "--fade-duration": `${DEATH_FADE_SECONDS}s` } as CSSProperties}
				ref={gameContainerRef}
			>
				<Application
					resizeTo={gameContainerRef}
					backgroundColor={BACKGROUND_COLOR}
					antialias={false}
					resolution={window.devicePixelRatio}
					autoDensity
				>
					{assets && (
						<GameWorld
							key={`${level.id}:${attempt}`}
							level={level}
							onStatsChange={setStats}
							onLevelComplete={goToNextLevel}
							onDiamondCollected={onDiamondCollected}
							onPlayerDied={onPlayerDied}
							{...assets}
						/>
					)}
				</Application>

				{death && <DeathOverlay death={death} />}
			</div>
		</main>
	);
}
