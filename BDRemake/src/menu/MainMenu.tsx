import { Logo } from "../Logo";
import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";

interface MainMenuProps {
	onNewGame: () => void;
	onSettings: () => void;
	onCredits: () => void;
}

export function MainMenu({ onNewGame, onSettings, onCredits }: MainMenuProps) {
	const items: MenuItem[] = [
		{ label: "Nouveau jeu", onSelect: onNewGame },
		{ label: "Paramètres", onSelect: onSettings },
		{ label: "Crédits", onSelect: onCredits },
	];

	return (
		<MenuScreen>
			<Logo />
			<MenuList items={items} />
		</MenuScreen>
	);
}
