// What the audit of 21 December found missing from the sheet (D-663, T-572): a monk's ki save DC, a dragonborn's breath weapon DC and dice, a tiefling's
// Infernal Legacy, the spells, cantrips and invocations a class knows at most, and the class a spell is cast with in multiclass.
import type { TestCampaign } from "rpg-engine/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { fifthEdition } from "./support.ts";

let campaign: TestCampaign;

beforeEach(async () => {
    campaign = await fifthEdition({ play: false });
});

afterEach(() => campaign.close());

async function ok(...args: string[]): Promise<string>
{
    const result = await campaign.run(...args);
    expect(result.exitCode, result.output).toBe(0);
    return result.output;
}

async function refused(...args: string[]): Promise<string>
{
    const result = await campaign.run(...args);
    expect(result.exitCode, result.output).toBe(1);
    return result.output;
}

/** A character of the party: str 10, dex 14, con 14, int 16, wis 16, cha 14 (+0, +2, +2, +3, +3, +2). */
async function character(name: string, race: string, classes: string): Promise<void>
{
    const fields = ["role=pc", `creature=[[${race}]]`, `classes=${classes}`, "str=10", "dex=14", "con=14", "int=16", "wis=16", "cha=14", "hp-base=30"];
    await ok("write", name, "--type", "character", ...fields.flatMap((field) => ["--set", field]));
}

describe("the save DCs of a feature (pp. 5, 27)", () => {
    it("gives a monk the ki save DC from 2nd level, 8 + proficiency + Wisdom", async () => {
        await character("Kai", "Human", "[[Monk]] 1");
        expect(await ok("show", "Kai#Features")).not.toContain("ki-save-dc");
        await ok("write", "Kai", "--set", "classes=[[Monk]] 5");
        expect(await ok("show", "Kai#Features")).toContain("ki-save-dc 14");
    });

    it("gives a dragonborn its breath weapon's save DC, 8 + Constitution + proficiency, and its d6 by level", async () => {
        await character("Torin", "Dragonborn", "[[Fighter]] 1");
        const first = await ok("show", "Torin#Features");
        expect(first).toContain("breath-save-dc 12");
        expect(first).toContain("breath-d6 2");
        await ok("write", "Torin", "--set", "classes=[[Fighter]] 11");
        const eleventh = await ok("show", "Torin#Features");
        expect(eleventh).toContain("breath-save-dc 14");
        expect(eleventh).toContain("breath-d6 4");
        await character("Ada", "Human", "[[Fighter]] 11");
        expect(await ok("show", "Ada#Features")).not.toContain("breath");
    });
});

describe("a tiefling's Infernal Legacy (p. 7)", () => {
    it("gives hellish rebuke from 3rd level and darkness from 5th, each once a long rest, and nothing to another race", async () => {
        await character("Nyx", "Tiefling", "[[Warlock]] 2");
        expect(await ok("show", "Nyx#Features")).not.toContain("infernal-");
        await ok("write", "Nyx", "--set", "classes=[[Warlock]] 3");
        const third = await ok("show", "Nyx#Features");
        expect(third).toContain("infernal-rebuke 1/1");
        expect(third).not.toContain("infernal-darkness");
        await ok("write", "Nyx", "--set", "classes=[[Warlock]] 5");
        expect(await ok("show", "Nyx#Features")).toContain("infernal-darkness 1/1");
        await ok("change", "Nyx", "infernal-rebuke", "--spend", "1");
        expect(await ok("change", "--recipe", "long rest")).toContain("infernal-rebuke 0/1 → 1/1");
        await character("Ada", "Human", "[[Warlock]] 5");
        expect(await ok("show", "Ada#Features")).not.toContain("infernal-");
    });
});

describe("the spells, cantrips and invocations a class knows at most (pp. 12, 36, 42, 46)", () => {
    it("refuses a warlock more spells, cantrips included, or invocations than its table gives", async () => {
        await character("Nyx", "Human", "[[Warlock]] 2");
        await ok("write", "Nyx", "--set", "spells=[[Eldritch Blast]], [[Mage Hand]], [[Charm Person]], [[Hellish Rebuke]], [[Unseen Servant]]");
        expect(await refused("write", "Nyx", "--add", "spells=[[Expeditious Retreat]]")).toContain("Nyx would have 6 in spells, more than 5");
        await ok("write", "Nyx", "--set", "invocations=[[Warlock#Agonizing Blast]], [[Warlock#Armor of Shadows]]");
        expect(await refused("write", "Nyx", "--add", "invocations=[[Warlock#Mask of Many Faces]]")).toContain("Nyx would have 3 in invocations, more than 2");
    });

    it("leaves a wizard's spellbook and a multiclass character's lists without a most", async () => {
        await character("Ada", "Human", "[[Wizard]] 1");
        await ok("write", "Ada", "--set", "spells=[[Fire Bolt]], [[Mage Hand]], [[Light]], [[Magic Missile]], [[Shield (spell)]], [[Sleep]], [[Burning Hands]], [[Charm Person]], [[Detect Magic]]");
        await character("Vex", "Human", "[[Bard]] 1, [[Sorcerer]] 1");
        await ok(
            "write",
            "Vex",
            "--set",
            "spells=[[Vicious Mockery]], [[Light]], [[Mage Hand]], [[Fire Bolt]], [[Ray of Frost]], [[Shocking Grasp]], [[Charm Person]], [[Sleep]], [[Magic Missile]], [[Burning Hands]], [[Healing Word]], [[Thunderwave]]",
        );
    });

    it("tells the master of a cleric with more cantrips than its table gives", async () => {
        await character("Elara", "Human", "[[Cleric]] 1");
        await ok("write", "Elara", "--set", "spells=[[Sacred Flame]], [[Light]], [[Guidance]]");
        expect(await ok("validate")).not.toContain("more cantrips");
        await ok("write", "Elara", "--add", "spells=[[Thaumaturgy]]");
        expect(await ok("status")).toContain("Elara knows more cantrips than its cantrips-known 3: remove one from spells.");
    });
});

describe("the class a spell is cast with in multiclass (p. 58)", () => {
    it("takes a spell written with its class in parentheses, which the sheet keeps", async () => {
        await character("Elara", "Human", "[[Cleric]] 3, [[Wizard]] 2");
        await ok("write", "Elara", "--set", 'prepared=["[[Cure Wounds]] (Cleric)", "[[Magic Missile]] (Wizard)"]');
        expect(await ok("show", "Elara#Spells")).toContain("Cure Wounds (Cleric)");
    });
});
