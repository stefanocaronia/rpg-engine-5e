// The magic items, and the equipment: the rows of its tables and its packs, with their descriptions.
import { coins, isItalicLine, itemType, kilograms } from "../readings.mjs";
import { plainText, trimmedRuns } from "../runs.mjs";
import { blocks, code, language } from "../source.mjs";
import { section, startsOf } from "./section.mjs";

// The magic items (pp. 237–291): a heading, then its kind and rarity in italics.
export function magicItemSections()
{
    return startsOf(language.pages.magicItems, (block, next) => block.kind === "heading" && !block.bold && block.size >= 12 && isItalicLine(next) && itemType(plainText(next.runs)) !== undefined)
        .map(({ start, body }) => {
            const type = itemType(plainText(body[0].runs));
            const features = new Map([[`category ${type.category}`, 3], [`rarity ${type.rarity}`, 3], ...(type.attunement ? [["attunement", 2]] : [])]);
            return { ...section("magic item", start, body.slice(1), features), header: [start, body[0]] };
        });
}

// The equipment: every row of its tables, with its description, the run-in title of its name, of the first part of its name or of its group.
export function gearSections()
{
    const { pages, gear } = language;
    const chapter = blocks.filter((block) => block.page >= pages.equipment.first && block.page <= pages.equipment.last);
    const descriptions = descriptionsOf(chapter);
    const rows = chapter.filter((block) => block.kind === "table" && block.header !== undefined).flatMap((table) => tableItems(table, chapter));
    const packs = chapter.filter((block) => block.kind === "paragraph" && block.runs[0]?.style === "***" && gear.pack.test(block.runs[0].text.trim()));
    const healing = descriptions.get(titleKey(gear.healing.title));

    if (healing === undefined) {
        throw new Error(`No description "${gear.healing.title}" in the ${language.name} SRD's equipment: fix gear.healing in languages/${code}.mjs.`);
    }

    return [
        ...rows.map((row) => {
            const key = [gear.describedBy[row.name], gear.describedBy[row.group], ...namePrefixes(row.name), row.group].filter((title) => title !== undefined).map(titleKey).find((title) => descriptions.has(title));
            return { ...section("gear", { text: row.name, page: row.page }, descriptions.get(key) ?? [], row.features), name: language.gear.name?.(row.name) ?? itemName(row.name), describedBy: key };
        }),
        ...packs.map((block) => {
            const [, name, cost] = gear.pack.exec(block.runs[0].text.trim());
            const body = [{ ...block, runs: trimmedRuns(block.runs.slice(1)) }];
            return section("gear", { text: name, page: block.page }, body, new Map([[`cost ${coins(cost)}`, 3], ["category equipment pack", 3]]));
        }),
        // Of the gear's potion of healing, the magic item's page takes its sentence on drinking it, as the English page (magic-items.mjs).
        {
            ...section("joined", { text: gear.healing.title, page: healing[0].page }, [{ ...healing[0], runs: [{ text: gear.healing.sentence.exec(plainText(healing[0].runs))[0], style: "" }] }], new Map()),
            joins: "world/items/Potion of Healing.md",
        },
    ];
}

/** The paragraphs under each run-in title of the equipment, up to the next title or heading or table, by the title's key. */
function descriptionsOf(chapter)
{
    const result = new Map();
    let paragraphs;

    for (const block of chapter) {
        const title = block.kind === "paragraph" && block.runs[0]?.style === "***" ? block.runs[0].text.trim().replace(language.runInEnd, "") : undefined;

        if (title !== undefined) {
            paragraphs = [{ ...block, runs: trimmedRuns(block.runs.slice(1)) }];
            result.set(titleKey(title), paragraphs);
        } else if (block.kind === "paragraph" && paragraphs !== undefined) {
            paragraphs.push(block);
        } else {
            paragraphs = undefined;
        }
    }

    return result;
}

/** The items of a table of the equipment: each row with a cost, its name, the group above it and its fingerprint (cost, weight, damage, Armor Class). */
function tableItems(table, chapter)
{
    const columns = table.header.map((cell) => plainText(cell).toLowerCase());
    const caption = chapter[chapter.indexOf(table) - 1];
    const categories = language.gear.tables[caption?.kind === "heading" ? caption.text : ""];

    if (categories === undefined) {
        return [];
    }

    let group;
    return table.rows.flatMap((row) => {
        const cells = row.map(plainText);

        if (cells.slice(1).every((cell) => cell === "")) {
            group = cells[0];
            return [];
        }

        // The rows of a group are indented, with a space before their name; the first row without it ends the group.
        if (!/^\s/.test(row[0][0]?.text ?? "")) {
            group = undefined;
        }

        const names = language.gear.columns;
        const value = (name) => cells[columns.findIndex((column) => column.startsWith(name))] ?? "";
        // A price without coins, as the French Barde's 4, is a multiple of another's: ×4.
        const cost = coins(value(names.cost)) ?? value(names.cost).replace(/^[x×]?\s*(\d+)$/, "×$1");

        // A row without a price, as Veicoli (terrestri o acquatici), sends to another table; Bardatura costs ×4.
        if (typeof cost === "string" && !cost.startsWith("×")) {
            return [];
        }

        const category = [categories[group] ?? categories[""]].flat();
        const bundle = /\((\d+)\)$/.exec(cells[0])?.[1];
        const features = new Map([...(bundle === undefined ? [] : [[`bundle ${bundle}`, 2]]), [`cost ${cost}`, 3], [`weight ${kilograms(value(names.weight))}`, 2], ...category.map((one) => [`category ${one}`, 2])]);
        const damage = /^(\d+d\d+|\d+)/.exec(value(names.damage).replace(language.dice, (_, count, faces) => `${count}d${faces}`))?.[1];

        if (damage !== undefined) {
            features.set(`damage ${damage}`, 2);
        }

        const armorClass = /^[+]?\d+/.exec(value(names.armorClass))?.[0];

        if (armorClass !== undefined) {
            features.set(`ac ${armorClass}`, 2);
        }

        return [{ name: language.gear.composedGroups.includes(group) ? `${group} ${cells[0].toLowerCase()}` : cells[0], group, page: table.page, features }];
    });
}

/** A row's name and its shorter beginnings, by words, as its description may be under one: Corda di Canapa (15 metri) is described under Corda. */
function namePrefixes(name)
{
    const words = name.replace(/ \(.*\)$/, "").split(",")[0].split(" ");
    const prefixes = words.map((_, index) => words.slice(0, words.length - index).join(" "));
    // Where the parentheses name a kind, as the German Laterne (abdeckbar), the whole name first.
    return language.gear.kindsInParentheses ? [name, ...prefixes] : prefixes;
}

/**
 * An item's name as the SRD's text writes it, from its table row: without what it measures in parentheses, its kind after the comma joined to it, and
 * in lower case but its first letter, as the tables capitalize their words: "Corda di Canapa (15 metri)" is Corda di canapa, "Abito, Comune" Abito comune.
 */
function itemName(row)
{
    const name = row.replace(/ \([^)]*\)$/, "").replace(/, /g, " ");
    return `${name.charAt(0).toUpperCase()}${name.slice(1).toLowerCase()}`;
}

function titleKey(title)
{
    return (language.gear.kindsInParentheses ? title : title.replace(/ \(.*\)$/, "")).replaceAll("’", "'").toLowerCase().trim();
}
