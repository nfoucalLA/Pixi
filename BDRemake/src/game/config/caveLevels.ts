import bdcffText from "@/assets/BoulderDash01.bd?raw";
import type { LevelDefinition } from "@/game/types";
import { BDCFFParser } from "./LevelParser/BDCFF_Parser";
import { createLevelDefinitions } from "./LevelParser/levelFactory";

const game = new BDCFFParser().parse(bdcffText);

/** One LevelDefinition per cave of the BDCFF game, for difficulty level 1. */
export const caveLevels: LevelDefinition[] = createLevelDefinitions(game);
