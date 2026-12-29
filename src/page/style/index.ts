// The page module's own style sheet (D-510), which each of its drawings takes after the dashboard's, with the dashboard's tokens: the layout and motion of its
// own parts. The parts it shares with the dashboard (marks, pips, bars, buttons) are the dashboard's.
import { deathSaveStyle } from "./death-save.ts";
import { hitDiceStyle } from "./hit-dice.ts";
import { personalityStyle } from "./personality.ts";

export const pageStyle = deathSaveStyle + hitDiceStyle + personalityStyle;
