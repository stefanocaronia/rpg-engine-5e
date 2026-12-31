// Writes the text of the 5e's pages and rules chapters in a language into translations/<code>, from the official translation of the SRD 5.1 in it (CC BY
// 4.0): node build/translations/index.mjs <code> <srd51-code.jsonl>, from lines.py; languages/<code>.mjs says where the parts of that PDF are and the words it
// writes them with. Each page of world/ gets translations/<code>/world/<folder>/<its file>: its name, the SRD's, and its text, its sections in the English order;
// each chapter of rules/ gets translations/<code>/rules/<its file>. A translated SRD sorts its lists by its own names, so a page is matched to its section by
// what it holds (D-542): a spell by its header, a creature by its stat block, an item by its table row or type line; races, classes and chapters by their
// place. matches/<code>.json keeps every match, with those fixed by hand ("by": "hand"), which a run keeps, and those a run is not sure of ("uncertain"),
// which it prints.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pageText } from "../pages.mjs";
import { chapterMatch } from "./chapters.mjs";
import { matched, ordered } from "./matching.mjs";
import { inEnglishOrder } from "./order.mjs";
import { allSections } from "./sections/index.mjs";
import { code, english, language, localWords, system } from "./source.mjs";
import { pageTranslation } from "./texts.mjs";

const target = join(system, "translations", code);
const tablePath = join(import.meta.dirname, "matches", `${code}.json`);
const before = existsSync(tablePath) ? JSON.parse(readFileSync(tablePath, "utf8")) : {};
const sections = allSections();
const matches = matched(english, sections, before);
const written = writeTranslations(english, matches, sections);
writeOurPages();
writeFileSync(tablePath, `${JSON.stringify(tableOf(matches, sections), undefined, 2)}\n`);
report(english, written);

/** Writes translations/<code> anew: a file for each page and chapter matched; the paths written. */
function writeTranslations(pages, matches, sections)
{
    rmSync(target, { recursive: true, force: true });
    const texts = [];

    for (const page of pages) {
        const match = page.kind === "chapter" ? chapterMatch(page, sections) : matches.get(page.path);

        if (match === undefined || match.none !== undefined || match.section === undefined) {
            continue;
        }

        const { name, body: text } = page.kind === "chapter" ? { name: undefined, body: match.body } : pageTranslation(page, match.section, sections, matches);
        texts.push({ path: page.path, kind: page.kind, name, english: page.body, translated: corrected(page.path, text) });
    }

    const inOrder = inEnglishOrder(texts.filter((text) => text.kind !== "chapter"), localWords);

    for (const { path: file, name, translated: body } of [...inOrder, ...texts.filter((text) => text.kind === "chapter")]) {
        const path = join(target, file);
        mkdirSync(join(path, ".."), { recursive: true });
        // A name the SRD gives two pages, as the German Anhänger der Gesundheit, is ours for one of them, as its text names it.
        const renamed = language.renames?.[file]?.name ?? name;
        const aliases = language.aliases?.[file];
        writeFileSync(path, name === undefined ? `${body}\n` : pageText({ name: renamed, ...(aliases === undefined ? {} : { aliases }) }, body));
    }

    return texts.map((text) => text.path);
}

/** Our own pages, as gear.mjs's ourGear: each its name and line in this language from ourPages of languages/<code>.mjs, with its aliases. */
function writeOurPages()
{
    for (const [path, page] of Object.entries(language.ourPages)) {
        if (!existsSync(join(system, path))) {
            throw new Error(`ourPages of languages/${code}.mjs translates ${path}, which is no page of the system: fix its path or remove it.`);
        }

        const aliases = language.aliases?.[path];
        mkdirSync(join(target, path, ".."), { recursive: true });
        writeFileSync(join(target, path), pageText({ name: page.name, ...(aliases === undefined ? {} : { aliases }) }, page.body));
    }
}

/** A file's text with the errata of the SRD corrected; an erratum whose wrong text is not there throws, as the PDF or the build changed. */
function corrected(path, text)
{
    // The full stop of a title that the PDF sets after its bold, as the French golems' Absorption, opens no paragraph.
    let result = text.replace(/^\. /gm, "");

    for (const erratum of language.errata.filter((one) => one.file === path)) {
        if (!result.includes(erratum.wrong)) {
            throw new Error(`The erratum of ${path} finds no "${erratum.wrong}": fix it in the errata of languages/${code}.mjs.`);
        }

        result = result.replaceAll(erratum.wrong, erratum.right);
    }

    // A part of a page the SRD lacks, in our words, after the part it follows in English: the German erinyes' longbow.
    for (const feature of (language.ourFeatures ?? []).filter((one) => one.file === path)) {
        const at = result.indexOf(`${feature.after}\n`);

        if (at === -1) {
            throw new Error(`The page ${path} has no "${feature.after}" for our part to follow: fix ourFeatures in languages/${code}.mjs.`);
        }

        const end = result.indexOf("\n\n#", at);
        result = end === -1 ? `${result}\n\n${feature.text}` : `${result.slice(0, end)}\n\n${feature.text}${result.slice(end)}`;
    }

    return result;
}

/** The table of matches as matches/<code>.json keeps it, by English path: the translated heading and its page, how it was matched, and why it is uncertain. */
function tableOf(matches, sections)
{
    const entries = [...matches].sort(([first], [second]) => ordered(first, second)).map(([path, match]) => [
        path,
        match.none !== undefined
            ? { none: match.none, by: match.by }
            : { [code]: match.section.name, page: match.section.page, by: match.by, ...(match.uncertain === undefined ? {} : { uncertain: match.uncertain }) },
    ]);
    const chapterEntries = english.filter((page) => page.kind === "chapter").map((page) => {
        const match = chapterMatch(page, sections);
        return [
            page.path,
            match?.none !== undefined
                ? { none: match.none, by: "place" }
                : {
                    [code]: match.section.name,
                    page: match.section.page,
                    by: "place",
                    ...(match.aligned ? {} : { uncertain: "its headings are not as many as the English chapter's" }),
                    ...(match.ours === undefined ? {} : { title: `ours: the ${language.name} SRD has no title for this chapter` }),
                },
        ];
    });
    const exceptionEntries = Object.entries(language.exceptions).filter(([path]) => !path.startsWith("rules/")).map(([path, reason]) => [path, { none: reason, by: "hand" }]);
    return Object.fromEntries([...entries, ...chapterEntries, ...exceptionEntries].sort(([first], [second]) => ordered(first, second)));
}

/**
 * What a run wrote, the pages without a translated text, and what it is not sure of: the matches and chapters matches/<code>.json marks, and the pages
 * whose English text has no translated one.
 */
function report(pages, written)
{
    const missing = pages.filter((page) => !written.includes(page.path) && language.exceptions[page.path] === undefined);
    const table = JSON.parse(readFileSync(tablePath, "utf8"));
    const uncertain = Object.entries(table).filter(([, entry]) => entry.uncertain !== undefined || entry.title !== undefined).map((
        [path, entry],
    ) => [path, { section: { id: `${entry[code]} (p. ${entry.page})` }, uncertain: entry.uncertain ?? entry.title }]);
    const empty = written.filter((path) => path.startsWith("world/") && pages.find((page) => page.path === path).body !== "" && /^---\n[\s\S]*?\n---\n?\s*$/.test(readFileSync(join(target, path), "utf8")));
    const folders = ["world/creatures", "world/items", "world/topics", "rules"].map((folder) => `${folder} ${written.filter((path) => path.startsWith(`${folder}/`)).length}`);
    console.log(`${written.length} translations written: ${folders.join(", ")}.`);
    console.log(`${uncertain.length} to check${uncertain.length === 0 ? "." : ":"}`);

    for (const [path, match] of uncertain) {
        console.log(`  ${path} → ${match.section.id}: ${match.uncertain}`);
    }

    if (missing.length > 0) {
        console.log(`${missing.length} pages without a ${language.name} text: ${missing.map((page) => page.path).join(", ")}`);
    }

    if (empty.length > 0) {
        console.log(`${empty.length} pages with an English text but no ${language.name} one: ${empty.join(", ")}`);
    }
}
