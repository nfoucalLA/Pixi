import type { CaveRecord } from "@/game/persistence/saveGame";
import type { LevelDefinition } from "@/game/types";
import { MenuList, type MenuItem } from "./MenuList";
import { MenuScreen } from "./MenuScreen";

import styles from "./CaveSelectScreen.module.css";

interface CaveSelectScreenProps {
	/** The unlocked caves, in play order. */
	caves: readonly LevelDefinition[];
	records: Readonly<Record<string, CaveRecord>>;
	onSelect: (levelIndex: number) => void;
	onBack: () => void;
}

function formatSeconds(seconds: number): string {
	return `${seconds.toFixed(1).replace(".", ",")} s`;
}

function RecordSummary({ record }: { record: CaveRecord | undefined }) {
	if (!record) {
		return <span className={styles.stats}>Jamais terminée</span>;
	}

	return (
		<span className={styles.stats}>
			{record.score} pts · {record.diamondsCollected} diamants · sortie ouverte à {formatSeconds(record.exitUnlockedSeconds)} · terminée en{" "}
			{formatSeconds(record.completionSeconds)}
		</span>
	);
}

export function CaveSelectScreen({ caves, records, onSelect, onBack }: CaveSelectScreenProps) {
	const items: MenuItem[] = [
		...caves.map((cave, index) => ({
			label: `${String(index + 1).padStart(2, "0")} ${cave.title}`,
			value: <RecordSummary record={records[cave.id]} />,
			onSelect: () => onSelect(index),
		})),
		{ label: "Retour", onSelect: onBack },
	];

	return (
		<MenuScreen title="Recommencer une cave">
			<MenuList items={items} onBack={onBack} className={styles.list} />
		</MenuScreen>
	);
}
