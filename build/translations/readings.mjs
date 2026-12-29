// What the lines of a translated SRD say, in the English pages' terms: a spell's header, an item's type line, a creature's numbers, a price, a weight.
import { plainText } from "./runs.mjs";
import { language } from "./source.mjs";

export function isItalicLine(block)
{
    // A comma in bold italics between italic words, as the German SRD sets some, is italic too.
    return block?.kind === "paragraph" && block.runs.every((run) => run.style === "*" || /^[\s,]*$/.test(run.text));
}

/** A spell's level, school and ritual, from its italic line: "Invocazione di 3° livello", "Trucchetto di Evocazione". */
export function levelOf(text)
{
    return language.spell.header(language.typos[text.trim()] ?? text.trim());
}

export function castingTime(text)
{
    const [amount] = text.split(/[ ,]/);
    return `${amount} ${unitOf(text.slice(amount.length))}`;
}

function unitOf(text)
{
    return language.spell.units.find(([local]) => text.trim().toLowerCase().startsWith(local))?.[1] ?? text.trim().toLowerCase();
}

export function spellRange(text)
{
    const lower = text.toLowerCase();
    const word = language.spell.ranges.find(([local]) => lower.startsWith(local));
    return word?.[1] ?? measure(lower);
}

/** A distance in metres, as the translated SRDs write them: "45 metri", "1,5 km". */
function measure(text)
{
    const match = language.spell.distance.exec(text);
    return match === null ? text : `${Number(match[1].replaceAll(".", "").replace(",", ".")) * (/^k|^c/.test(match[2]) ? 1000 : 1)}`;
}

/** A spell's components in English letters, from the local ones: V, S, M, as the German V, G, M. */
export function components(text, letters = { V: "V", S: "S", M: "M" })
{
    const pattern = new RegExp(`\\b([${Object.keys(letters).join("")}])\\b`, "g");
    return [...text.replace(/\(.*$/, "").matchAll(pattern)].map((match) => letters[match[1]]).join("");
}

export function spellDuration(text)
{
    const lower = text.toLowerCase();
    const concentration = lower.startsWith(language.spell.concentration) ? "concentration " : "";
    const amount = /(\d+)\s+(\p{L}+)/u.exec(lower);

    if (amount !== null) {
        return `${concentration}${amount[1]} ${unitOf(amount[2])}`;
    }

    return `${concentration}${language.spell.durations.find(([local]) => lower.startsWith(local))?.[1] ?? lower}`;
}

/** A magic item's kind, rarity and attunement, from its italic line: "Anello, raro (richiede sintonia)". */
export function itemType(text)
{
    const { type, categories, rarities, varies } = language.magicItem;
    const match = type.exec(text.trim());

    if (match === null) {
        return undefined;
    }

    const category = categories.find(([local]) => match[1].toLowerCase().startsWith(local))?.[1];
    // A rarity by its bonus or its kind, as "non comune (+1), raro (+2) o molto raro (+3)", varies.
    const rarity = varies.test(match[2]) ? "varies" : rarities.find(([local]) => match[2].toLowerCase().startsWith(local))?.[1];
    return category === undefined ? undefined : { category, rarity: rarity ?? match[2], attunement: match[3] !== undefined };
}

/** A creature's size, from its italic line: "Aberrazione Grande, legale malvagio". */
export function creatureType(text)
{
    const words = text.split(",")[0].toLowerCase().split(/[\s(]+/);
    const size = language.creature.size?.(text) ?? words.map((word) => language.creature.sizes.find(([local]) => word.startsWith(local))?.[1]).find((found) => found !== undefined);
    return size === undefined || !text.includes(",") ? undefined : { size };
}

/** A stat block's Armor Class, hit points, challenge and ability scores. */
export function statsOf(body)
{
    const labelled = (label) => {
        const block = body.find((one) => one.kind === "paragraph" && plainText(one.runs).startsWith(label));
        return block === undefined ? "" : plainText(block.runs).slice(label.length).replace(/^\s*:/, "").trim();
    };

    const { creature } = language;
    const end = body.findIndex((block) => block.kind === "paragraph" && creature.afterAbilities.test(plainText(block.runs)));
    const scores = body.slice(0, end).map((block) => (block.kind === "paragraph" ? plainText(block.runs) : "")).join(" ");
    return {
        ac: /^\d+/.exec(labelled(creature.armorClass))?.[0],
        hp: labelled(creature.hitPoints).replace(/\s+/g, "").replace(language.dice, (_, count, faces) => `${count}d${faces}`),
        cr: /^[\d/]+/.exec(labelled(creature.challenge))?.[0],
        abilities: [...scores.matchAll(/(\d+) \([+\-–−]\d+\)/g)].map((match) => match[1]),
    };
}

/** A price in copper pieces, in the SRD's coins or in English ones: "5 mo" is 500, as "5 gp". */
export function coins(text, local = true)
{
    const values = local ? language.gear.coins : { cp: 1, sp: 10, ep: 50, gp: 100, pp: 1000 };
    // A thousand as 1,000, 1.000 or 1 000.
    const match = new RegExp(`^([\\d.]+)\\s*(${Object.keys(values).join("|")})(?!\\p{L})`, "u").exec(text.trim().replace(/,(?=\d{3})/g, ".").replace(/(\d)[\s  ](?=\d{3}(?!\d))/gu, "$1."));
    return match === null ? undefined : Number(match[1].replaceAll(".", "")) * values[match[2]];
}

/** A weight in kilograms, as the translated SRDs give half a kilogram a pound: "1,5 kg", or "3 lb" in English. */
export function kilograms(text)
{
    const match = /^(?:(\d+) )?(\d+(?:[,.]\d+)?|\d+\/\d+)\s*(kg|lb|g)\b/.exec(text.trim());

    if (match === null) {
        return "none";
    }

    const [numerator, denominator] = match[2].replace(",", ".").split("/").map(Number);
    const value = Number(match[1] ?? 0) + (denominator === undefined ? numerator : numerator / denominator);
    return `${match[3] === "lb" ? value / 2 : match[3] === "g" ? value / 1000 : value}`;
}
