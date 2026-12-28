import { useApplication, useTick } from "@pixi/react";
import type { AnimatedSprite, Container, Graphics, Ticker } from "pixi.js";
import type { Viewport } from "pixi-viewport";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { PIXEL_SCALE } from "@/game/config/camera";
import { CellType, isSolidCell } from "@/game/config/CellType";
import { DEFAULT_TIME_LIMIT_SECONDS, INTRO_REVEAL_EASING_POWER, INTRO_REVEAL_SECONDS } from "@/game/config/gameRules";
import { Keyboard } from "@/game/input/Keyboard";
import { PlayerAnimator } from "@/game/rendering/PlayerAnimator";
import { TileLayer } from "@/game/rendering/TileLayer";
import type { PlayerAnimations } from "@/game/rendering/playerAnimations";
import type { TileTextures } from "@/game/rendering/tileTextures";
import { CAVE_TICK_SECONDS, CaveSimulation } from "@/game/simulation/CaveSimulation";
import type { GameStats, LevelDefinition, Rectangle, Size } from "@/game/types";
import { Player } from "./Player";
import { PLAYER_DEFINITION } from "./playerDefinition";

// DEBUG: Show player hitbox for debugging purposes.
const SHOW_PLAYER_HITBOX = false;

export interface GameWorldProps {
	level: LevelDefinition;
	playerAnimations: PlayerAnimations;
	tileTextures: TileTextures;
	/** Called only when a displayed value (diamonds, whole seconds left) changes. */
	onStatsChange: (stats: GameStats) => void;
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
export function GameWorld({ level, playerAnimations, tileTextures, onStatsChange }: GameWorldProps) {
	const { app } = useApplication();

	// Screen size in CSS pixels, following the canvas (resized by the Application's `resizeTo`).
	const [screenSize, setScreenSize] = useState<Size>(() => ({ width: app.screen.width, height: app.screen.height }));
	const { width: viewportWidth, height: viewportHeight } = screenSize;
	const cameraRef = useRef<Viewport>(null);
	const tileLayerHostRef = useRef<Container>(null);
	const tileLayerRef = useRef<TileLayer | null>(null);
	const caveTickAccumulatorRef = useRef(0);
	const introElapsedRef = useRef<number | null>(null);
	const diamondsCollectedRef = useRef(0);
	const timeRemainingRef = useRef(DEFAULT_TIME_LIMIT_SECONDS);
	const reportedStatsRef = useRef<GameStats | null>(null);
	const playerSpriteRef = useRef<AnimatedSprite>(null);
	const playerHitboxGraphicsRef = useRef<Graphics>(null);

	const keyboard = useMemo(() => new Keyboard(), []);

	// Mutable copy of the level map: the cave state changes while playing.
	const simulation = useMemo(() => new CaveSimulation(level.map), [level.map]);
	const playerAnimator = useMemo(() => new PlayerAnimator(playerAnimations), [playerAnimations]);

	/*
	 * Player.state.position represents the top-left corner of the logical hitbox in world coordinates.
	 * It does not represent the Pixi sprite position.
	 */
	const player = useMemo(() => new Player({ x: 0, y: 0 }, PLAYER_DEFINITION.physics, PLAYER_DEFINITION.visual), []);

	const worldWidth = level.widthInTiles * level.tileSize;
	const worldHeight = level.heightInTiles * level.tileSize;

	const zoom = PIXEL_SCALE;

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
	 * Configure the camera: fixed pixel-art zoom, clamped to the world bounds.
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
	useLayoutEffect(() => {
		const tileLayerHost = tileLayerHostRef.current;

		if (!tileLayerHost) {
			return;
		}

		const tileLayer = new TileLayer(simulation.cells, level.tileSize, tileTextures);
		tileLayerHost.addChild(tileLayer.container);
		tileLayerRef.current = tileLayer;
		caveTickAccumulatorRef.current = 0;

		// The cave starts empty; the game loop uncovers it, then hands over to the gameplay.
		tileLayer.cover();
		introElapsedRef.current = 0;

		if (playerSpriteRef.current) {
			playerSpriteRef.current.visible = false;
		}

		return () => {
			tileLayerRef.current = null;
			tileLayer.destroy();
		};
	}, [level.tileSize, simulation, tileTextures]);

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

	const isBlocked = useCallback((column: number, row: number): boolean => isSolidCell(simulation.cells[row][column]), [simulation]);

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
		reportedStatsRef.current = null;
		publishStats();
	}, [simulation, publishStats]);

	const updateTileCell = useCallback(
		(column: number, row: number): void => {
			tileLayerRef.current?.setCell(column, row, simulation.cells[row][column]);
		},
		[simulation],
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

			if (!camera || !playerSprite) {
				return;
			}

			/*
			 * Limit very large deltas, for example after the debugger has stopped on a breakpoint.
			 */
			const deltaSeconds = Math.min(ticker.deltaMS / 1000, 0.05);

			const introElapsed = introElapsedRef.current;
			const tileLayer = tileLayerRef.current;

			if (introElapsed !== null && tileLayer) {
				const elapsed = introElapsed + deltaSeconds;
				const progress = Math.min(1, elapsed / INTRO_REVEAL_SECONDS);
				// Ease-out: many cells at first, then fewer and fewer.
				const easedProgress = 1 - (1 - progress) ** INTRO_REVEAL_EASING_POWER;
				const targetCount = Math.ceil(tileLayer.cellCount * easedProgress);

				introElapsedRef.current = tileLayer.revealCells(targetCount) ? null : elapsed;

				if (introElapsedRef.current === null) {
					playerSprite.visible = true;
				}

				// No input, timer or cave physics until the whole cave is uncovered.
				updateCamera(camera, synchronizePlayerRendering(), ticker.deltaMS);

				return;
			}

			const movementDirection = keyboard.getMovementDirection();

			player.update(movementDirection, deltaSeconds, worldSize, isBlocked);

			const { cell: playerCell } = player.state;

			const enteredDiamond = simulation.cells[playerCell.row]?.[playerCell.column] === CellType.Diamond;

			if (simulation.clearCell(playerCell.column, playerCell.row)) {
				updateTileCell(playerCell.column, playerCell.row);

				if (enteredDiamond) {
					diamondsCollectedRef.current += 1;
				}
			}

			timeRemainingRef.current = Math.max(0, timeRemainingRef.current - deltaSeconds);
			publishStats();

			caveTickAccumulatorRef.current += deltaSeconds;

			while (caveTickAccumulatorRef.current >= CAVE_TICK_SECONDS) {
				caveTickAccumulatorRef.current -= CAVE_TICK_SECONDS;
				tileLayerRef.current?.finishMotions();
				simulation.step(isOccupiedByPlayer, updateTileCell, startTileMotion);
			}

			// The cave state is one tick ahead of the display: slide the moved objects toward it.
			tileLayerRef.current?.updateMotions(caveTickAccumulatorRef.current / CAVE_TICK_SECONDS);

			/*
			 * Synchronize the Pixi representation with the updated logical state.
			 */
			const playerHitbox = synchronizePlayerRendering();

			playerAnimator.update(playerSprite, ticker, player.isRunning());

			/*
			 * Follow the logical hitbox rather than the visual sprite bounds.
			 */
			updateCamera(camera, playerHitbox, ticker.deltaMS);
		},
		[
			isBlocked,
			isOccupiedByPlayer,
			keyboard,
			player,
			playerAnimator,
			publishStats,
			simulation,
			startTileMotion,
			synchronizePlayerRendering,
			updateCamera,
			updateTileCell,
			worldSize,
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
		</pixiViewport>
	);
}
