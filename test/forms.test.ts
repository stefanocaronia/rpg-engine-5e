// A druid's beast (Druid, Wild Shape; rpg-engine T-688): an effect that names the creature takes its statistics from its page, keeps the druid's mind and what of
// its skills is better, holds the beast's hit points apart, and at 0 gives back the druid with the damage that went past.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { TestCampaign } from "rpg-engine/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { commandsOf, fifthEdition } from "./support.ts";

let campaign: TestCampaign;
const { ok } = commandsOf(() => campaign);

beforeEach(async () => {
    campaign = await fifthEdition({ language: "it" });
    await ok("advance", "--to", "day 1, 18:00");
    // A druid of the 5th level: 10 to hit points from Con +2, Perception +6 and Stealth +5 proficient, Wis +3, Dex +2.
    await ok(
        "write",
        "Elvira",
        "--type",
        "character",
        "--set",
        "role=pc",
        "--set",
        "classes=[[Druid]] 5",
        "--set",
        "str=10",
        "--set",
        "dex=14",
        "--set",
        "con=14",
        "--set",
        "int=12",
        "--set",
        "wis=16",
        "--set",
        "cha=8",
        "--set",
        "hp-base=28",
        "--set",
        "hp=38/38",
        "--set",
        "speed=30 ft",
        "--set",
        "skill-proficiencies=[Perception, Stealth]",
    );
});

afterEach(() => campaign.close());

describe("a form by its creature (Druid, Wild Shape)", () => {
    it("takes the bear's hit points, armor class, body and speeds, and keeps the druid's mind and better bonuses", async () => {
        const said = await ok("effect", "add", "Elvira", "Orsa nera", "--for", "2h", "--set", "creature=[[Black Bear]]");
        expect(said).toContain("hp 38/38 → 19/19");
        expect(said).toContain("ac 12 → 11");
        expect(said).toContain("str 10 → 15");
        expect(said).toContain("speed 30 ft → 40 ft");
        expect(said).toContain("Its attacks and traits are on its page: show Black Bear.");
        const sheet = await ok("show", "Elvira");
        expect(sheet).toMatch(/wis 16/);
        // The bear's Perception +3 is lower than the druid's +6.
        expect(sheet).toMatch(/perception \+6/);
        expect(await ok("validate")).not.toContain("does not count");
    });

    it("takes a skill whose bonus is the beast's higher, in the campaign's language too, and a spell's mind beside it", async () => {
        await ok("write", "Elvira", "--set", "skill-proficiencies=[Perception]");
        // The cat's Stealth +4 against the druid's +2 with the cat's own Dex 15.
        const said = await ok("effect", "add", "Elvira", "Gatta", "--for", "1h", "--set", "creature=Gatto", "--set", "int=3");
        expect(said).toContain("hp 38/38 → 2/2");
        expect(said).toContain("int 12 → 3");
        expect(await ok("show", "Elvira")).toMatch(/stealth \+4/);
    });

    it("gives the druid back at 0, with what went past", async () => {
        await ok("effect", "add", "Elvira", "Orsa nera", "--for", "2h", "--set", "creature=[[Black Bear]]");
        await ok("change", "Elvira", "hp", "--by=-22");
        const after = await ok("show", "Elvira");
        expect(after).toContain("hp 35/38");
        expect(after).not.toContain("Orsa nera");
    });

    it("says of an effect called as a creature, which gives nothing, how to take its form", async () => {
        expect(await ok("effect", "add", "Elvira", "Black Bear", "--for", "3h")).toContain("Black Bear is a creature: if Elvira takes its form, add it again with set creature=[[Black Bear]], which gives its hp, ac and the rest");
    });

    it("can be taken from the beasts of the system, one in four: the line of its effect holds", async () => {
        const folder = join(import.meta.dirname, "..", "world", "creatures");
        // The races have no hit points: no form of theirs.
        const beasts = readdirSync(folder).filter((file) => /^category: beast$/m.test(readFileSync(join(folder, file), "utf8"))).map((file) => file.replace(/\.md$/, "")).filter((_, index) => index % 4 === 0);
        expect(beasts.length).toBeGreaterThan(15);

        for (const name of beasts) {
            await ok("effect", "add", "Elvira", "Forma", "--set", `creature=[[${name}]]`);
        }

        expect(await ok("validate")).not.toContain("Forma");
    });
});
