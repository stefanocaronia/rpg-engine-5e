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

    let body = withOurSections(moved([...range(spec), ...(spec.with ?? []).flatMap(range)], spec.move), language.ourSections[file] ?? []);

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
    return { section: { name: headings[0].text, page: body[0].page, id: `${headings[0].text} (p. ${body[0].page})` }, by: "place", body: markdown(shaped), aligned, ours: spec.title };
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

/** A chapter's blocks with a section moved, from its heading to the next heading, before another heading; as they are without one. */
function moved(body, move)
{
    if (move === undefined) {
        return body;
    }

    const at = (heading) => body.findIndex((block) => block.kind === "heading" && block.text === heading[0] && block.page === heading[1]);
    const start = at(move.from);
    const end = body.findIndex((block, index) => index > start && block.kind === "heading");
    const part = body.slice(start, end);
    const rest = body.filter((block) => !part.includes(block));
    const before = rest.indexOf(body[at(move.before)]);
    return [...rest.slice(0, before), ...part, ...rest.slice(before)];
}
