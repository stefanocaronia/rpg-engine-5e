// What a page and a section hold, as weighted features, the same on both sides, and how alike two of them are.
import { coins, components, kilograms } from "./readings.mjs";
import { joinRuns } from "./runs.mjs";
import { language, localWords } from "./source.mjs";

// The game's terms in both languages, from words/<code>.yaml and the abilities' names, as a text holds them: Stealth and Furtività, poison and veleno. A
// term in capitals is matched as it is written, as Forza (Strength) apart from forza (force).
const terms = Object.entries({ ...localWords, ...language.abilities })
    .filter(([english, local]) => typeof local === "string" && !/[{}]/.test(english + local) && english.split(" ").length <= 3 && english.length >= 4)
    .map(([english, local]) => [termPattern(english), termPattern(local.split(" (")[0])]);
const englishMeasures = [
    [/(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s+|-)(?:miles?)\b/g, "km", 1.5],
    [/(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s+|-)(?:feet|foot|ft\.?)(?=\W|$)/g, "m", 0.3],
    [/(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s+|-)(?:inch|inches)\b/g, "cm", 2.5],
    [/(\d+(?:,\d{3})*(?:\.\d+)?)(?:\s+|-)(?:pounds?|lb\.?)(?=\W|$)/g, "kg", 0.5],
];

/** The English page's fingerprint, as its translated section's: the fields of its kind. */
export function englishFeatures(page)
{
    const fields = page.fields;

    if (page.kind === "spell") {
        return new Map([
            [`level ${fields["spell-level"] ?? 0}`, 3],
            [`school ${language.spell.schools[fields.school]}`, 3],
            ...(fields.ritual === true ? [["ritual", 2]] : []),
            [`time ${englishTime(fields["casting-time"])}`, 2],
            [`range ${englishRange(fields.range)}`, 2],
            [`components ${components(fields.components ?? "")}`, 2],
            [`duration ${englishDuration(fields.duration)}`, 2],
            ...(fields["spell-lists"] ?? []).map((list) => [`list ${list}`, 1]),
        ]);
    }

    if (page.kind === "magic item") {
        const category = /^(armor|weapon)/.exec(fields.category)?.[1] ?? fields.category;
        const rarity = /^(uncommon|common|very rare|rare|legendary|artifact|varies)$/.test(fields.rarity) ? fields.rarity : "varies";
        return new Map([
            [`category ${category}`, 3],
            [`rarity ${rarity}`, 3],
            ...(fields.attunement !== undefined && fields.attunement !== false ? [["attunement", 2]] : []),
        ]);
    }

    if (page.kind === "creature") {
        return new Map([
            [`size ${fields.size}`, 2],
            [`ac ${fields.ac}`, 2],
            [`hp ${String(fields.hp).split("/")[0]}(${String(fields["hp-dice"] ?? "").replace(/\s+/g, "")})`, 3],
            [`cr ${fields.cr}`, 2],
            ...["str", "dex", "con", "int", "wis", "cha"].map((ability, index) => [`ability ${index} ${fields[ability]}`, 1]),
        ]);
    }

    if (page.kind === "gear") {
        const features = new Map([[`cost ${coins(String(fields.cost ?? ""), false) ?? fields.cost}`, 3], [`weight ${kilograms(String(fields.weight ?? "—"))}`, 2], [`category ${fields.category}`, 2]]);
        const damage = /^(\d+d\d+|\d+)/.exec(String(fields.damage ?? ""))?.[1];

        if (damage !== undefined) {
            features.set(`damage ${damage}`, 2);
        }

        if (fields.bundle !== undefined) {
            features.set(`bundle ${fields.bundle}`, 2);
        }

        if (fields.category === "equipment pack") {
            features.set("category equipment pack", 3);
            features.delete("weight none");
        }

        const armorClass = /^[+]?\d+/.exec(String(fields["armor-class"] ?? ""))?.[0];

        if (armorClass !== undefined) {
            features.set(`ac ${armorClass}`, 2);
        }

        return features;
    }

    return new Map();
}

function englishTime(text = "")
{
    const [amount, ...rest] = text.split(/[ ,]/);
    const unit = rest.join(" ").toLowerCase();
    const units = [["bonus action", "bonus action"], ["action", "action"], ["reaction", "reaction"], ["round", "round"], ["minute", "minute"], ["hour", "hour"], ["day", "day"]];
    return `${amount} ${units.find(([english]) => unit.startsWith(english))?.[1] ?? unit}`;
}

function englishRange(text = "")
{
    const lower = text.toLowerCase();
    const words = ["self", "touch", "sight", "unlimited", "special"];
    const word = words.find((one) => lower.startsWith(one));

    if (word !== undefined) {
        return word;
    }

    const match = /^([\d,]+)\s*(feet|foot|mile|miles)/.exec(lower);
    return match === null ? lower : `${(Number(match[1].replaceAll(",", "")) * (match[2].startsWith("mile") ? 1500 : 0.3)).toFixed(1).replace(/\.0$/, "")}`;
}

function englishDuration(text = "")
{
    const lower = text.toLowerCase();
    const concentration = lower.startsWith("concentration") ? "concentration " : "";
    const amount = /(\d+)\s+(\w+)/.exec(lower);

    if (amount !== null) {
        return `${concentration}${amount[1]} ${["round", "minute", "hour", "day"].find((unit) => amount[2].startsWith(unit)) ?? amount[2]}`;
    }

    return `${concentration}${["instantaneous", "special", "until dispelled or triggered", "until dispelled"].find((word) => lower.startsWith(word)) ?? lower}`;
}

/** The text features of an English page's text. */
export function englishTextFeatures(body, spellNames)
{
    const lines = body.split("\n");
    const italics = [...body.matchAll(/(?<![*\w])\*([^*]+)\*(?![*\w])/g)].map((match) => match[1].trim().toLowerCase()).filter((name) => spellNames.has(name));
    const counts = {
        paragraphs: lines.filter((line) => line.trim() !== "" && !/^(#|- |\||\d+\. |\*\*[^*]+\*\*$)/.test(line)).length,
        items: lines.filter((line) => line.startsWith("- ")).length,
        rows: lines.filter((line) => line.startsWith("|")).length - 2 * lines.filter((line) => /^\|(-+\|)+$/.test(line)).length,
        // A caption in bold is a heading in the translated PDF.
        captions: lines.filter((line) => /^\*\*[^*]+\*\*$/.test(line)).length,
    };
    return textFeatures(body.replace(/[*#|]/g, " "), italics, counts, false);
}

/** The text features of a translated section's blocks, its italics read as the English names of the spells they name. */
export function localTextFeatures(body, spellNames)
{
    const runs = body.flatMap((block) => (block.kind === "table" ? block.rows.flat().flat() : joinRuns(block.runs ?? [])));
    const text = runs.map((run) => run.text).join(" ");
    const italics = runs.filter((run) => run.style === "*").flatMap((run) => run.text.split(language.conjunctions)).map((name) => spellNames.get(name.trim().toLowerCase())).filter((name) => name !== undefined);
    const counts = {
        paragraphs: body.filter((block) => block.kind === "paragraph").length,
        captions: body.filter((block) => block.kind === "heading" && block.bold).length,
        items: body.filter((block) => block.kind === "item").length,
        rows: body.filter((block) => block.kind === "table").reduce((sum, table) => sum + table.rows.length, 0),
    };
    return textFeatures(text, italics, counts, true);
}

/**
 * What a text holds that a translation keeps, as weighted features: its dice, its measures in metric (the translations' 1,5 m for 5 feet, half a kilogram a
 * pound), its other numbers, the spells it names in italics, by their English names, and how many paragraphs, list items and table rows it has.
 */
function textFeatures(text, italics, counts, local)
{
    const features = new Map();

    const add = (key, weight) => {
        let index = 1;

        while (features.has(`${key} #${index}`)) {
            index++;
        }

        features.set(`${key} #${index}`, weight);
    };

    const measures = local ? language.measures : englishMeasures;
    let rest = text.replace(local ? language.dice : /\b(\d*)d(\d+)\b/g, (_, count, faces) => {
        add(`dice ${count || "1"}d${faces}`, 1);
        return " ";
    });

    for (const [pattern, unit, factor] of measures) {
        rest = rest.replace(pattern, (_, number) => {
            add(`measure ${unit} ${Math.round(parsedNumber(number) * factor * 100) / 100}`, 1);
            return " ";
        });
    }

    for (const match of rest.matchAll(/(?<![\d,.])\+?\d+(?![\d,.])/g)) {
        add(`number ${match[0]}`, 0.5);
    }

    for (const [english, translated] of terms) {
        if (local ? translated.test(text) : english.test(text)) {
            features.set(`term ${english.source}`, 1);
        }
    }

    for (const spell of new Set(italics)) {
        features.set(`spell ${spell}`, 2);
    }

    for (const [kind, count] of Object.entries(counts)) {
        features.set(`${kind} ${count}`, 1);
    }

    return features;
}

function parsedNumber(text)
{
    return Number(/,\d{3}\b/.test(text) ? text.replaceAll(",", "") : text.replaceAll(".", "").replace(",", "."));
}

/** A term as a pattern of whole words: as it is written when it opens with a capital, else in any case. */
function termPattern(term)
{
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, /^\p{Lu}/u.test(term) ? "u" : "iu");
}

export function merged(...maps)
{
    return new Map(maps.flatMap((map) => [...(map ?? new Map())]));
}

/** How alike two fingerprints are, from 0 to 1: the weight of what they share over the weight of what either has. */
export function similarity(first, second)
{
    let shared = 0;
    let all = 0;
    const keys = new Set([...first.keys(), ...second.keys()]);

    for (const key of keys) {
        const weight = Math.max(first.get(key) ?? 0, second.get(key) ?? 0);
        all += weight;

        if (first.has(key) && second.has(key)) {
            shared += weight;
        }
    }

    return all === 0 ? 0 : shared / all;
}
