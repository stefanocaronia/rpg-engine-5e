// The rules chapters, by their place in the SRD.
import { captioned, headingLevels, leveled } from "./headings.mjs";
import { markdown } from "./markdown.mjs";
import { blocks, code, language } from "./source.mjs";

/** A rules chapter's translated text: its blocks from its first heading to the next chapter's, its headings at the English chapter's levels. */
export function chapterMatch(page, sections)
{
    const file = `${page.name}.md`;
    const spec = language.chapters[file];

    if (spec === undefined) {
        return language.exceptions[page.path] === undefined ? undefined : { none: language.exceptions[page.path] };
    }

    const range = (part) => {
        const start = blocks.findIndex((block) => block.kind === "heading" && block.text === part.from[0] && block.page === part.from[1]);
        const end = blocks.findIndex((block, index) => index > start && block.kind === "heading" && block.text === part.to[0] && block.page === part.to[1]);

        if (start === -1 || end === -1) {
            throw new Error(`The chapter ${file} should run from "${part.from[0]}" (p. ${part.from[1]}) to "${part.to[0]}" (p. ${part.to[1]}) in the ${language.name} SRD: fix its place in languages/${code}.mjs.`);
        }

        return blocks.slice(start, end);
    };

    let body = withOurSections((spec.move ?? []).reduce(moved, [...range(spec), ...(spec.with ?? []).flatMap(range)]), language.ourSections[file] ?? []);

    if (spec.without === "magic items") {
        const inItems = new Set(sections.filter((one) => one.kind === "magic item").flatMap((one) => [...one.header, ...one.body]));
        body = body.filter((block) => !inItems.has(block));
    }

    if (spec.title !== undefined) {
        body = [{ kind: "heading", size: 26, bold: false, text: spec.title, page: body[0].page }, ...body];
    }

    // A heading left without text at the end, as Manufatti once its only artifact is a page.
    while (body.at(-1)?.kind === "heading") {
        body = body.slice(0, -1);
    }

    const shaped = captioned(body);
    const headings = shaped.filter((block) => block.kind === "heading");
    const aligned = leveled(headings, headingLevels(page.body), 1);
    headings[0].level = 1;
    return { section: { name: headings[0].text, page: body[0].page, id: `${headings[0].text} (p. ${body[0].page})` }, by: "place", body: opened(markdown(shaped), language.openings[file] ?? {}, file), aligned, ours: spec.title };
}

/**
 * A chapter's blocks with our sections, each a heading and its list: before the first section of the same type whose title comes after it in alphabetical
 * order, or after the last one, up to the next heading of a larger type.
 */
function withOurSections(body, ours)
{
    let result = body;

    for (const our of ours) {
        const siblings = result.filter((block) => block.kind === "heading" && block.size === 12 && !block.bold);
        const key = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        const after = siblings.find((block) => key(block.text) > key(our.title));
        const last = result.indexOf(siblings.at(-1));
        const end = result.findIndex((block, index) => index > last && block.kind === "heading" && block.size > 12);
        const at = after === undefined ? (end === -1 ? result.length : end) : result.indexOf(after);
        const blocks = [{ kind: "heading", size: 12, bold: false, text: our.title, page: siblings.at(-1).page }, ...our.items.map((item) => ({ kind: "item", runs: [{ text: item, style: "" }] }))];
        result = [...result.slice(0, at), ...blocks, ...result.slice(at)];
    }

    return result;
}

/**
 * A chapter's text with a title in bold for each paragraph that has its term after its first words: "La **luce fioca** crea…" is "**Luce fioca.** La luce
 * fioca crea…", as the English "**Dim light** creates…" opens with its own.
 */
function opened(text, openings, file)
{
    return Object.entries(openings).reduce((result, [term, title]) => {
        const paragraphs = result.split("\n\n");
        const found = paragraphs.flatMap((paragraph, index) => {
            const at = paragraph.indexOf(`**${term}**`);
            return at > 0 && at <= 20 && /^\p{L}/u.test(paragraph) ? [index] : [];
        });

        if (found.length !== 1) {
            throw new Error(`The opening "${term}" of ${file} is in ${found.length} paragraphs, not one: fix it in the openings of languages/${code}.mjs.`);
        }

        paragraphs[found[0]] = `**${title}.** ${paragraphs[found[0]].replace(`**${term}**`, term)}`;
        return paragraphs.join("\n\n");
    }, text);
}

/** A chapter's blocks with a section moved, from its heading, or a table's caption, to the next heading, before another heading. */
function moved(body, move)
{
    const at = (heading) => body.findIndex((block) => block.kind === "heading" && block.text === heading[0] && block.page === heading[1]);

    if (at(move.from) === -1 || at(move.before) === -1) {
        throw new Error(`No heading "${move.from[0]}" on p. ${move.from[1]}, or "${move.before[0]}" on p. ${move.before[1]}, in the ${language.name} SRD: fix the chapter's move in languages/${code}.mjs.`);
    }

    const start = at(move.from);
    const end = body.findIndex((block, index) => index > start && block.kind === "heading");
    const part = body.slice(start, end);
    const rest = body.filter((block) => !part.includes(block));
    const before = rest.indexOf(body[at(move.before)]);
    return [...rest.slice(0, before), ...part, ...rest.slice(before)];
}
