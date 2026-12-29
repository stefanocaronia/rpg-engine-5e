// A page's translated name and text, from its section, in the shape of the English page's.
import { captioned, headingLevels, leveled } from "./headings.mjs";
import { blockText, markdown } from "./markdown.mjs";
import { creatureType, isItalicLine } from "./readings.mjs";
import { joinRuns, plainText, runsText, trimmedRuns } from "./runs.mjs";
import { language, localName } from "./source.mjs";

/** A page's translated name and text, from its section among all the sections, with the matches of the pages its links name. */
export function pageTranslation(page, section, sections, matches)
{
    if (page.kind === "creature") {
        return { name: section.name, body: creatureText(page, section, sections) };
    }

    if (page.kind === "race") {
        return { name: section.name, body: raceText(page, section) };
    }

    if (page.kind === "spell list") {
        return { name: section.name, body: spellListText(page, section, matches) };
    }

    // Only the text the English page has: an item of a table without one, as a weapon, has none in translation either.
    if (page.body === "") {
        return { name: section.name, body: "" };
    }

    const joined = sections.filter((one) => one.joins === page.path).flatMap((one) => one.body);
    const extra = Object.entries(language.ourLines).filter(([line]) => page.body.includes(line)).map(([, line]) => ({ kind: "paragraph", runs: [{ text: line, style: "" }] }));
    return { name: section.name, body: bodyText([...section.body, ...joined, ...extra], page.body) };
}

/** A text's blocks as markdown, with its captions in bold and its headings at the levels of the English text's, in order. */
function bodyText(body, englishBody)
{
    const shaped = quotedStatBlocks(captioned(body));
    leveled(shaped.filter((block) => block.kind === "heading"), headingLevels(englishBody), 3);
    return markdown(shaped);
}

/**
 * A stat block set inside a text, as the giant fly of a figurine, as the English pages write it: a quotation of its name in bold, its lines, its abilities as a
 * table and its Azioni in bold, up to the text again, in Cambria where the stat block is in Calibri.
 */
function quotedStatBlocks(body)
{
    const result = [];
    const names = language.creature.abilities.join("|");
    const abilityLine = new RegExp(`^(${names})( (${names}))*$`);
    let quoting = false;
    let abilities;

    for (const [index, block] of body.entries()) {
        const next = body[index + 1];
        const starts = block.kind === "heading" && block.bold && block.size === 12 && isItalicLine(next) && creatureType(plainText(next.runs)) !== undefined;
        quoting = starts || (quoting && (block.font === "Calibri" || (block.kind === "heading" && block.bold && block.size === 11)));

        if (starts) {
            abilities = undefined;
        }

        if (!quoting) {
            result.push(block);
            continue;
        }

        const text = block.kind === "heading" ? block.text : plainText(block.runs ?? []);

        if (block.kind === "paragraph" && abilityLine.test(text)) {
            abilities ??= { kind: "table", quoted: true, header: [], rows: [[]], columns: [] };

            if (abilities.header.length === 0) {
                result.push(abilities);
            }

            for (const ability of text.split(" ")) {
                abilities.header.push([{ text: ability, style: "" }]);
                abilities.columns.push({});
            }
        } else if (abilities !== undefined && abilities.rows[0].length < 6 && block.kind === "paragraph" && /^(\d+ \([+\-–−]\d+\)\s*)+$/.test(text)) {
            abilities.rows[0].push(...[...text.matchAll(/\d+ \([+\-–−]\d+\)/g)].map((match) => [{ text: match[0], style: "" }]));
        } else {
            result.push(block.kind === "heading" ? { kind: "paragraph", quoted: true, runs: [{ text: block.text, style: "**" }] } : { ...block, quoted: true });
        }
    }

    return result;
}

/** A creature's text: its description, then its traits, actions, reactions and legendary actions, each with a heading of its own, as the English page. */
function creatureText(page, section, sections)
{
    const { creature } = language;
    const challenge = section.body.findIndex((block) => block.kind === "paragraph" && plainText(block.runs).startsWith(creature.challenge));
    const after = captioned(section.body.slice(challenge + 1));
    const description = after.filter((block) => block.kind === "paragraph" && block.font === "Cambria");
    const parts = [{ title: creature.traits, blocks: [] }];

    for (const block of after.filter((one) => !description.includes(one))) {
        if (block.kind === "heading" && block.bold && block.size === 11) {
            parts.push({ title: block.text, blocks: [] });
        } else {
            parts.at(-1).blocks.push(block);
        }
    }

    const lines = [...description.map(blockText)];

    for (const part of parts.filter((one) => one.blocks.length > 0)) {
        lines.push(`## ${part.title}`);
        // The options of the legendary actions are in bold, the features in bold italics: a breath's kinds, in bold, stay paragraphs of their action.
        lines.push(...featureLines(part.blocks, [creature.legendaryActions, creature.traits].includes(part.title) ? ["***", "**"] : ["***"]));
    }

    const variant = sections.find((one) => one.kind === "variant" && one.of === page.name);

    if (variant !== undefined) {
        lines.push(`## ${variant.name}`, markdown(variant.body));
    }

    return lines.join("\n\n").replace(/\n\n(?=- )/g, (match, offset, text) => (text.slice(0, offset).split("\n").at(-1).startsWith("- ") ? "\n" : match));
}

/** Run-in features as headings with their text: "***Anfibio.*** L'aboleth…" becomes ### Anfibio, then its text; a spell list's lines are list items. */
function featureLines(body, styles = ["***"])
{
    const lines = [];
    let open;

    for (const block of body) {
        const runs = joinRuns(block.runs ?? []);
        const first = runs[0];
        // A title in bold italics, with its full stop or without, as Nube fetida (1/giorno); one in bold only with it.
        const runIn = block.kind === "paragraph" && styles.includes(first?.style) && (first.style === "***" || language.runInEnd.test(first.text.trim())) && runs.length > 1;

        if (runIn) {
            const title = first.text.trim().replace(language.runInEnd, "").replace(/\s+/g, " ");
            const text = runsText(trimmedRuns(runs.slice(1)));
            open = { heading: `### ${title}`, text: [text] };
            lines.push(open);
        } else if (block.kind === "paragraph" && language.creature.spellItems.test(plainText(block.runs))) {
            (open?.text ?? lines).push(`- ${spellItem(runsText(block.runs))}`);
        } else if (open !== undefined) {
            open.text.push(blockText(block));
        } else {
            lines.push(blockText(block));
        }
    }

    return lines.map((line) => (typeof line === "string" ? line : `${line.heading}\n${joinedText(line.text)}`));
}

/** A stat block's line of spells, each spell in italics of its own where the SRD sets two in one, as the German *Einflüsterung, Nebelschritt*. */
function spellItem(text)
{
    const split = (match, inner) => inner.split(/,\s*/).filter((name) => name.trim() !== "").map((name) => `*${name.trim()}*`).join(", ");
    return language.creature.splitItalics ? text.replace(/(?<!\\)\*([^*]+?)(?<!\\)\*/g, split) : text;
}

/** Paragraphs a blank line apart, list items one after the other. */
function joinedText(texts)
{
    return texts.reduce((all, text, index) => (index === 0 ? text : `${all}${text.startsWith("- ") && texts[index - 1].startsWith("- ") ? "\n" : "\n\n"}${text}`), "");
}

/** A race's text: what it says before its traits, then each trait as a heading, as the English page. */
function raceText(page, section)
{
    const body = captioned(section.body).filter((block) => !(block.kind === "heading" && language.race.traits.test(block.text)));
    const first = body.findIndex((block) => block.kind === "paragraph" && block.runs[0]?.style === "***");
    const intro = body.slice(0, first);
    const traits = featureLines(body.slice(first)).map((line) => {
        const english = /\(([^)]+)\)$/.exec(page.body.split("\n").find((one) => one.startsWith("### ") && one.includes("(")) ?? "")?.[1];
        return english === page.name && line.startsWith(`### ${language.race.abilityScoreIncrease}\n`) ? line.replace("\n", ` (${section.name})\n`) : line;
    });
    return [...intro.map(blockText), `## ${language.race.traitsHeading}`, ...traits].join("\n\n");
}

/** A spell list: its levels, each spell linked to its page by its English name and shown by its translated one. */
function spellListText(page, section, matches)
{
    const spells = new Map([...matches].filter(([, match]) => match.section?.kind === "spell").map(([path, match]) => [match.section.name.toLowerCase(), path.slice("world/topics/".length, -3)]));
    const parts = [language.ourLines[page.body.split("\n")[0]] ?? language.spellListLine(localName(page.name.replace(/ Spells$/, "")))];

    for (const level of section.levels) {
        parts.push(`## ${level.title}`);
        const names = joinedNames(level.names, spells);
        parts.push(names.map((name) => `- [[${spells.get(name.toLowerCase()) ?? name}|${name}]]`).join("\n"));
    }

    return parts.join("\n\n");
}

/** The names of a list, a line each, but a name the column broke onto two lines. */
function joinedNames(names, spells)
{
    const result = [];

    for (const name of names) {
        const joined = result.length > 0 ? `${result.at(-1)} ${name}` : undefined;

        if (!spells.has(name.toLowerCase()) && joined !== undefined && spells.has(joined.toLowerCase())) {
            result[result.length - 1] = joined;
        } else {
            result.push(name);
        }
    }

    return result;
}
