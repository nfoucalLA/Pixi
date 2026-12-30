import { useApplication, useTick } from "@pixi/react";
import type { AnimatedSprite, Container, Graphics, Renderer, Ticker } from "pixi.js";
import type { Viewport } from "pixi-viewport";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { INTRO_START_ZOOM } from "@/game/config/camera";
import { CellType, isSolidCell } from "@/game/config/CellType";
import {
	BACKGROUND_COLOR,
	BOULDER_PUSH_SPEED_MULTIPLIER,
	CAVE_FADE_IN_SECONDS,
	DEFAULT_TIME_LIMIT_SECONDS,
	EXIT_FLASH_COLORS,
	EXIT_FLASH_SECONDS,
	EXIT_FLASH_STEP_SECONDS,
	FOG_FADE_TILES,
	FOG_VISION_RADIUS_TILES,
	INTRO_REVEAL_EASING_POWER,
	INTRO_REVEAL_SECONDS,
} from "@/game/config/gameRules";
import type { GameSounds } from "@/game/audio/gameSounds";
import { GamepadInput } from "@/game/input/GamepadInput";
import { Keyboard } from "@/game/input/Keyboard";
import type { ControlScheme } from "@/game/persistence/settings";
import { FogOfWar } from "@/game/rendering/FogOfWar";
import { PlayerAnimator, type PlayerActivity } from "@/game/rendering/PlayerAnimator";
import { TileLayer } from "@/game/rendering/TileLayer";
import type { PlayerAnimations } from "@/game/rendering/playerAnimations";
import { applyLevelColors, type TileTextures } from "@/game/rendering/tileTextures";
import { CAVE_TICK_SECONDS, CaveSimulation } from "@/game/simulation/CaveSimulation";
import { BoulderPusher } from "@/game/simulation/BoulderPusher";
import type { CaveResult, DeathCause, GameStats, LevelDefinition, Rectangle, Size } from "@/game/types";
import { Player, type GridCell } from "./Player";
import { PLAYER_DEFINITION } from "./playerDefinition";

// DEBUG: Show player hitbox for debugging purposes.
const SHOW_PLAYER_HITBOX = false;

const FOOTSTEP_VOLUME = 0.25;
const DIAMOND_PICKUP_VOLUME = 0.5;
const CAVE_UNCOVER_VOLUME = 0.5;

function setBackgroundColor(renderer: Renderer, color: number): void {
	renderer.background.color = color;
}

export interface GameWorldProps {
	level: LevelDefinition;
	playerAnimations: PlayerAnimations;
	sounds: GameSounds;
	tileTextures: TileTextures;
	/** Called only when a displayed value (diamonds, whole seconds left) changes. */
	onStatsChange: (stats: GameStats) => void;
	/** Called once, when the player enters the opened exit. */
	onLevelComplete: (result: CaveResult) => void;
	/** Called each time the player collects a diamond. */
	onDiamondCollected: () => void;
	/** Called once, when the player is crushed. The game loop is stopped. */
	onPlayerDied: (cause: DeathCause) => void;
	/** Screen pixels per world pixel. */
	zoom: number;
	/** Hides the cave beyond the player's vision, and reveals it as the player explores. */
	fogOfWar: boolean;
	/** Input device driving the player. */
	controlScheme: ControlScheme;
	/** Stops the game loop (and the intro sound) while a menu is shown over the game. */
	paused: boolean;
}

/** @pixi/react can render children before `app.init()` has resolved, when the Application re-renders during init. */
export function GameWorld(props: GameWorldProps) {
	const { isInitialised } = useApplication();

	return isInitialised ? <GameWorldScene {...props} /> : null;
}

/**
 * Game world component.
 *
 * React owns the lifecycle of the world, while the Player instance is the
 * source of truth for the logical player position.
 *
 * Pixi objects are updated from the logical state and are used only
 * for rendering.
 */
function GameWorldScene({
	level,
	playerAnimations,
	sounds,
	tileTextures,
	onStatsChange,
	onLevelComplete,
	onDiamondCollected,
	onPlayerDied,
	zoom,
	fogOfWar,
	controlScheme,
	paused,
}: GameWorldProps) {
	const { app } = useApplication();

	// Screen size in CSS pixels, following the canvas (resized by the Application's `resizeTo`).
	const [screenSize, setScreenSize] = useState<Size>(() => ({ width: app.screen.width, height: app.screen.height }));
	const { width: viewportWidth, height: viewportHeight } = screenSize;
	const cameraRef = useRef<Viewport>(null);
	const tileLayerHostRef = useRef<Container>(null);
	const fogHostRef = useRef<Container>(null);
	const fogRef = useRef<FogOfWar | null>(null);
	const tileLayerRef = useRef<TileLayer | null>(null);
	const caveTickAccumulatorRef = useRef(0);
	const introElapsedRef = useRef<number | null>(null);
	const exitOpenRef = useRef(false);
	const flashElapsedRef = useRef<number | null>(null);
	const levelCompleteRef = useRef(false);
	const playerDeadRef = useRef(false);
	const diamondsCollectedRef = useRef(0);
	const timeRemainingRef = useRef(level.timeLimit);
	// Play time since the intro ended, unlike the countdown it is not clamped at zero.
	const elapsedSecondsRef = useRef(0);
	const exitUnlockedSecondsRef = useRef(0);
	const reportedStatsRef = useRef<GameStats | null>(null);
	const playerSpriteRef = useRef<AnimatedSprite>(null);
	const playerHitboxGraphicsRef = useRef<Graphics>(null);
	// Set when the player enters a dirt cell, cleared when it enters any other cell.
	const isDiggingRef = useRef(false);
	const lastPlayerCellRef = useRef<GridCell>({ column: -1, row: -1 });

	const keyboard = useMemo(() => new Keyboard(), []);
	const gamepad = useMemo(() => new GamepadInput(), []);
	const input = controlScheme === "gamepad" ? gamepad : keyboard;

	const boulderPusher = useMemo(() => new BoulderPusher(), []);

	// Mutable copy of the level map: the cave state changes while playing.
	const simulation = useMemo(() => new CaveSimulation(level.map), [level.map]);

	// Kept here so that toggling the fog of war off and on does not forget what was explored.
	const exploredCells = useMemo(
		() => new Float32Array(level.widthInTiles * level.heightInTiles),
		[level.widthInTiles, level.heightInTiles],
	);
	const playerAnimator = useMemo(
		() => new PlayerAnimator(playerAnimations, () => void sounds.footstep.play({ volume: FOOTSTEP_VOLUME })),
		[playerAnimations, sounds.footstep],
	);

	/*
	 * Player.state.position represents the top-left corner of the logical hitbox in world coordinates.
	 * It does not represent the Pixi sprite position.
	 */
	const player = useMemo(() => new Player({ x: 0, y: 0 }, PLAYER_DEFINITION.physics, PLAYER_DEFINITION.visual), []);

	const worldWidth = level.widthInTiles * level.tileSize;
	const worldHeight = level.heightInTiles * level.tileSize;

	const worldSize = useMemo<Size>(
		() => ({
			width: worldWidth,
			height: worldHeight,
		}),
		[worldWidth, worldHeight],
	);

	/**
	 * Synchronizes the Pixi display objects with the logical player state.
	 * This function does not update the simulation.
	 */
	const synchronizePlayerRendering = useCallback((): Rectangle => {
		const playerSprite = playerSpriteRef.current;
		const playerHitboxGraphics = playerHitboxGraphicsRef.current;
		const spritePosition = player.getSpritePosition();
		const playerHitbox = player.getHitbox();

		if (playerSprite) {
			playerSprite.x = spritePosition.x;
			playerSprite.y = spritePosition.y;

			// The art faces right; mirror around the anchor when facing left.
			playerSprite.scale.x = player.state.facing;
		}

		if (playerHitboxGraphics) {
			playerHitboxGraphics.x = playerHitbox.x;
			playerHitboxGraphics.y = playerHitbox.y;
		}

		return playerHitbox;
	}, [player]);

	/**
	 * Centers the camera on the logical player hitbox. The clamp plugin keeps it inside the world.
	 */
	const updateCamera = useCallback(
		(camera: Viewport, playerHitbox: Rectangle, elapsedMS: number): void => {
			camera.moveCenter(playerHitbox.x + playerHitbox.width / 2, playerHitbox.y + playerHitbox.height / 2);

			// The viewport is driven manually (noTicker) so the clamp is applied before this frame is rendered.
			camera.update(elapsedMS);

			// Snap to the device pixel grid to avoid shimmering on nearest-filtered pixel-art.
			const resolution = app.renderer.resolution;
			camera.x = Math.round(camera.x * resolution) / resolution;
			camera.y = Math.round(camera.y * resolution) / resolution;
		},
		[app],
	);

	/*
	 * Configure the camera: zoom set by the player, clamped to the world bounds.
	 * No drag/wheel/pinch plugins are enabled, the camera only follows the player.
	 */
	useLayoutEffect(() => {
		const camera = cameraRef.current;

		if (!camera) {
			return;
		}

		camera.resize(viewportWidth, viewportHeight, worldWidth, worldHeight);
		camera.setZoom(zoom);
		camera.clamp({ direction: "all", underflow: "center" });

		return () => {
			camera.plugins.remove("clamp");
		};
	}, [viewportHeight, viewportWidth, worldHeight, worldWidth, zoom]);

	useEffect(() => {
		const onResize = (): void => setScreenSize({ width: app.screen.width, height: app.screen.height });

		onResize();
		app.renderer.on("resize", onResize);

		return () => {
			app.renderer.off("resize", onResize);
		};
	}, [app]);

	useEffect(() => {
		return () => {
			app.renderer.background.color = BACKGROUND_COLOR;
		};
	}, [app]);

	/*
	 * Attach keyboard inputs.
	 */
	useEffect(() => {
		keyboard.attach();

		return () => {
			keyboard.detach();
		};
	}, [keyboard]);

	/*
	 * Reset the logical player state when the level or its spawn position changes.
	 * The level spawn position is the cell the player starts on.
	 */
	useLayoutEffect(() => {
		player.reset({ column: level.playerStart.column, row: level.playerStart.row }, level.tileSize);
		isDiggingRef.current = false;
		lastPlayerCellRef.current = { column: level.playerStart.column, row: level.playerStart.row };

		const playerHitbox = synchronizePlayerRendering();

		if (playerSpriteRef.current) {
			playerAnimator.reset(playerSpriteRef.current);
		}

		const camera = cameraRef.current;

		if (camera) {
			updateCamera(camera, playerHitbox, 0);
		}
	}, [
		level.id,
		level.playerStart.column,
		level.playerStart.row,
		level.tileSize,
		player,
		playerAnimator,
		synchronizePlayerRendering,
		updateCamera,
	]);

	/*
	 * Build the tile layer from the cave state.
	 */
	const { caveUncover } = sounds;

	useLayoutEffect(() => {
		const tileLayerHost = tileLayerHostRef.current;

		if (!tileLayerHost) {
			return;
		}

		const tileLayer = new TileLayer(simulation.cells, level.tileSize, applyLevelColors(tileTextures, level), level.dirtColor);
		tileLayerHost.addChild(tileLayer.container);
		tileLayerRef.current = tileLayer;
		caveTickAccumulatorRef.current = 0;

		// The cave starts empty; the game loop uncovers it, then hands over to the gameplay.
		tileLayer.cover();
		introElapsedRef.current = 0;
		void caveUncover.play({ loop: true, volume: CAVE_UNCOVER_VOLUME });

		if (playerSpriteRef.current) {
			playerSpriteRef.current.visible = false;
		}

		return () => {
			caveUncover.stop();
			tileLayerRef.current = null;
			tileLayer.destroy();
		};
	}, [level, simulation, tileTextures, caveUncover]);

	// The uncover sound loops during the intro: it is paused with the game.
	useEffect(() => {
		if (!paused || introElapsedRef.current === null) {
			return;
		}

		caveUncover.pause();

		return () => {
			caveUncover.resume();
		};
	}, [paused, caveUncover]);

	// The fog is drawn above the tiles and the player: it is the last child of the camera.
	useLayoutEffect(() => {
		const fogHost = fogHostRef.current;

		if (!fogOfWar || !fogHost) {
			return;
		}

		const fog = new FogOfWar({
			columns: level.widthInTiles,
			rows: level.heightInTiles,
			tileSize: level.tileSize,
			visionRadiusTiles: FOG_VISION_RADIUS_TILES,
			fadeTiles: FOG_FADE_TILES,
			explored: exploredCells,
		});
		fogHost.addChild(fog.sprite);
		fogRef.current = fog;

		const hitbox = player.getHitbox();
		fog.update(hitbox.x + hitbox.width / 2, hitbox.y + hitbox.height / 2);

		return () => {
			fogRef.current = null;
			fog.destroy();
		};
	}, [fogOfWar, level, player, exploredCells]);

	/**
	 * Draws the player hitbox around the local Graphics origin.
	 * The Graphics world position is synchronized with the logical hitbox position during the game loop.
	 */
	const drawPlayerHitbox = useCallback(
		(graphics: Graphics): void => {
			graphics.clear();

			const hitboxSize = player.physics.hitboxSize;

			graphics.rect(0, 0, hitboxSize.width, hitboxSize.height).stroke({
				color: 0xff3b30,
				width: 1,
				alignment: 1,
				alpha: 0.9,
			});
		},
		[player],
	);

	/**
	 * Whether the player's hitbox, or the cell it is moving toward, covers the given cell.
	 * Falling objects must not enter these cells.
	 */
	const isOccupiedByPlayer = useCallback(
		(column: number, row: number): boolean => {
			const { cell } = player.state;

			if (cell.column === column && cell.row === row) {
				return true;
			}

			const hitbox = player.getHitbox();
			const { tileSize } = level;

			return (
				hitbox.x < (column + 1) * tileSize &&
				hitbox.x + hitbox.width > column * tileSize &&
				hitbox.y < (row + 1) * tileSize &&
				hitbox.y + hitbox.height > row * tileSize
			);
		},
		[level, player],
	);

	/** Whether the cell is the one the player stands on or is entering. */
	const isPlayerCell = useCallback(
		(column: number, row: number): boolean => player.state.cell.column === column && player.state.cell.row === row,
		[player],
	);

	const publishStats = useCallback((): void => {
		const stats: GameStats = {
			diamondsCollected: diamondsCollectedRef.current,
			secondsLeft: Math.ceil(timeRemainingRef.current),
		};
		const reported = reportedStatsRef.current;

		if (reported?.diamondsCollected === stats.diamondsCollected && reported.secondsLeft === stats.secondsLeft) {
			return;
		}

		reportedStatsRef.current = stats;
		onStatsChange(stats);
	}, [onStatsChange]);

	// A new cave state restarts the counters.
	useLayoutEffect(() => {
		diamondsCollectedRef.current = 0;
		timeRemainingRef.current = DEFAULT_TIME_LIMIT_SECONDS;
		elapsedSecondsRef.current = 0;
		reportedStatsRef.current = null;
		publishStats();
	}, [simulation, publishStats]);

	const updateTileCell = useCallback(
		(column: number, row: number): void => {
			tileLayerRef.current?.setCell(column, row, simulation.cells[row][column]);
		},
		[simulation],
	);

	/** Whether the player cannot enter the cell. Entering a boulder cell horizontally pushes the boulder. */
	const isBlocked = useCallback(
		(column: number, row: number): boolean => {
			const cell = simulation.cells[row][column];

			if (cell === CellType.Boulder) {
				const { cell: playerCell } = player.state;
				const direction = column - playerCell.column;

				if (row !== playerCell.row || !simulation.canPushBoulder(column, row, direction)) {
					return true;
				}

				if (!boulderPusher.attempt(direction)) {
					return true;
				}

				simulation.pushBoulder(column, row, direction);
				updateTileCell(column, row);
				updateTileCell(column + direction, row);
				tileLayerRef.current?.startPush(column, row, direction);

				return false;
			}

			return isSolidCell(cell);
		},
		[boulderPusher, player, simulation, updateTileCell],
	);

	const startTileMotion = useCallback((fromColumn: number, fromRow: number, toColumn: number, toRow: number): void => {
		tileLayerRef.current?.startMotion(fromColumn, fromRow, toColumn, toRow);
	}, []);

	/**
	 * Main game loop.
	 *
	 * The update order is:
	 *
	 * 1. Read inputs.
	 * 2. Update the logical player state.
	 * 3. Dig the cell the player enters and advance the cave physics.
	 * 4. Synchronize the Pixi rendering.
	 * 5. Update the camera.
	 */
	const gameLoop = useCallback(
		(ticker: Ticker): void => {
			const camera = cameraRef.current;
			const playerSprite = playerSpriteRef.current;

			if (!camera || !playerSprite || paused || levelCompleteRef.current || playerDeadRef.current) {
				return;
			}

			/*
			 * Limit very large deltas, for example after the debugger has stopped on a breakpoint.
			 */
			const deltaSeconds = Math.min(ticker.deltaMS / 1000, 0.05);

			const introElapsed = introElapsedRef.current;
			const tileLayer = tileLayerRef.current;

			tileLayer?.updateDiamonds(deltaSeconds);

			if (introElapsed !== null && tileLayer) {
				const elapsed = introElapsed + deltaSeconds;
				const progress = Math.min(1, elapsed / INTRO_REVEAL_SECONDS);
				// Ease-out: many cells at first, then fewer and fewer.
				const easedProgress = 1 - (1 - progress) ** INTRO_REVEAL_EASING_POWER;
				const targetCount = Math.ceil(tileLayer.cellCount * easedProgress);

				introElapsedRef.current = tileLayer.revealCells(targetCount) ? null : elapsed;
				camera.alpha = Math.min(1, elapsed / CAVE_FADE_IN_SECONDS);

				// Zoom in on the player while the cave is revealed (ease-out).
				const zoomProgress = 1 - (1 - progress) ** 2;
				camera.setZoom(INTRO_START_ZOOM + (zoom - INTRO_START_ZOOM) * zoomProgress);

				if (introElapsedRef.current === null) {
					sounds.caveUncover.stop();
					playerSprite.visible = true;
				}

				// No input, timer or cave physics until the whole cave is uncovered.
				const introHitbox = synchronizePlayerRendering();

				fogRef.current?.update(introHitbox.x + introHitbox.width / 2, introHitbox.y + introHitbox.height / 2);
				updateCamera(camera, introHitbox, ticker.deltaMS);

				return;
			}

			const movementDirection = input.getMovementDirection();

			boulderPusher.beginFrame(deltaSeconds);

			// While pushing, the player keeps moving at reduced speed as long as a boulder is ahead of its target cell.
			const { cell: targetCell } = player.state;
			const isPushingBoulder =
				boulderPusher.isPushing &&
				movementDirection.x !== 0 &&
				simulation.cells[targetCell.row]?.[targetCell.column + movementDirection.x] === CellType.Boulder;

			player.update(movementDirection, deltaSeconds, worldSize, isBlocked, isPushingBoulder ? BOULDER_PUSH_SPEED_MULTIPLIER : 1);
			boulderPusher.endFrame(movementDirection.x, player.state.velocity.x !== 0 || player.state.velocity.y !== 0);

			const { cell: playerCell } = player.state;

			const enteredCellType = simulation.cells[playerCell.row]?.[playerCell.column];
			const enteredDiamond = enteredCellType === CellType.Diamond;

			const lastPlayerCell = lastPlayerCellRef.current;

			if (lastPlayerCell.column !== playerCell.column || lastPlayerCell.row !== playerCell.row) {
				lastPlayerCell.column = playerCell.column;
				lastPlayerCell.row = playerCell.row;
				isDiggingRef.current = enteredCellType === CellType.Dirt;
			}

			if (simulation.clearCell(playerCell.column, playerCell.row)) {
				updateTileCell(playerCell.column, playerCell.row);

				if (enteredDiamond) {
					diamondsCollectedRef.current += 1;
					onDiamondCollected();
					void sounds.diamondPickup.play({ volume: DIAMOND_PICKUP_VOLUME });
				}
			}

			timeRemainingRef.current = Math.max(0, timeRemainingRef.current - deltaSeconds);
			elapsedSecondsRef.current += deltaSeconds;
			publishStats();

			if (!exitOpenRef.current && diamondsCollectedRef.current >= level.diamondsRequired) {
				exitOpenRef.current = true;
				exitUnlockedSecondsRef.current = elapsedSecondsRef.current;
				flashElapsedRef.current = 0;
				tileLayerRef.current?.openExit();
			}

			if (flashElapsedRef.current !== null) {
				const elapsed = flashElapsedRef.current + deltaSeconds;
				const isFlashing = elapsed < EXIT_FLASH_SECONDS;
				const colorIndex = Math.floor(elapsed / EXIT_FLASH_STEP_SECONDS) % EXIT_FLASH_COLORS.length;

				setBackgroundColor(app.renderer, isFlashing ? EXIT_FLASH_COLORS[colorIndex] : BACKGROUND_COLOR);
				flashElapsedRef.current = isFlashing ? elapsed : null;
			}

			tileLayerRef.current?.updateExitBlink(deltaSeconds);

			if (exitOpenRef.current && simulation.cells[playerCell.row]?.[playerCell.column] === CellType.Exit) {
				levelCompleteRef.current = true;
				onLevelComplete({
					diamondsCollected: diamondsCollectedRef.current,
					exitUnlockedSeconds: exitUnlockedSecondsRef.current,
					completionSeconds: elapsedSecondsRef.current,
				});

				return;
			}

			caveTickAccumulatorRef.current += deltaSeconds;

			while (caveTickAccumulatorRef.current >= CAVE_TICK_SECONDS) {
				caveTickAccumulatorRef.current -= CAVE_TICK_SECONDS;
				tileLayerRef.current?.finishMotions();
				const crushCause = simulation.step(isOccupiedByPlayer, updateTileCell, startTileMotion, isPlayerCell);

				if (crushCause) {
					playerDeadRef.current = true;
					onPlayerDied(crushCause);

					return;
				}
			}

			// The cave state is one tick ahead of the display: slide the moved objects toward it.
			tileLayerRef.current?.updateMotions(caveTickAccumulatorRef.current / CAVE_TICK_SECONDS);

			/*
			 * Synchronize the Pixi representation with the updated logical state.
			 */
			const playerHitbox = synchronizePlayerRendering();

			fogRef.current?.update(playerHitbox.x + playerHitbox.width / 2, playerHitbox.y + playerHitbox.height / 2);
			tileLayerRef.current?.updatePush(playerHitbox.x + playerHitbox.width / 2);

			// The dig animation lasts while sliding into the dug cell; pushing against an obstacle is a run.
			const isSliding = player.state.velocity.x !== 0 || player.state.velocity.y !== 0;
			const playerActivity: PlayerActivity = isDiggingRef.current && isSliding ? "dig" : player.isRunning() ? "run" : "idle";

			playerAnimator.update(playerSprite, ticker, playerActivity);

			/*
			 * Follow the logical hitbox rather than the visual sprite bounds.
			 */
			updateCamera(camera, playerHitbox, ticker.deltaMS);
		},
		[
			app,
			boulderPusher,
			isBlocked,
			isOccupiedByPlayer,
			input,
			isPlayerCell,
			level.diamondsRequired,
			onLevelComplete,
			onDiamondCollected,
			onPlayerDied,
			paused,
			player,
			playerAnimator,
			publishStats,
			simulation,
			sounds.caveUncover,
			sounds.diamondPickup,
			startTileMotion,
			synchronizePlayerRendering,
			updateCamera,
			updateTileCell,
			worldSize,
			zoom,
		],
	);

	// Game loop ticker subscription.
	useTick(gameLoop);

	return (
		<pixiViewport
			ref={cameraRef}
			events={app.renderer.events}
			screenWidth={viewportWidth}
			screenHeight={viewportHeight}
			worldWidth={worldWidth}
			worldHeight={worldHeight}
			noTicker
		>
			<pixiContainer ref={tileLayerHostRef} />

			{/* Main player visual representation. Advanced manually from the game loop (autoUpdate=false). */}
			<pixiAnimatedSprite ref={playerSpriteRef} textures={playerAnimations.idle} anchor={player.getAnchor()} autoUpdate={false} />

			{/* Temporary hitbox debug display */}
			{SHOW_PLAYER_HITBOX && <pixiGraphics ref={playerHitboxGraphicsRef} draw={drawPlayerHitbox} />}

			<pixiContainer ref={fogHostRef} />
		</pixiViewport>
	);
}
