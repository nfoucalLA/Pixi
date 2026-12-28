import { Application, extend } from "@pixi/react";
import { AnimatedSprite, Container, Graphics } from "pixi.js";
import { useEffect, useRef, useState } from "react";

import { Viewport } from "pixi-viewport";

import { GameWorld } from "./game/components/GameWorld";
import { caveLevels } from "./game/config/caveLevels";
import { loadPlayerAnimations, type PlayerAnimations } from "./game/rendering/playerAnimations";
import { DEFAULT_TIME_LIMIT_SECONDS } from "./game/config/gameRules";
import { loadTileTextures, type TileTextures } from "./game/rendering/tileTextures";
import type { GameStats } from "./game/types";

extend({ AnimatedSprite, Container, Graphics, Viewport });

interface GameAssets {
	playerAnimations: PlayerAnimations;
	tileTextures: TileTextures;
}

const level = caveLevels[0];

function formatTime(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function App() {
	const [assets, setAssets] = useState<GameAssets | null>(null);
	const [stats, setStats] = useState<GameStats>({ diamondsCollected: 0, secondsLeft: DEFAULT_TIME_LIMIT_SECONDS });
	const gameContainerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		void Promise.all([loadPlayerAnimations(), loadTileTextures()]).then(([playerAnimations, tileTextures]) =>
			setAssets({ playerAnimations, tileTextures }),
		);
	}, []);

	return (
		<main className="application">
			<header className="application-header">
				<h1>Boulder Dash Pixi</h1>

				<div className="hud">
					<span className="hud-item">
						Temps <strong>{formatTime(stats.secondsLeft)}</strong>
					</span>
					<span className="hud-item">
						Diamants{" "}
						<strong>
							{stats.diamondsCollected} / {level.diamondsRequired}
						</strong>
					</span>
				</div>
			</header>

			<div className="game-container" ref={gameContainerRef}>
				<Application
					resizeTo={gameContainerRef}
					backgroundColor={0x101510}
					antialias={false}
					resolution={window.devicePixelRatio}
					autoDensity
				>
					{assets && <GameWorld level={level} onStatsChange={setStats} {...assets} />}
				</Application>
			</div>
		</main>
	);
}
