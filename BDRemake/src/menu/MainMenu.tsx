import { Logo } from "../Logo";
import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";

interface MainMenuProps {
	/** Only provided while a game is in progress: the "Continuer" entry is shown when it is set. */
	onContinue?: () => void;
	onNewGame: () => void;
	onSettings: () => void;
	onCredits: () => void;
}

export function MainMenu({ onContinue, onNewGame, onSettings, onCredits }: MainMenuProps) {
	const items: MenuItem[] = [
		...(onContinue ? [{ label: "Continuer", onSelect: onContinue }] : []),
		{ label: "Nouveau jeu", onSelect: onNewGame },
		{ label: "Paramètres", onSelect: onSettings },
		{ label: "Crédits", onSelect: onCredits },
	];

	return (
		<MenuScreen>
			<Logo />
			<MenuList items={items} onBack={onContinue} />
		</MenuScreen>
	);
}
