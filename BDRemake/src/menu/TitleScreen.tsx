import { useEffect } from "react";

import { Logo } from "../Logo";
import { MenuScreen } from "./MenuScreen";

import styles from "./TitleScreen.module.css";

export function TitleScreen({ onStart }: { onStart: () => void }) {
	useEffect(() => {
		const start = (event: Event): void => {
			if (event.type === "keydown" && (event as KeyboardEvent).repeat) {
				return;
			}

			onStart();
		};

		window.addEventListener("keydown", start);
		window.addEventListener("pointerdown", start);

		return () => {
			window.removeEventListener("keydown", start);
			window.removeEventListener("pointerdown", start);
		};
	}, [onStart]);

	return (
		<MenuScreen>
			<Logo />
			<p className={styles.prompt}>Appuyez sur une touche pour commencer</p>
		</MenuScreen>
	);
}
