// The spells and the classes' spell lists.
import { castingTime, components, isItalicLine, levelOf, spellDuration, spellRange } from "../readings.mjs";
import { joinRuns, plainText } from "../runs.mjs";
import { english, language, lines, localName } from "../source.mjs";
import { section, startsOf } from "./section.mjs";

// The spells (pp. 129–222): a heading, then its level and school in italics, then Casting Time, Range, Components and Duration in bold.
export function spellSections()
{
    const spell = language.spell;
    const durationLine = new RegExp(`^(?:${spell.labels.duration.join("|")})\\s*:`);
    return startsOf(language.pages.spells, (block, next) => block.kind === "heading" && !block.bold && isItalicLine(next) && levelOf(plainText(next.runs)) !== undefined).map(({ start, body }) => {
        const header = levelOf(plainText(body[0].runs));
        // The header ends with its duration; a line of it the PDF does not indent, as the end of a reaction's casting time, is a paragraph of its own.
        const end = body.findIndex((block) => block.kind === "paragraph" && durationLine.test(plainText(block.runs))) + 1;
        const labels = {};
        let last;

        for (const block of body.slice(1, end)) {
            const first = joinRuns(block.runs)[0];
            const label = first?.style === "**" ? first.text.trim() : "";

            if (label === "" && last !== undefined) {
                labels[last] = `${labels[last]} ${plainText(block.runs)}`;
            } else {
                last = label.replace(/\s*:$/, "");
                labels[last] = plainText(block.runs).slice(label.length).trim();
            }
        }

        const labelled = (names) => names.map((name) => labels[name]).find((text) => text !== undefined) ?? "";
        const features = new Map([
            [`level ${header.level}`, 3],
            [`school ${header.school}`, 3],
            ...(header.ritual ? [["ritual", 2]] : []),
            [`time ${castingTime(labelled(spell.labels.time))}`, 2],
            [`range ${spellRange(labelled(spell.labels.range))}`, 2],
            [`components ${components(labelled(spell.labels.components), spell.components)}`, 2],
            [`duration ${spellDuration(labelled(spell.labels.duration))}`, 2],
        ]);
        return section("spell", start, body.slice(end), features);
    });
}

// The spell lists: a class's heading, its levels, a spell a line.
export function spellListSections()
{
    const lists = english.filter((page) => page.kind === "spell list");
    const pages = language.pages.spellLists;
    const listLines = lines.filter((line) => line.page >= pages.first && line.page <= pages.last);
    return lists.map((page) => {
        const title = language.spellLists.title(localName(page.name.replace(/ Spells$/, "")));
        const start = listLines.findIndex((line) => lineText(line) === title);

        if (start === -1) {
            throw new Error(`No list "${title}" in pp. ${pages.first}–${pages.last} of the ${language.name} SRD.`);
        }

        const end = listLines.findIndex((line, index) => index > start && language.spellLists.start.test(lineText(line)));
        const levels = [];

        for (const line of listLines.slice(start + 1, end === -1 ? undefined : end)) {
            const text = lineText(line);

            if (line.spans.some((span) => span.size >= 11 && span.text.trim() !== "")) {
                levels.push({ title: language.spellLists.level(text), names: [] });
            } else if (text !== "") {
                levels.at(-1).names.push(text);
            }
        }

        return { ...section("spell list", { text: title, page: listLines[start].page }, [], new Map()), fixed: page.path, levels };
    });
}

function lineText(line)
{
    return line.spans.map((span) => span.text).join("").replace(/\s+/g, " ").trim();
}
