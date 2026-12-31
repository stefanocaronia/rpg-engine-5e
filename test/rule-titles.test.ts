// The titles of the translated chapters of rules/, by which the rules command finds a section (T-630): the same as the English chapter's, each under the same
// section. The official translations write some otherwise, a term after a paragraph's first words or a table at the end of its chapter: the openings and the
// moves of build/translations/languages/<code>.mjs put them back.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { TestCampaign } from "rpg-engine/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { commandsOf, fifthEdition, repository } from "./support.ts";

/** A title and those under it, as the engine cuts a chapter (RUL-1): a heading, a bold opening of a paragraph, the bold caption of a table. */
interface Title
{
    title: string;
    level: number;
    under: Title[];
}

// A title the translations have and the English chapter leaves in plain type, as a title cannot hold a slash (LICENSE.md): X/Day, in Limited Usage.
const plainInEnglish: Record<string, { wrong: string; right: string; }> = {
    "Monsters.md": { wrong: "\nX/Day. ", right: "\n***X/Day.*** " },
};

const light = {
    de: { dim: "Dämmriges Licht", bright: "Helles Licht" },
    es: { dim: "Luz tenue", bright: "Luz brillante" },
    fr: { dim: "Lumière faible", bright: "Lumière vive" },
    it: { dim: "Luce fioca", bright: "Luce intensa" },
};

describe.each(Object.entries(light))("the titles of the rules in %s", (code, titles) => {
    let campaign: TestCampaign;
    const { ok } = commandsOf(() => campaign);
    const folder = join(repository, "translations", code, "rules");

    beforeAll(async () => {
        campaign = await fifthEdition({ language: code, play: false });
    });

    afterAll(() => campaign.close());

    it.each(readdirSync(folder).filter((file) => existsSync(join(repository, "rules", file))))("are the English ones in %s, in whatever order", (file) => {
        const lost = plainInEnglish[file];
        const text = textOf(join(repository, "rules", file));
        const english = titlesOf(lost === undefined ? text : text.replace(lost.wrong, lost.right));
        const translated = titlesOf(textOf(join(folder, file)));
        expect({ lacking: unlike(english, translated), extra: unlike(translated, english) }).toEqual({ lacking: [], extra: [] });
    });

    it("find the light by its English names and by the language's own", async () => {
        for (const [name, title] of [["Dim light", titles.dim], [titles.dim, titles.dim], ["Bright light", titles.bright], [titles.bright, titles.bright]]) {
            const [first] = /^.+ \(5e\):$/m.exec(await ok("rules", name)) ?? [];
            expect(first, name).toMatch(new RegExp(` › ${title} \\(5e\\):$`));
        }
    });
});

function textOf(path: string): string
{
    return readFileSync(path, "utf8").replaceAll("\r\n", "\n");
}

/** Every title of a chapter, the outer ones first. */
function titlesOf(text: string): Title[]
{
    const all: Title[] = [];
    const open: Title[] = [];
    let heading = 0;

    for (const paragraph of text.split(/\n\n+/)) {
        const [, marks, headed] = /^(#{1,6}) (.+)/.exec(paragraph) ?? [];
        const bold = /^(\*{2,3})([^*\n]+)\1(?=[.:,]?\s+\S|$)/.exec(paragraph)?.[2];
        heading = marks?.length ?? heading;
        const title = headed ?? bold;

        if (title === undefined) {
            continue;
        }

        const one = { title, level: marks === undefined ? heading + 1 : heading, under: [] };

        while ((open.at(-1)?.level ?? 0) >= one.level) {
            open.pop();
        }

        open.at(-1)?.under.push(one);
        open.push(one);
        all.push(one);
    }

    return all;
}

/** The titles of a chapter without one in the other of the same level, with the same levels under it, whatever their order. */
function unlike(titles: Title[], others: Title[]): string[]
{
    const shapes = others.map(shapeOf);
    return titles.filter((title) => {
        const index = shapes.indexOf(shapeOf(title));
        return index === -1 || shapes.splice(index, 1).length === 0;
    }).map((title) => `${"#".repeat(title.level)} ${title.title}`);
}

function shapeOf(title: Title): string
{
    return `${title.level}(${title.under.map(shapeOf).sort().join()})`;
}
