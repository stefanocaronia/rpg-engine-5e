// What a run of index.mjs reads: the language asked, the blocks of its SRD, and the English pages and chapters its text goes to.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import { readText } from "../pages.mjs";
import { readBlocks, readTranslation } from "./blocks.mjs";
import { plainText } from "./runs.mjs";

const [asked, linesPath] = process.argv.slice(2);

if (asked === undefined || linesPath === undefined || !existsSync(join(import.meta.dirname, "languages", `${asked}.mjs`))) {
    console.error("Usage: node build/translations/index.mjs <it|fr|de|es> <srd51-code.jsonl>, from python -I build/translations/lines.py <SRD_CC_v5.1_CODE.pdf> <srd51-code.jsonl>");
    process.exit(1);
}

export const code = asked;
export const system = join(import.meta.dirname, "..", "..");
export const language = (await import(`./languages/${code}.mjs`)).default;
export const localWords = parse(readFileSync(join(system, "words", `${code}.yaml`), "utf8")).words;

const pdf = readTranslation(linesPath);
export const lines = pdf.lines;
export const blocks = readBlocks(pdf.lines, pdf.fills, language);

movedBlocks(language.movedBlocks ?? []);

for (const block of blocks.filter((one) => one.kind === "heading")) {
    block.size = language.headingSizes[`${block.text} (p. ${block.page})`] ?? block.size;
}

// Our own pages, which no SRD holds, take their translation from ourPages, never from a section of the PDF.
export const english = englishPages().filter((page) => language.ourPages[page.path] === undefined);

/**
 * Moves the paragraphs a PDF sets away from their section to its end, as the gorgon's breath the French SRD sets after the ghoul: each the paragraph that
 * opens with a text on a page, to the end of the section of a heading on a page.
 */
function movedBlocks(moves)
{
    for (const move of moves) {
        const from = blocks.findIndex((block) => block.kind === "paragraph" && block.page === move.from[1] && plainText(block.runs).startsWith(move.from[0]));
        const heading = blocks.findIndex((block) => block.kind === "heading" && block.text === move.to[0] && block.page === move.to[1]);

        if (from === -1 || heading === -1) {
            throw new Error(`No paragraph "${move.from[0]}" on p. ${move.from[1]}, or no heading "${move.to[0]}" on p. ${move.to[1]}, in the ${language.name} SRD: fix movedBlocks in languages/${code}.mjs.`);
        }

        const [block] = blocks.splice(from, 1);
        const end = blocks.findIndex((one, index) => index > heading && one.kind === "heading" && one.size >= 12);
        blocks.splice(end, 0, block);
    }
}

/** The name of a race, class or subclass as the SRD's headings write it. */
export function localName(englishName)
{
    return language.names[englishName] ?? localWords[englishName];
}

/** The system's pages and rules chapters, each with its path, kind, fields and text. */
function englishPages()
{
    const pages = ["creatures", "items", "topics"].flatMap((folder) =>
        readdirSync(join(system, "world", folder)).filter((file) => file.endsWith(".md")).sort().map((file) => {
            const text = readText(join(system, "world", folder, file));
            const [, front, body] = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
            const fields = parse(front) ?? {};
            return { path: `world/${folder}/${file}`, folder, name: file.slice(0, -3), fields, body: body.trim(), kind: kindOf(folder, fields) };
        })
    );
    const rules = readdirSync(join(system, "rules")).filter((file) => file.endsWith(".md")).sort().map((file) => ({
        path: `rules/${file}`,
        folder: "rules",
        name: file.slice(0, -3),
        fields: {},
        body: readText(join(system, "rules", file)).trim(),
        kind: "chapter",
    }));
    return [...pages, ...rules];
}

function kindOf(folder, fields)
{
    if (folder === "creatures") {
        return fields.category === "race" ? "race" : "creature";
    }

    if (folder === "items") {
        return fields.rarity !== undefined ? "magic item" : "gear";
    }

    return { spell: "spell", class: "class", subclass: "subclass", "spell list": "spell list" }[fields.category] ?? "topic";
}
