// A section of the SRD: its kind, its name and place, its blocks, and what it holds, as weighted features.
import { blocks } from "../source.mjs";

/** A section by its heading, with its blocks and its features. */
export function section(kind, heading, body, features)
{
    return { kind, name: heading.text, page: heading.page, id: `${heading.text} (p. ${heading.page})`, body, features };
}

/** Each section of a kind on its pages: from a block that starts one, to the next that does, or one that ends it, by default a heading of a section above it. */
export function startsOf(pages, starts, ends = (block, start) => block.kind === "heading" && !block.bold && block.size >= 14 && block.size > start.size)
{
    const indexes = [];

    for (const [index, block] of blocks.entries()) {
        if (block.page >= pages.first && block.page <= pages.last && starts(block, blocks[index + 1])) {
            indexes.push(index);
        }
    }

    return indexes.map((index, at) => {
        const limit = indexes[at + 1] ?? blocks.findIndex((block, other) => other > index && block.page > pages.last);
        const end = blocks.findIndex((block, other) => other > index && other < limit && ends(block, blocks[index]));
        return { start: blocks[index], body: blocks.slice(index + 1, end === -1 ? limit : end) };
    });
}
