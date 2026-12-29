import { describe, expect, test } from "vitest";

import { CellType } from "@/game/config/CellType";
import { CaveSimulation } from "./CaveSimulation";

const { Space: _, Dirt: D, Wall: W, Boulder: B, Diamond: G, RockfordSpawn: P } = CellType;

const never = (): boolean => false;
const ignore = (): void => {};

describe("CaveSimulation", () => {
	test("replaces the spawn marker with space", () => {
		const simulation = new CaveSimulation([[W, P, W]]);

		expect(simulation.cells[0][1]).toBe(_);
	});

	test("a boulder over empty space falls one cell per step", () => {
		const simulation = new CaveSimulation([[B], [_], [_], [W]]);

		simulation.step(never, ignore);
		expect(simulation.cells.map((row) => row[0])).toEqual([_, B, _, W]);

		simulation.step(never, ignore);
		expect(simulation.cells.map((row) => row[0])).toEqual([_, _, B, W]);

		simulation.step(never, ignore);
		expect(simulation.cells.map((row) => row[0])).toEqual([_, _, B, W]);
	});

	test("a diamond falls like a boulder", () => {
		const simulation = new CaveSimulation([[G], [_], [D]]);

		simulation.step(never, ignore);

		expect(simulation.cells.map((row) => row[0])).toEqual([_, G, D]);
	});

	test("a boulder resting on dirt stays in place", () => {
		const simulation = new CaveSimulation([
			[_, B, _],
			[_, D, _],
		]);

		simulation.step(never, ignore);

		expect(simulation.cells[0][1]).toBe(B);
	});

	test("a boulder falls once the dirt under it is dug", () => {
		const simulation = new CaveSimulation([[B], [D], [_]]);

		simulation.clearCell(0, 1);
		simulation.step(never, ignore);

		expect(simulation.cells.map((row) => row[0])).toEqual([_, B, _]);
	});

	test("digging only affects dirt and diamonds", () => {
		const simulation = new CaveSimulation([[D, G, B, W]]);

		expect(simulation.clearCell(0, 0)).toBe(true);
		expect(simulation.clearCell(1, 0)).toBe(true);
		expect(simulation.clearCell(2, 0)).toBe(false);
		expect(simulation.clearCell(3, 0)).toBe(false);
		expect(simulation.cells[0]).toEqual([_, _, B, W]);
	});

	test("a boulder on top of another one rolls left when possible", () => {
		const simulation = new CaveSimulation([
			[_, _, B, _, _],
			[W, _, B, _, W],
			[W, W, W, W, W],
		]);

		simulation.step(never, ignore);

		expect(simulation.cells[0]).toEqual([_, B, _, _, _]);
	});

	test("a boulder rolls right when the left side is blocked", () => {
		const simulation = new CaveSimulation([
			[W, _, B, _, _],
			[W, _, B, _, W],
			[W, W, W, W, W],
		]);

		simulation.step(never, ignore);
		expect(simulation.cells[0]).toEqual([W, B, _, _, _]);
	});

	test("a boulder does not roll when the cell below the side is not empty", () => {
		const simulation = new CaveSimulation([
			[_, _, B, _, _],
			[_, D, B, D, _],
			[W, W, W, W, W],
		]);

		simulation.step(never, ignore);

		expect(simulation.cells[0][2]).toBe(B);
	});

	test("a boulder does not fall into a cell occupied by the player", () => {
		const simulation = new CaveSimulation([[B], [_], [W]]);

		simulation.step((column, row) => column === 0 && row === 1, ignore);

		expect(simulation.cells.map((row) => row[0])).toEqual([B, _, W]);
	});

	test("an object moves only once per step", () => {
		const simulation = new CaveSimulation([[B], [_], [_], [_], [W]]);

		simulation.step(never, ignore);

		expect(simulation.cells.map((row) => row[0])).toEqual([_, B, _, _, W]);
	});

	test("reports the cells changed by a step", () => {
		const simulation = new CaveSimulation([[B], [_], [W]]);
		const changes: string[] = [];

		simulation.step(never, (column, row) => changes.push(`${column},${row}`));

		expect(changes.sort()).toEqual(["0,0", "0,1"]);
	});

	test("reports the moves made by a step", () => {
		const simulation = new CaveSimulation([[B], [_], [W]]);
		const moves: number[][] = [];

		simulation.step(never, ignore, (...move) => moves.push(move));

		expect(moves).toEqual([[0, 0, 0, 1]]);
	});

	test("a boulder can be pushed horizontally into empty space", () => {
		const simulation = new CaveSimulation([[_, B, _, W]]);

		expect(simulation.pushBoulder(1, 0, 1)).toBe(true);
		expect(simulation.cells[0]).toEqual([_, _, B, W]);
		expect(simulation.pushBoulder(2, 0, 1)).toBe(false);
	});

	test("a boulder cannot be pushed into dirt, a wall or another boulder", () => {
		const simulation = new CaveSimulation([[B, D, B, B, W]]);

		expect(simulation.canPushBoulder(0, 0, 1)).toBe(false);
		expect(simulation.canPushBoulder(2, 0, 1)).toBe(false);
		expect(simulation.canPushBoulder(3, 0, 1)).toBe(false);
	});

	test("a pushed boulder falls again when nothing supports it", () => {
		const simulation = new CaveSimulation([
			[_, B, _],
			[W, W, _],
			[W, W, W],
		]);

		simulation.pushBoulder(1, 0, 1);
		simulation.step(never, ignore);

		expect(simulation.cells.map((row) => row[2])).toEqual([_, B, W]);
	});

	describe("crushing the player", () => {
		const playerAt =
			(playerColumn: number, playerRow: number) =>
			(column: number, row: number): boolean =>
				column === playerColumn && row === playerRow;

		test("a boulder that is falling crushes the player it lands on", () => {
			const simulation = new CaveSimulation([[B], [_], [_], [W]]);

			expect(simulation.step(never, ignore, undefined, playerAt(0, 2))).toBeNull();
			expect(simulation.step(never, ignore, undefined, playerAt(0, 2))).toBe("boulder");
		});

		test("a falling diamond reports the diamond as the cause", () => {
			const simulation = new CaveSimulation([[G], [_], [_], [W]]);

			simulation.step(never, ignore);

			expect(simulation.step(never, ignore, undefined, playerAt(0, 2))).toBe("diamond");
		});

		test("a resting boulder does not crush the player under it", () => {
			const simulation = new CaveSimulation([[B], [_], [W]]);

			expect(simulation.step(playerAt(0, 1), ignore, undefined, playerAt(0, 1))).toBeNull();
			expect(simulation.step(playerAt(0, 1), ignore, undefined, playerAt(0, 1))).toBeNull();
		});

		test("a pushed boulder is not falling", () => {
			const simulation = new CaveSimulation([[_, B, _, W]]);

			simulation.pushBoulder(1, 0, 1);

			expect(simulation.step(never, ignore, undefined, playerAt(2, 1))).toBeNull();
		});
	});
});
