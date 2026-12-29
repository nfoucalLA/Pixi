import clsx from "clsx";

import { DEATH_FADE_SECONDS } from "@/game/config/gameRules";
import type { DeathCause } from "@/game/types";

import styles from "./DeathOverlay.module.css";

export interface DeathState {
	readonly cause: DeathCause;
	/** Total deaths from this cause, including this one. */
	readonly total: number;
	readonly gameOver: boolean;
	readonly fading: boolean;
}

const CAUSE_LABELS: Record<DeathCause, string> = {
	boulder: "Écrasé par un rocher",
	diamond: "Écrasé par un diamant",
};

export function DeathOverlay({ death }: { death: DeathState }) {
	return (
		<div className={clsx(styles.overlay, death.fading && styles.fading)} style={{ transitionDuration: `${DEATH_FADE_SECONDS}s` }}>
			<div className={styles.banner}>
				<p className={styles.title}>{death.gameOver ? "Game Over" : "Mort"}</p>
				<p className={styles.cause}>
					{CAUSE_LABELS[death.cause]} · {death.total} au total
				</p>
				{death.gameOver && <p className={clsx(styles.cause, styles.restart)}>Appuyez sur Entrée pour rejouer</p>}
			</div>
		</div>
	);
}
