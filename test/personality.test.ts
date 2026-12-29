// The card of Personality (D-643): which of the grid's nine cells an alignment lights, as column (law to chaos) and row (good to evil), and its word.
import type { ComponentChildren, VNode } from "preact";
import type { GroupProps } from "rpg-engine/page";
import { describe, expect, it } from "vitest";
import { litCells, PersonalityGroup } from "../src/page/personality.tsx";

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

describe("the alignment's word (D-643)", () => {
    it.each(["lawful good", "Lawful Good"])("is the package's in the dashboard's language, for %s", (alignment) => {
        const italian: Record<string, string> = { "lawful good": "legale buono" };
        const props = { values: [{ field: "alignment", text: alignment, marks: 0 }], words: (text: string) => italian[text] ?? text, field: () => "Allineamento", language: "it" };
        expect(textOf(PersonalityGroup(props as unknown as GroupProps))).toContain("Legale buono");
    });
});

/** The text a drawing holds, its components drawn too. */
function textOf(node: ComponentChildren): string
{
    if (Array.isArray(node)) {
        return node.map(textOf).join(" ");
    }

    if (node === null || typeof node !== "object") {
        return typeof node === "string" ? node : "";
    }

    const { type, props } = node as VNode;
    return textOf(typeof type === "function" ? (type as (given: unknown) => ComponentChildren)(props) : props.children);
}
