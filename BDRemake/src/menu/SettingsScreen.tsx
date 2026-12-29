import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";
import { VolumeBar } from "./VolumeBar";

const VOLUME_STEPS = 10;

interface SettingsScreenProps {
	volume: number;
	onVolumeChange: (volume: number) => void;
	fogOfWar: boolean;
	onFogOfWarChange: (enabled: boolean) => void;
	onBack: () => void;
}

export function SettingsScreen({ volume, onVolumeChange, fogOfWar, onFogOfWarChange, onBack }: SettingsScreenProps) {
	const level = Math.round(volume * VOLUME_STEPS);
	const setLevel = (next: number): void => onVolumeChange(Math.min(VOLUME_STEPS, Math.max(0, next)) / VOLUME_STEPS);

	const items: MenuItem[] = [
		{
			label: "Volume",
			value: <VolumeBar level={level} steps={VOLUME_STEPS} />,
			// Clicking cycles through the levels, since there is no arrow key with a mouse.
			onSelect: () => setLevel(level === VOLUME_STEPS ? 0 : level + 1),
			onAdjust: (direction) => setLevel(level + direction),
		},
		{
			label: "Brouillard de guerre",
			value: <span>{fogOfWar ? "Oui" : "Non"}</span>,
			onSelect: () => onFogOfWarChange(!fogOfWar),
			onAdjust: () => onFogOfWarChange(!fogOfWar),
		},
		{ label: "Retour", onSelect: onBack },
	];

	return (
		<MenuScreen title="Paramètres">
			<MenuList items={items} onBack={onBack} />
		</MenuScreen>
	);
}
