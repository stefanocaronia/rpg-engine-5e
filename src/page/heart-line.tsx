// The line of the heart: over the word of one at 0 hit points, and behind the portrait in the card of a death save.
import type { FigureProps } from "rpg-engine/page";
import type { DyingData, DyingState } from "../shown.ts";

/** The kinds of the line of the heart. */
export type HeartLineKind = keyof typeof heartLines;

// The line of the heart, on a strip 420 wide and 60 high: a faint beat while dying, a stronger one at a success, weaker at a failure, flat at the last.
const heartLines = {
    faint: "M0 30H130l6-6 5 10 4-4H170l5-16 7 28 5-12H260l5-5 4 8 4-3H420",
    beat: "M0 30H120l8-4 6 4H170l6-26 8 50 6-24H240l8-4 6 4H330l6-22 8 42 6-20H420",
    weak: "M0 30H140l6-8 6 14 4-6H300l4-6 4 8H420",
    flat: "M0 30H420",
    strong: "M0 30H120l8-6 6 6H160l8-34 10 60 8-30H250l8-6 6 6H320l8-30 10 54 8-24H420",
};

// The line of each state that stays.
const stateLines: Record<DyingState, HeartLineKind> = { dying: "faint", stable: "beat", dead: "flat" };

/** The line of the heart over the word of one at 0, in the tint of their panel: faint dying, a beat stable, flat dead. */
export function HeartbeatFigure({ data }: FigureProps)
{
    const state = (data as DyingData | undefined)?.state ?? "dying";
    return <HeartLine line={stateLines[state]} kind="dying-line in-panel" />;
}

export function HeartLine({ line, kind = "dying-line" }: { line: HeartLineKind; kind?: string; })
{
    return (
        <svg class={kind} viewBox="0 0 420 60" preserveAspectRatio="none" aria-hidden="true">
            <path d={heartLines[line]} />
        </svg>
    );
}
