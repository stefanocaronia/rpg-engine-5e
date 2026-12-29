// The headings of a text at the levels of the English one's.

/** A heading in bold just before a table is its caption, a paragraph in bold, as the English pages write it. */
export function captioned(body)
{
    return body.map((block, index) => block.kind === "heading" && block.bold && body[index + 1]?.kind === "table" ? { kind: "paragraph", runs: [{ text: block.text, style: "**" }], page: block.page } : { ...block });
}

/** The levels of a markdown text's headings, in order. */
export function headingLevels(text)
{
    return text.split("\n").flatMap((line) => {
        const match = /^(#{1,6}) /.exec(line);
        return match === null ? [] : [match[1].length];
    });
}

/**
 * Gives each heading a level: the English text's, in order, when it has as many; else by the type of the heading, the largest at the first level the
 * English text has.
 */
export function leveled(headings, levels, fallback)
{
    if (headings.length === levels.length) {
        headings.forEach((heading, index) => (heading.level = levels[index]));
        return true;
    }

    const sizes = [...new Set(headings.map(headingRank))].sort((first, second) => first - second);
    const top = levels.length === 0 ? fallback : Math.min(...levels);
    headings.forEach((heading) => (heading.level = Math.min(6, top + sizes.indexOf(headingRank(heading)))));
    return false;
}

/** A heading's rank by its type: the larger, the lower. */
function headingRank(heading)
{
    return -(heading.size + (heading.bold ? 0.5 : 0));
}
