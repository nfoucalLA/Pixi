import type { Sound } from "@pixi/sound";
import { useEffect } from "react";

import { TITLE_THEME_REPLAY_DELAY_SECONDS } from "@/game/config/gameRules";

const TITLE_THEME_VOLUME = 0.6;

/** Plays the title theme in a loop, with a pause between two plays, while `active`. */
export function useTitleTheme(theme: Sound | undefined, active: boolean): void {
	useEffect(() => {
		if (!theme || !active) {
			return;
		}

		let cancelled = false;
		let timer: number | undefined;

		const play = (): void => {
			void theme.play({
				volume: TITLE_THEME_VOLUME,
				complete: () => {
					if (!cancelled) {
						timer = window.setTimeout(play, TITLE_THEME_REPLAY_DELAY_SECONDS * 1000);
					}
				},
			});
		};

		play();

		return () => {
			cancelled = true;
			window.clearTimeout(timer);
			theme.stop();
		};
	}, [theme, active]);
}
