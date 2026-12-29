import type { ReactNode } from "react";

import styles from "./MenuScreen.module.css";

export function MenuScreen({ title, children }: { title?: string; children: ReactNode }) {
	return (
		<main className={styles.screen}>
			{title && <h2 className={styles.heading}>{title}</h2>}
			{children}
		</main>
	);
}
