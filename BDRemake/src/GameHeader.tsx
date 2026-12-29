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
	muted: boolean;
	onToggleMute: () => void;
}

function SoundIcon({ muted }: { muted: boolean }) {
	return (
		<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
			<polygon points="1,6 4,6 8,2.5 8,13.5 4,10 1,10" fill="currentColor" stroke="none" />
			{muted ? (
				<path d="M10.5 6 L15 10 M15 6 L10.5 10" />
			) : (
				<>
					<path d="M10.5 5.5 Q12.5 8 10.5 10.5" />
					<path d="M12.5 3.5 Q16 8 12.5 12.5" />
				</>
			)}
		</svg>
	);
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
	muted,
	onToggleMute,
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
				<button
					type="button"
					className={styles.button}
					aria-label={muted ? "Activer le son" : "Couper le son"}
					aria-pressed={muted}
					onClick={blurAfter(onToggleMute)}
				>
					<SoundIcon muted={muted} />
				</button>
			</div>
		</header>
	);
}
