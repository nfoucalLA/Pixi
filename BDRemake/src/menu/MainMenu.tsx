import { Logo } from "../Logo";
import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";

interface MainMenuProps {
	/** Resumes the game in progress, or the saved campaign when there is none: the "Continuer" entry is shown when it is set. */
	onContinue?: () => void;
	/** Only provided while a replayed cave is in progress: goes back to the saved campaign. */
	onResumeCampaign?: () => void;
	/** Only provided while a game is in progress: Escape goes back to it. */
	onClose?: () => void;
	onNewGame: () => void;
	onReplayCave: () => void;
	onSettings: () => void;
	onCredits: () => void;
}

export function MainMenu({ onContinue, onResumeCampaign, onClose, onNewGame, onReplayCave, onSettings, onCredits }: MainMenuProps) {
	const items: MenuItem[] = [
		...(onContinue ? [{ label: "Continuer", onSelect: onContinue }] : []),
		...(onResumeCampaign ? [{ label: "Reprendre la campagne", onSelect: onResumeCampaign }] : []),
		{ label: "Nouveau jeu", onSelect: onNewGame },
		{ label: "Recommencer une cave", onSelect: onReplayCave },
		{ label: "Paramètres", onSelect: onSettings },
		{ label: "Crédits", onSelect: onCredits },
	];

	return (
		<MenuScreen>
			<Logo />
			<MenuList items={items} onBack={onClose} />
		</MenuScreen>
	);
}
