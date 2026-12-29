import { Application, extend } from "@pixi/react";
import { sound } from "@pixi/sound";
import clsx from "clsx";
import { AnimatedSprite, Container, Graphics } from "pixi.js";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

import { Viewport } from "pixi-viewport";

import { DeathOverlay, type DeathState } from "./DeathOverlay";
import { GameHeader } from "./GameHeader";
import { CreditsScreen } from "./menu/CreditsScreen";
import { MainMenu } from "./menu/MainMenu";
import { SettingsScreen } from "./menu/SettingsScreen";
import { TitleScreen } from "./menu/TitleScreen";
import { GameWorld } from "./game/components/GameWorld";
import { MAX_ZOOM_OUT_STEPS, zoomForStep } from "./game/config/camera";
import { caveLevels } from "./game/config/caveLevels";
import { loadGameSounds, type GameSounds } from "./game/audio/gameSounds";
import { useTitleTheme } from "./game/audio/useTitleTheme";
import { loadPlayerAnimations, type PlayerAnimations } from "./game/rendering/playerAnimations";
import { BACKGROUND_COLOR, DEATH_FADE_SECONDS, DEATH_MESSAGE_SECONDS, POINTS_PER_DIAMOND, STARTING_LIVES } from "./game/config/gameRules";
import { recordDeath } from "./game/persistence/deathStats";
import { loadFogOfWar, loadMuted, loadVolume, saveFogOfWar, saveMuted, saveVolume } from "./game/persistence/settings";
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

type Screen = "title" | "menu" | "settings" | "credits" | "game";

export default function App() {
	const [assets, setAssets] = useState<GameAssets | null>(null);
	// The title screen comes first: browsers block audio until a user gesture.
	const [screen, setScreen] = useState<Screen>("title");
	const [volume, setVolume] = useState(loadVolume);
	const [muted, setMuted] = useState(loadMuted);
	const [fogOfWar, setFogOfWar] = useState(loadFogOfWar);
	const [hasGameInProgress, setHasGameInProgress] = useState(false);
	const [levelIndex, setLevelIndex] = useState(0);
	const level = caveLevels[levelIndex];
	const [stats, setStats] = useState<GameStats>({ diamondsCollected: 0, secondsLeft: level.timeLimit });
	const [progress, setProgress] = useState<PlayerProgress>({ lives: STARTING_LIVES, score: 0 });
	const [death, setDeath] = useState<DeathState | null>(null);
	// Changing the attempt remounts the cave, which restarts it from scratch.
	const [attempt, setAttempt] = useState(0);
	const [zoomOutSteps, setZoomOutSteps] = useState(0);
	const gameContainerRef = useRef<HTMLDivElement>(null);

	// The game stays mounted behind the menus once started: it is only paused.
	const isPaused = screen !== "game";
	const zoomIn = useCallback(() => setZoomOutSteps((steps) => Math.max(0, steps - 1)), []);
	const zoomOut = useCallback(() => setZoomOutSteps((steps) => Math.min(MAX_ZOOM_OUT_STEPS, steps + 1)), []);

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
		if (isPaused || !death || death.gameOver || death.fading) {
			return;
		}

		const timer = window.setTimeout(() => {
			setDeath((current) => current && { ...current, fading: true });
		}, DEATH_MESSAGE_SECONDS * 1000);

		return () => window.clearTimeout(timer);
	}, [death, isPaused]);

	const isFadingOut = death?.fading ?? false;
	const isGameOver = death?.gameOver ?? false;

	useEffect(() => {
		if (isPaused || !isFadingOut) {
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
	}, [isFadingOut, isGameOver, isPaused]);

	// Game over: Enter or Space starts a new game.
	const isWaitingForRestart = isGameOver && !isFadingOut && !isPaused;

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
		sound.volumeAll = muted ? 0 : volume;
	}, [volume, muted]);

	const toggleMute = useCallback(() => {
		setMuted(!muted);
		saveMuted(!muted);
	}, [muted]);

	const changeVolume = useCallback((next: number) => {
		setVolume(next);
		saveVolume(next);
	}, []);

	const changeFogOfWar = useCallback((enabled: boolean) => {
		setFogOfWar(enabled);
		saveFogOfWar(enabled);
	}, []);

	const startNewGame = useCallback(() => {
		setProgress({ lives: STARTING_LIVES, score: 0 });
		setLevelIndex(0);
		setDeath(null);
		setAttempt((current) => current + 1);
		setHasGameInProgress(true);
		setScreen("game");
	}, []);

	const continueGame = useCallback(() => setScreen("game"), []);

	const restartLevel = useCallback(() => {
		setDeath(null);
		setAttempt((current) => current + 1);
	}, []);

	// Title, settings and credits go back to the main menu.
	const returnToMenu = useCallback(() => setScreen("menu"), []);

	// From the game, the menu is shown over it, except when the game is over: it then cannot be continued.
	const pauseToMenu = useCallback(() => {
		if (isGameOver) {
			setHasGameInProgress(false);
			setDeath(null);
		}

		setScreen("menu");
	}, [isGameOver]);

	useEffect(() => {
		if (screen !== "game") {
			return;
		}

		const onKeyDown = (event: KeyboardEvent): void => {
			if (event.code === "Escape" && !event.repeat) {
				event.preventDefault();
				pauseToMenu();
			}
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [screen, pauseToMenu]);

	useEffect(() => {
		void Promise.all([loadPlayerAnimations(), loadGameSounds(), loadTileTextures()]).then(([playerAnimations, sounds, tileTextures]) =>
			setAssets({ playerAnimations, sounds, tileTextures }),
		);
	}, []);

	// The theme starts at the first menu (after the title screen's key press, which unlocks audio) and ends with the game.
	useTitleTheme(assets?.sounds.titleTheme, screen === "menu" || screen === "settings" || screen === "credits");

	if (screen === "title") {
		return <TitleScreen onStart={returnToMenu} />;
	}

	let menuScreen: ReactNode = null;

	if (screen === "menu") {
		menuScreen = (
			<MainMenu
				onContinue={hasGameInProgress ? continueGame : undefined}
				onNewGame={startNewGame}
				onSettings={() => setScreen("settings")}
				onCredits={() => setScreen("credits")}
			/>
		);
	}

	if (screen === "settings") {
		menuScreen = (
			<SettingsScreen
				volume={volume}
				onVolumeChange={changeVolume}
				fogOfWar={fogOfWar}
				onFogOfWarChange={changeFogOfWar}
				onBack={returnToMenu}
			/>
		);
	}

	if (screen === "credits") {
		menuScreen = <CreditsScreen onBack={returnToMenu} />;
	}

	// No game yet: the menu is a screen of its own.
	if (menuScreen && !hasGameInProgress) {
		return menuScreen;
	}

	return (
		<>
			<main className={styles.application}>
				<GameHeader
					caveTitle={level.title}
					lives={progress.lives}
					secondsLeft={stats.secondsLeft}
					diamondsCollected={stats.diamondsCollected}
					diamondsRequired={level.diamondsRequired}
					score={progress.score}
					zoomOutSteps={zoomOutSteps}
					restartDisabled={death !== null}
					onZoomIn={zoomIn}
					onZoomOut={zoomOut}
					onRestart={restartLevel}
					onMenu={pauseToMenu}
					muted={muted}
					onToggleMute={toggleMute}
				/>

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
								paused={isPaused}
								onStatsChange={setStats}
								onLevelComplete={goToNextLevel}
								onDiamondCollected={onDiamondCollected}
								onPlayerDied={onPlayerDied}
								zoom={zoomForStep(zoomOutSteps)}
								fogOfWar={fogOfWar}
								{...assets}
							/>
						)}
					</Application>

					{death && <DeathOverlay death={death} />}
				</div>
			</main>

			{menuScreen && <div className={styles.menuOverlay}>{menuScreen}</div>}
		</>
	);
}
