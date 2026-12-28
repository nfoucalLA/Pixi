import { CellType } from "@/game/config/CellType";

/** Duration of one cave tick: falling objects move one cell per tick. */
export const CAVE_TICK_SECONDS = 0.1;

export type CellOccupancy = (column: number, row: number) => boolean;
export type CellChangeListener = (column: number, row: number) => void;
export type ObjectMoveListener = (fromColumn: number, fromRow: number, toColumn: number, toRow: number) => void;

function isFallingObject(cell: CellType): boolean {
	return cell === CellType.Boulder || cell === CellType.Diamond;
}

/** Objects a falling boulder or diamond rolls off, like in the original game. */
function isRounded(cell: CellType): boolean {
	return cell === CellType.Wall || cell === CellType.Boulder || cell === CellType.Diamond;
}

/**
 * Mutable cave state and its tick-based physics. Knows nothing about Pixi.
 */
export class CaveSimulation {
	public readonly cells: CellType[][];

	private readonly scanned: boolean[][];

	constructor(map: readonly (readonly CellType[])[]) {
		// The spawn marker is just an empty cell once the level has started.
		this.cells = map.map((row) => row.map((cell) => (cell === CellType.RockfordSpawn ? CellType.Space : cell)));
		this.scanned = map.map((row) => row.map(() => false));
	}

	/**
	 * Turns a cell the player walks into (dirt, diamond) into space.
	 * Returns whether the cell changed.
	 */
	public clearCell(column: number, row: number): boolean {
		const cell = this.cells[row]?.[column];

		if (cell !== CellType.Dirt && cell !== CellType.Diamond) {
			return false;
		}

		this.cells[row][column] = CellType.Space;

		return true;
	}

	/**
	 * Advances the physics by one tick. Cells are scanned top-left to bottom-right, and an object
	 * moved during the scan is not moved again in the same tick.
	 *
	 * `isOccupied` marks empty cells that are not available to falling objects (the player's cells).
	 * `onObjectMoved` is called after `onCellChanged` for both cells of a move.
	 */
	public step(isOccupied: CellOccupancy, onCellChanged: CellChangeListener, onObjectMoved?: ObjectMoveListener): void {
		for (const row of this.scanned) {
			row.fill(false);
		}

		const lastScannedRow = this.cells.length - 2;

		for (let row = 0; row <= lastScannedRow; row += 1) {
			for (let column = 0; column < this.cells[row].length; column += 1) {
				if (this.scanned[row][column] || !isFallingObject(this.cells[row][column])) {
					continue;
				}

				this.updateFallingObject(column, row, isOccupied, onCellChanged, onObjectMoved);
			}
		}
	}

	private updateFallingObject(
		column: number,
		row: number,
		isOccupied: CellOccupancy,
		onCellChanged: CellChangeListener,
		onObjectMoved?: ObjectMoveListener,
	): void {
		if (this.isFree(column, row + 1, isOccupied)) {
			this.moveObject(column, row, column, row + 1, onCellChanged, onObjectMoved);

			return;
		}

		if (!isRounded(this.cells[row + 1][column])) {
			return;
		}

		for (const direction of [-1, 1]) {
			const sideColumn = column + direction;

			if (this.isFree(sideColumn, row, isOccupied) && this.isFree(sideColumn, row + 1, isOccupied)) {
				this.moveObject(column, row, sideColumn, row, onCellChanged, onObjectMoved);

				return;
			}
		}
	}

	private isFree(column: number, row: number, isOccupied: CellOccupancy): boolean {
		return this.cells[row]?.[column] === CellType.Space && !isOccupied(column, row);
	}

	private moveObject(
		fromColumn: number,
		fromRow: number,
		toColumn: number,
		toRow: number,
		onCellChanged: CellChangeListener,
		onObjectMoved?: ObjectMoveListener,
	): void {
		this.cells[toRow][toColumn] = this.cells[fromRow][fromColumn];
		this.cells[fromRow][fromColumn] = CellType.Space;
		this.scanned[toRow][toColumn] = true;

		onCellChanged(fromColumn, fromRow);
		onCellChanged(toColumn, toRow);
		onObjectMoved?.(fromColumn, fromRow, toColumn, toRow);
	}
}
