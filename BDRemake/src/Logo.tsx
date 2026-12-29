import clsx from "clsx";

import styles from "./Logo.module.css";

export function Logo({ size = "large" }: { size?: "large" | "small" }) {
	return (
		<h1 className={clsx(styles.logo, size === "small" && styles.small)}>
			<span className={styles.accent}>BRO</span>ulder
			<br />
			Dash
		</h1>
	);
}
