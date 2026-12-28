import { Application, extend } from "@pixi/react";
import { AnimatedSprite, Container, Graphics } from "pixi.js";
import { useEffect, useState } from "react";

import { GameWorld } from "./game/components/GameWorld";
import { level01 } from "./game/config/level";
import { loadPlayerAnimations, type PlayerAnimations } from "./game/rendering/playerAnimations";

extend({ AnimatedSprite, Container, Graphics });

const VIEWPORT_WIDTH = 960;
const VIEWPORT_HEIGHT = 540;

export default function App() {
	const [playerAnimations, setPlayerAnimations] = useState<PlayerAnimations | null>(null);

	useEffect(() => {
		void loadPlayerAnimations().then(setPlayerAnimations);
	}, []);

	return (
		<main className="application">
			<h1>Boulder Dash Pixi</h1>

			<div className="game-container">
				<Application
					width={VIEWPORT_WIDTH}
					height={VIEWPORT_HEIGHT}
					backgroundColor={0x101510}
					antialias={false}
					resolution={window.devicePixelRatio}
					autoDensity
				>
					{playerAnimations && (
						<GameWorld
							level={level01}
							playerAnimations={playerAnimations}
							viewportWidth={VIEWPORT_WIDTH}
							viewportHeight={VIEWPORT_HEIGHT}
						/>
					)}
				</Application>
			</div>
		</main>
	);
}
