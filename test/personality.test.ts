// The grid of the alignments in Personality (D-643): which of its nine cells an alignment lights, as column (law to chaos) and row (good to evil).
import { describe, expect, it } from "vitest";
import { litCells } from "../src/personality.tsx";

describe("the alignments' grid (D-643)", () => {
    it.each([
        ["lawful good", ["0,0"]],
        ["neutral", ["1,1"]],
        ["Chaotic Evil", ["2,2"]],
        ["unaligned", []],
        ["any alignment", ["0,0", "0,1", "0,2", "1,0", "1,1", "1,2", "2,0", "2,1", "2,2"]],
        ["any chaotic alignment", ["2,0", "2,1", "2,2"]],
        ["any evil alignment", ["0,2", "1,2", "2,2"]],
        ["any non-good alignment", ["0,1", "0,2", "1,1", "1,2", "2,1", "2,2"]],
        ["any non-lawful alignment", ["1,0", "1,1", "1,2", "2,0", "2,1", "2,2"]],
        ["neutral good (50%) or neutral evil (50%)", ["1,0", "1,2"]],
    ])("%s lights %j", (alignment, cells) => {
        expect([...litCells(alignment)].sort()).toEqual(cells);
    });
});
