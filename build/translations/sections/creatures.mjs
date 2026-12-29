// The stat blocks, and the variants set beside them.
import { creatureType, isItalicLine, statsOf } from "../readings.mjs";
import { plainText } from "../runs.mjs";
import { blocks, language } from "../source.mjs";
import { section, startsOf } from "./section.mjs";

// The stat blocks (the bestiary and the appendices MM-A and MM-B): a name in bold, then size, type and alignment in italics, then Armor Class.
export function creatureSections()
{
    return language.pages.creatures.flatMap((pages) =>
        // A stat block ends at the next heading but its own actions and reactions, at 11 pt in bold: a family's, as the red dragon, or a variant's sidebar.
        startsOf(pages, (block, next) =>
            block.kind === "heading" && block.bold && block.size === 12 && isItalicLine(next) && creatureType(plainText(next.runs)) !== undefined, (block) =>
            block.kind === "heading" && !(block.bold && block.size === 11)).map(({ start, body }) => {
                const type = creatureType(plainText(body[0].runs));
                const stats = statsOf(body);
                const features = new Map([[`size ${type.size}`, 2], [`ac ${stats.ac}`, 2], [`hp ${stats.hp}`, 3], [`cr ${stats.cr}`, 2], ...stats.abilities.map((score, index) => [`ability ${index} ${score}`, 1])]);
                return section("creature", start, body, features);
            })
    ).concat(variantSections());
}

/** The variants of a creature, each a section the page of its creature takes after its own text. */
function variantSections()
{
    return Object.entries(language.variants).map(([title, creature]) => {
        const index = blocks.findIndex((block) => block.kind === "heading" && block.text === title);
        const end = blocks.findIndex((block, at) => at > index && block.kind === "heading" && block.size >= 12);
        return { ...section("variant", blocks[index], blocks.slice(index + 1, end), new Map()), of: creature };
    });
}
