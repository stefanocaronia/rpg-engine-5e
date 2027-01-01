// What the audit of 21 December found missing from the sheet (D-663, T-572): a monk's ki save DC, a dragonborn's breath weapon DC and dice, a tiefling's
// Infernal Legacy, the spells, cantrips and invocations a class knows at most, and the class a spell is cast with in multiclass.
import type { TestCampaign } from "rpg-engine/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commandsOf, fifthEdition } from "./support.ts";

let campaign: TestCampaign;
const { ok, refused } = commandsOf(() => campaign);

beforeEach(async () => {
    campaign = await fifthEdition({ play: false });
});

afterEach(() => campaign.close());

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

    it("counts the spells a race gives on top of the class's, as a high elf's cantrip and a tiefling's thaumaturgy (pp. 23, 43)", async () => {
        await character("Lira", "High Elf", "[[Bard]] 1");
        await ok("write", "Lira", "--set", "spells=[[Vicious Mockery]], [[Minor Illusion]], [[Healing Word]], [[Charm Person]], [[Sleep]], [[Thunderwave]]");
        const raced = await campaign.run("write", "Lira", "--add", "spells=[[Fire Bolt]]");
        expect(raced.exitCode, raced.output).toBe(0);
        expect(await ok("validate")).not.toContain("more cantrips");
        expect(await refused("write", "Lira", "--add", "spells=[[Light]]")).toContain("Lira would have 8 in spells, more than 7");
        await character("Zek", "Tiefling", "[[Sorcerer]] 1");
        await ok("write", "Zek", "--set", "spells=[[Fire Bolt]], [[Light]], [[Mage Hand]], [[Prestidigitation]], [[Magic Missile]], [[Shield (spell)]], [[Thaumaturgy]]");
        expect(await ok("validate")).not.toContain("more cantrips");
        expect(await refused("write", "Zek", "--add", "spells=[[Hellish Rebuke]]")).toContain("Zek would have 8 in spells, more than 7");
        // At 3rd level hellish rebuke, from 5th darkness, on top of the 4 cantrips and 4 spells of the table and the thaumaturgy.
        await ok("write", "Zek", "--set", "classes=[[Sorcerer]] 3", "--add", "spells=[[Burning Hands]]", "--add", "spells=[[Sleep]]", "--add", "spells=[[Hellish Rebuke]]");
        expect(await refused("write", "Zek", "--add", "spells=[[Charm Person]]")).toContain("Zek would have 11 in spells, more than 10");
    });

    it("counts the cantrip the Circle of the Land gives a druid on top of the class's (p. 21), and no more", async () => {
        await character("Elvira", "Human", "[[Druid]] 4");
        await ok("write", "Elvira", "--set", "subclasses=[[Circle of the Land]]", "--set", "spells=[[Druidcraft]], [[Guidance]], [[Produce Flame]], [[Resistance]]");
        expect(await ok("validate")).not.toContain("more cantrips");
        await campaign.run("write", "Elvira", "--add", "spells=[[Shillelagh]]");
        expect(await ok("validate")).toContain("Elvira knows more cantrips");
    });

    it("tells the master of a cleric with more cantrips than its table gives", async () => {
        await character("Elara", "Human", "[[Cleric]] 1");
        await ok("write", "Elara", "--set", "spells=[[Sacred Flame]], [[Light]], [[Guidance]]");
        expect(await ok("validate")).not.toContain("more cantrips");
        await ok("write", "Elara", "--add", "spells=[[Thaumaturgy]]");
        expect(await ok("status")).toContain("Elara knows more cantrips than its cantrips-known 3, with what its race or feats give: remove one from spells.");
    });
});

describe("the class a spell is cast with in multiclass (p. 58)", () => {
    it("takes a spell written with its class in parentheses, which the sheet keeps", async () => {
        await character("Elara", "Human", "[[Cleric]] 3, [[Wizard]] 2");
        await ok("write", "Elara", "--set", 'prepared=["[[Cure Wounds]] (Cleric)", "[[Magic Missile]] (Wizard)"]');
        expect(await ok("show", "Elara#Spells")).toContain("Cure Wounds (Cleric)");
    });
});

describe("the resistances an effect gives, on the sheet (DMG-4)", () => {
    it("shows a dwarf's poison with a rage's three, as damage reads them", async () => {
        await ok("write", "Brok", "--type", "character", ...["role=pc", "creature=[[Dwarf]]", "classes=[[Barbarian]] 1", "str=16", "dex=12", "con=16", "int=8", "wis=10", "cha=8", "hp-base=12"].flatMap((field) => ["--set", field]));
        await ok("effect", "add", "Brok", "Rage", "--set", "damage-resistances=bludgeoning, piercing, slashing");
        expect(await ok("show", "Brok")).toMatch(/damage-resistances poison, bludgeoning, piercing, slashing/);
        expect(await ok("change", "Brok", "hp", "--by=-6", "--damage", "poison")).toContain("poison 6 halved");
    });
});

describe("what one wields holds two hands (LIM-4)", () => {
    it("refuses a shield beside a greatsword, naming what holds the hands, and lets a longsword and a shield together", async () => {
        await character("Bran", "Human", "[[Fighter]] 1");
        await ok("write", "Bran", "--add", "inventory=[[Greatsword]], [[Shield]], [[Longsword]], [[Chain Mail]]");
        await ok("write", "Bran", "--add", "equipped=[[Chain Mail]], [[Greatsword]]");
        expect(await refused("write", "Bran", "--add", "equipped=[[Shield]]")).toContain(
            "Bran has 2 hands for equipped, 0 free (Greatsword 2), and Shield takes 1: take something out of equipped first.",
        );
        await ok("write", "Bran", "--set", "equipped=[[Chain Mail]], [[Longsword]], [[Shield]]");
        expect(await refused("write", "Bran", "--add", "equipped=[[Greatsword]]")).toContain("0 free (Longsword 1, Shield 1)");
    });
});

describe("what a container holds by weight (LIM-3)", () => {
    it("fills a backpack to 30 lb, a quiver to its 20 arrows, and weighs what a pouch inside holds", async () => {
        await ok("write", "Zaino di Bran", "--type", "item", "--set", "item=[[Backpack]]");
        expect(await refused("write", "Zaino di Bran", "--add", "contains=[[Chain Mail]]")).toContain(
            "Zaino di Bran holds 30 lb, 30 free, and Chain Mail takes 55: move something out of it first, or put Chain Mail elsewhere.",
        );
        await ok("write", "Zaino di Bran", "--add", "contains=[[Bedroll]]", "--add", "contains=[[Rations]] 10");
        await ok("write", "Borsa di Bran", "--type", "item", "--set", "item=[[Pouch]]", "--add", "contains=[[Rations]] 2");
        // The bedroll 7, ten rations 20, the pouch 1 with its two rations 4: 32, past 30.
        expect(await refused("write", "Zaino di Bran", "--add", "contains=[[Borsa di Bran]]")).toContain("3 free, and Borsa di Bran takes 5");
        await ok("write", "Faretra di Bran", "--type", "item", "--set", "item=[[Quiver]]", "--add", "contains=[[Arrows]] 20");
        expect(await refused("write", "Faretra di Bran", "--add", "contains=[[Arrows]] 1")).toContain("Faretra di Bran holds 1 lb, 0 free");
    });

    it("takes the saddlebags, whose measure the SRD does not give (p. 72), as a container of one's own, and the efficient quiver at its 2 lb (p. 220)", async () => {
        await character("Bran", "Human", "[[Fighter]] 1");
        expect(await ok("write", "Bisacce di Bran", "--type", "item", "--set", "item=[[Saddlebags]]", "--in", "Bran")).not.toContain("nothing of its own");
        await ok("write", "Bisacce di Bran", "--add", "contains=[[Chain Mail]]");
        await ok("write", "Faretra elfica", "--type", "item", "--set", "item=[[Efficient Quiver]]", "--add", "contains=[[Arrows]] 60");
        expect(await ok("show", "Faretra elfica")).toContain("2 lb");
        expect(await ok("validate")).not.toMatch(/Bisacce|Faretra/);
    });
});
