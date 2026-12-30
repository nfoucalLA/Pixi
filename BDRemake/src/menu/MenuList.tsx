import clsx from "clsx";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { ControlSchemeContext, useGamepadActions, type GamepadAction } from "@/game/input/useGamepadActions";

import styles from "./MenuList.module.css";

export interface MenuItem {
	label: string;
	value?: ReactNode;
	onSelect: () => void;
	/** Called with -1 / 1 on the left / right arrow keys while the item is selected. */
	onAdjust?: (direction: -1 | 1) => void;
}

export function MenuList({ items, onBack, className }: { items: readonly MenuItem[]; onBack?: () => void; className?: string }) {
	const [selected, setSelected] = useState(0);
	const listRef = useRef<HTMLUListElement>(null);

	useEffect(() => {
		listRef.current?.children[selected]?.scrollIntoView({ block: "nearest" });
	}, [selected]);

	const controlScheme = useContext(ControlSchemeContext);

	useGamepadActions(controlScheme === "gamepad", (action: GamepadAction) => {
		switch (action) {
			case "up":
				setSelected((index) => (index - 1 + items.length) % items.length);
				break;
			case "down":
				setSelected((index) => (index + 1) % items.length);
				break;
			case "left":
				items[selected].onAdjust?.(-1);
				break;
			case "right":
				items[selected].onAdjust?.(1);
				break;
			case "confirm":
				items[selected].onSelect();
				break;
			case "back":
			case "start":
				onBack?.();
				break;
		}
	});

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
		<ul ref={listRef} className={clsx(styles.menu, className)}>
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
