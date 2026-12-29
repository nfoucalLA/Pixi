import clsx from "clsx";
import { useEffect, useState, type ReactNode } from "react";

import styles from "./MenuList.module.css";

export interface MenuItem {
	label: string;
	value?: ReactNode;
	onSelect: () => void;
	/** Called with -1 / 1 on the left / right arrow keys while the item is selected. */
	onAdjust?: (direction: -1 | 1) => void;
}

export function MenuList({ items, onBack }: { items: readonly MenuItem[]; onBack?: () => void }) {
	const [selected, setSelected] = useState(0);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent): void => {
			switch (event.code) {
				case "ArrowUp":
					setSelected((index) => (index - 1 + items.length) % items.length);
					break;
				case "ArrowDown":
					setSelected((index) => (index + 1) % items.length);
					break;
				case "ArrowLeft":
					items[selected].onAdjust?.(-1);
					break;
				case "ArrowRight":
					items[selected].onAdjust?.(1);
					break;
				case "Enter":
				case "Space":
					if (!event.repeat) {
						items[selected].onSelect();
					}
					break;
				case "Escape":
					if (!onBack) {
						return;
					}

					onBack();
					break;
				default:
					return;
			}

			event.preventDefault();
		};

		window.addEventListener("keydown", onKeyDown);

		return () => window.removeEventListener("keydown", onKeyDown);
	}, [items, selected, onBack]);

	return (
		<ul className={styles.menu}>
			{items.map((item, index) => (
				<li key={item.label}>
					<button
						type="button"
						className={clsx(styles.item, index === selected && styles.selected)}
						onMouseEnter={() => setSelected(index)}
						onClick={item.onSelect}
					>
						{item.label}
						{item.value}
					</button>
				</li>
			))}
		</ul>
	);
}
