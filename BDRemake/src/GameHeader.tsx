import type { MouseEvent } from "react";

import { MAX_ZOOM_OUT_STEPS, PIXEL_SCALE, zoomForStep } from "./game/config/camera";
import { Logo } from "./Logo";

import styles from "./GameHeader.module.css";

interface GameHeaderProps {
	caveTitle: string;
	lives: number;
	secondsLeft: number;
	diamondsCollected: number;
	diamondsRequired: number;
	score: number;
	/** Number of zoom steps below the maximum zoom. */
	zoomOutSteps: number;
	restartDisabled: boolean;
	onZoomIn: () => void;
	onZoomOut: () => void;
	onRestart: () => void;
	onMenu: () => void;
}

function formatTime(totalSeconds: number): string {
	const minutes = Math.floor(totalSeconds / 60);
	const seconds = totalSeconds % 60;

	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

/** Drops the button focus so that Space / Enter during the game do not trigger it again. */
function blurAfter(action: () => void) {
	return (event: MouseEvent<HTMLButtonElement>): void => {
		event.currentTarget.blur();
		action();
	};
}

function Stat({ label, value }: { label: string; value: string | number }) {
	return (
		<div className={styles.stat}>
			<span className={styles.label}>{label}</span>
			<span className={styles.value}>{value}</span>
		</div>
	);
}

export function GameHeader({
	caveTitle,
	lives,
	secondsLeft,
	diamondsCollected,
	diamondsRequired,
	score,
	zoomOutSteps,
	restartDisabled,
	onZoomIn,
	onZoomOut,
	onRestart,
	onMenu,
}: GameHeaderProps) {
	return (
		<header className={styles.header}>
			<Logo size="small" />

			<div className={styles.stats}>
				<Stat label="Cave" value={caveTitle} />
				<Stat label="Vies" value={lives} />
				<Stat label="Temps" value={formatTime(secondsLeft)} />
				<Stat label="Diamants" value={`${diamondsCollected} / ${diamondsRequired}`} />
				<Stat label="Points" value={score} />
			</div>

			<div className={styles.actions}>
				<div className={styles.zoom}>
					<button
						type="button"
						className={styles.button}
						aria-label="Dézoomer"
						disabled={zoomOutSteps >= MAX_ZOOM_OUT_STEPS}
						onClick={blurAfter(onZoomOut)}
					>
						-
					</button>
					<span className={styles.zoomValue}>{Math.round((zoomForStep(zoomOutSteps) / PIXEL_SCALE) * 100)}%</span>
					<button type="button" className={styles.button} aria-label="Zoomer" disabled={zoomOutSteps <= 0} onClick={blurAfter(onZoomIn)}>
						+
					</button>
				</div>
				<button type="button" className={styles.button} disabled={restartDisabled} onClick={blurAfter(onRestart)}>
					Recommencer
				</button>
				<button type="button" className={styles.button} onClick={blurAfter(onMenu)}>
					Menu
				</button>
			</div>
		</header>
	);
}
