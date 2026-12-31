// The text of the 5e in other languages (D-539, D-542): every page of world/ and chapter of rules/ has its file under translations/<code>, from the official
// translation of the SRD 5.1 in that language (build/translations/index.mjs), but those the translation lacks; a page's file gives only its name, other names players
// use (aliases, T-395) and its text.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { repository } from "./support.ts";

// The pages and chapters without a translated text, and why: the same in every language.
const exceptions: Record<string, string> = {
    "rules/Combat Encounters.md": "from the SRD 5.2.1, which the official translations of the SRD 5.1 lack",
};
const folders = ["world/creatures", "world/items", "world/topics", "rules"];
const languages = readdirSync(join(repository, "translations")).filter((code) => /^[a-z]{2}$/.test(code)).sort();

/** A section of a page and those under it, as build/translations/order.mjs reads them. */
interface Section
{
    children: Section[];
}

interface OrderedPage
{
    path: string;
    name: string;
    english: string;
    translated: string;
}

// By its URL, as the build's scripts have no types.
const { inEnglishOrder, tree } = await import(new URL("../build/translations/order.mjs", import.meta.url).href) as {
    inEnglishOrder: (pages: OrderedPage[], words: Record<string, string>) => OrderedPage[];
    tree: (text: string) => Section;
};

describe("the translations of the 5e (D-542)", () => {
    it("are in Italian, French, German and Spanish", () => {
        expect(languages).toEqual(["de", "es", "fr", "it"]);
    });
});

describe.each(languages)("the text of the 5e in %s (D-542)", (code) => {
    const translations = join(repository, "translations", code);

    it("has a file for every page and rules chapter, but the listed exceptions", () => {
        const missing = folders.flatMap((folder) => files(folder).filter((file) => !existsSync(join(translations, folder, file))).map((file) => `${folder}/${file}`));
        expect(missing).toEqual(Object.keys(exceptions));
        const extra = folders.flatMap((folder) => files(folder, translations).filter((file) => !existsSync(join(repository, folder, file))).map((file) => `${folder}/${file}`));
        expect(extra).toEqual([]);
    });

    it("gives each page only its name and aliases, and a text when the English page has one", () => {
        const wrong = folders.filter((folder) => folder !== "rules").flatMap((folder) =>
            files(folder, translations).flatMap((file) => {
                const translated = pageOf(join(translations, folder, file));
                const english = pageOf(join(repository, folder, file));
                const problems = [
                    ...(Object.keys(translated.fields).every((field) => ["name", "aliases"].includes(field)) ? [] : ["fields other than name and aliases"]),
                    ...(translated.fields.aliases === undefined || isNames(translated.fields.aliases) ? [] : ["aliases that are not a list of names"]),
                    ...(typeof translated.fields.name === "string" && translated.fields.name.trim() !== "" ? [] : ["no name"]),
                    ...((translated.body === "") === (english.body === "") ? [] : [translated.body === "" ? "no text" : "a text the English page lacks"]),
                ];
                return problems.map((problem) => `${folder}/${file}: ${problem}`);
            })
        );
        expect(wrong).toEqual([]);
    });

    it("gives each page the English page's sections, as many under each, and in its order, by which the engine tells which is which (T-645)", () => {
        const pages = folders.filter((folder) => folder !== "rules").flatMap((folder) =>
            files(folder, translations).map((file) => {
                const { fields, body } = pageOf(join(translations, folder, file));
                return { path: `${folder}/${file}`, name: String(fields.name), english: pageOf(join(repository, folder, file)).body, translated: body };
            })
        );
        const { words } = yamlOf<{ words: Record<string, string>; }>(`words/${code}.yaml`);
        const ordered = inEnglishOrder(pages, words);
        expect(pages.filter((page) => shapeOf(tree(page.english)) !== shapeOf(tree(page.translated))).map((page) => page.path)).toEqual([]);
        expect(pages.filter((page, index) => withoutBlankLines(page.translated) !== withoutBlankLines(ordered[index].translated)).map((page) => page.path)).toEqual([]);
    });

    it("gives no two sections of a page the same title, by which the engine would find only the first", () => {
        const twins = folders.filter((folder) => folder !== "rules").flatMap((folder) =>
            files(folder, translations).flatMap((file) => {
                const titles = [...pageOf(join(translations, folder, file)).body.matchAll(/^#+ (.+?)\s*$/gm)].map((match) => match[1].toLowerCase());
                return titles.filter((title, index) => titles.indexOf(title) !== index).map((title) => `${folder}/${file}: ${title}`);
            })
        );
        expect(twins).toEqual([]);
    });

    it("gives each rules chapter a text that opens with its title", () => {
        const wrong = files("rules", translations).filter((file) => !/^# \S/.test(readFileSync(join(translations, "rules", file), "utf8")));
        expect(wrong).toEqual([]);
    });

    it("gives no two pages of a folder the same name, but twins in English, as Shield and Shield (spell)", () => {
        const shared = folders.filter((folder) => folder !== "rules").flatMap((folder) => {
            const byName = new Map<string, string[]>();

            for (const file of files(folder, translations)) {
                const name = String(pageOf(join(translations, folder, file)).fields.name).toLowerCase();
                byName.set(name, [...(byName.get(name) ?? []), file.slice(0, -3)]);
            }

            return [...byName].filter(([, pages]) => pages.length > 1 && new Set(pages.map((page) => page.replace(/ \(.*\)$/, ""))).size > 1).map(([name, pages]) => `${folder}: ${name} (${pages.join(", ")})`);
        });
        expect(shared).toEqual([]);
    });

    it("gives no alias that is another page's name or alias, in any folder", () => {
        const pages = folders.filter((folder) => folder !== "rules").flatMap((folder) => files(folder, translations).map((file) => ({ file: `${folder}/${file}`, fields: pageOf(join(translations, folder, file)).fields })));
        const owners = new Map<string, string[]>();

        for (const page of pages) {
            for (const name of [page.fields.name, ...(isNames(page.fields.aliases) ? page.fields.aliases : [])]) {
                const key = String(name).toLowerCase();
                owners.set(key, [...new Set([...(owners.get(key) ?? []), page.file])]);
            }
        }

        const shared = pages.flatMap((page) => (isNames(page.fields.aliases) ? page.fields.aliases : []).filter((alias) => (owners.get(alias.toLowerCase()) ?? []).length > 1).map((alias) => `${page.file}: ${alias}`));
        expect(shared).toEqual([]);
    });

    it("links every spell list to the spells of its English list", () => {
        const wrong = files("world/topics", translations).filter((file) => file.endsWith(" Spells.md")).filter((file) => {
            const english = links(readFileSync(join(repository, "world", "topics", file), "utf8"));
            const translated = links(readFileSync(join(translations, "world", "topics", file), "utf8"));
            return english.join() !== translated.join();
        });
        expect(wrong).toEqual([]);
    });
});

describe("the widgets of the 5e", () => {
    it("have their titles in every language of its words, as the card of a rest's hit dice shows its own once answered", () => {
        const titles = Object.values(yamlOf<{ widgets: Record<string, { title: string; }>; }>("system.yaml").widgets).map((widget) => widget.title);
        const lists = readdirSync(join(repository, "words")).filter((file) => file !== "en.yaml");
        const lacking = lists.flatMap((file) => titles.filter((title) => !yamlOf<{ words: Record<string, string>; }>(`words/${file}`).words[title]).map((title) => `${file}: ${title}`));
        expect(titles).toContain("Hit Dice");
        expect(lists).toHaveLength(25);
        expect(lacking).toEqual([]);
    });
});

function files(folder: string, root = repository): string[]
{
    const path = join(root, folder);
    return existsSync(path) ? readdirSync(path).filter((file) => file.endsWith(".md")).sort() : [];
}

/** A page's fields and its text, whatever ends its lines. */
function pageOf(path: string): { fields: Record<string, unknown>; body: string; }
{
    const text = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
    const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
    return { fields: (parse(match?.[1] ?? "") ?? {}) as Record<string, unknown>, body: (match?.[2] ?? text).trim() };
}

/** How many sections a section has under it, and each of those in turn. */
function shapeOf(section: Section): string
{
    return `(${section.children.map(shapeOf).join("")})`;
}

function withoutBlankLines(text: string): string
{
    return text.replace(/\n{2,}/g, "\n");
}

/** The pages a text links, sorted. */
function links(text: string): string[]
{
    return [...new Set([...text.matchAll(/\[\[([^\]|]+)/g)].map((match) => match[1]))].sort();
}

/** Whether a field is a list of names, as aliases are. */
function isNames(value: unknown): value is string[]
{
    return Array.isArray(value) && value.length > 0 && value.every((name) => typeof name === "string" && name.trim() !== "");
}

/** A YAML file of the 5e, read. */
function yamlOf<Content>(path: string): Content
{
    return parse(readFileSync(join(repository, path), "utf8")) as Content;
}
