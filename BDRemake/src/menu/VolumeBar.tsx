import clsx from "clsx";

import styles from "./VolumeBar.module.css";

export function VolumeBar({ level, steps }: { level: number; steps: number }) {
	return (
		<span className={styles.volume} aria-label={`${Math.round((level / steps) * 100)} %`}>
			{Array.from({ length: steps }, (_, index) => (
				<span key={index} className={clsx(styles.block, index < level && styles.blockOn)} />
			))}
		</span>
	);
}
