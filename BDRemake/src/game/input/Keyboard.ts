export interface MovementDirection {
	x: number;
	y: number;
}

const CONTROLLED_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);

export class Keyboard {
	// Ordered by press time: the last entry is the most recent key.
	private readonly pressedKeys: string[] = [];

	private readonly handleKeyDown = (event: KeyboardEvent): void => {
		if (!CONTROLLED_KEYS.has(event.code)) {
			return;
		}

		event.preventDefault();
		if (!this.pressedKeys.includes(event.code)) {
			this.pressedKeys.push(event.code);
		}
	};

	private readonly handleKeyUp = (event: KeyboardEvent): void => {
		if (!CONTROLLED_KEYS.has(event.code)) {
			return;
		}

		event.preventDefault();
		const index = this.pressedKeys.indexOf(event.code);
		if (index !== -1) {
			this.pressedKeys.splice(index, 1);
		}
	};

	private readonly handleBlur = (): void => {
		this.pressedKeys.length = 0;
	};

	public attach(): void {
		window.addEventListener("keydown", this.handleKeyDown);
		window.addEventListener("keyup", this.handleKeyUp);
		window.addEventListener("blur", this.handleBlur);
	}

	public detach(): void {
		window.removeEventListener("keydown", this.handleKeyDown);
		window.removeEventListener("keyup", this.handleKeyUp);
		window.removeEventListener("blur", this.handleBlur);

		this.pressedKeys.length = 0;
	}

	public getMovementDirection(): MovementDirection {
		// Single axis only (no diagonals): the most recently pressed key wins.
		switch (this.pressedKeys[this.pressedKeys.length - 1]) {
			case "ArrowLeft":
				return { x: -1, y: 0 };
			case "ArrowRight":
				return { x: 1, y: 0 };
			case "ArrowUp":
				return { x: 0, y: -1 };
			case "ArrowDown":
				return { x: 0, y: 1 };
			default:
				return { x: 0, y: 0 };
		}
	}
}
