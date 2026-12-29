import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";

import styles from "./CreditsScreen.module.css";

export function CreditsScreen({ onBack }: { onBack: () => void }) {
	const items: MenuItem[] = [{ label: "Retour", onSelect: onBack }];

	return (
		<MenuScreen title="Crédits">
			<div className={styles.credits}>
				<p>
					Hommage au Boulder Dash original
					<br />
					de Peter Liepa et Chris Gray
					<br />
					(First Star Software, 1984)
				</p>
				<p>Caves au format BDCFF</p>
				<p>Réalisé avec React et PixiJS par Nicolas FOUCAL</p>
			</div>
			<MenuList items={items} onBack={onBack} />
		</MenuScreen>
	);
}
