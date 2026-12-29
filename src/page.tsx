// The 5e's code in the dashboard's page (D-510, D-511, D-516): the line of the heart of one at 0 hit points, the insides of the cards of a death save and of
// a rest's hit dice, the sheet's Personality. Drawn with the dashboard's kit and tokens; their layout and motion are in page/style/.
import type { PageModule } from "rpg-engine/page";
import { DeathSaveBody } from "./page/death-save.tsx";
import { HeartbeatFigure } from "./page/heart-line.tsx";
import { HitDiceBody } from "./page/hit-dice.tsx";
import { PersonalityGroup } from "./page/personality.tsx";
import { pageStyle } from "./page/style/index.ts";

const page: PageModule = {
    figures: { heartbeat: HeartbeatFigure },
    bodies: { "death-save": DeathSaveBody, "hit-dice": HitDiceBody },
    groups: { Personality: PersonalityGroup },
    style: pageStyle,
};

export default page;
