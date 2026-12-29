// The races, the classes and their subclasses, by their place.
import { headingLevels } from "../headings.mjs";
import { blocks, code, english, language, localName } from "../source.mjs";
import { section } from "./section.mjs";

// The races: a race's heading, then its traits; a subrace's heading, smaller, after them.
export function raceSections()
{
    const races = english.filter((page) => page.kind === "race");
    const pages = language.pages.races;
    return races.map((page) => {
        const name = localName(page.name);
        const heading = language.raceHeadings[page.name] ?? name;
        const start = blocks.findIndex((block) => block.kind === "heading" && block.page >= pages.first && block.page <= pages.last && block.text === heading && block.size >= 12);

        if (start === -1) {
            throw new Error(`No race ${heading} (${page.name}) in pp. ${pages.first}–${pages.last} of the ${language.name} SRD: give its name in the names of languages/${code}.mjs as the SRD writes it, or its heading in raceHeadings.`);
        }

        // A race ends at its subrace, a subrace at the next race; a table's caption in bold, as the draconic ancestry's, is part of it.
        const end = blocks.findIndex((block, index) => index > start && block.kind === "heading" && block.size >= 12 && !block.bold && !language.race.traits.test(block.text));
        return { ...section("race", { ...blocks[start], text: name }, blocks.slice(start + 1, end), new Map()), fixed: page.path };
    });
}

// The classes: a class's chapter, from its title to its subclass's heading, then the subclass to the next chapter.
export function classSections()
{
    const pages = language.pages.classes;
    const titles = blocks.flatMap((block, index) => (block.kind === "heading" && block.size === 26 && block.page >= pages.first && block.page <= pages.last ? [index] : []));
    return english.filter((page) => page.kind === "class").flatMap((page) => {
        const start = titles.find((index) => blocks[index].text === localName(page.name));

        if (start === undefined) {
            throw new Error(`No class ${localName(page.name)} (${page.name}) in pp. ${pages.first}–${pages.last} of the ${language.name} SRD: give its name in the names of languages/${code}.mjs.`);
        }

        const end = titles.find((index) => index > start) ?? blocks.findIndex((block) => block.kind === "heading" && block.size === 26 && block.page >= pages.last);
        const subclassPage = english.find((other) => other.kind === "subclass" && blocks.slice(start, end).some((block) => block.kind === "heading" && block.text === localName(other.name)));

        if (subclassPage === undefined) {
            throw new Error(`No subclass of ${page.name} in the ${language.name} SRD's chapter ${localName(page.name)}: give its name in the names of languages/${code}.mjs.`);
        }

        const middle = blocks.findIndex((block, index) => index > start && index < end && block.kind === "heading" && block.text === localName(subclassPage.name));
        const sidebars = sidebarsOf(blocks.slice(middle + 1, end));
        // The SRD sets a class's sidebars after its subclass; the English pages keep in the subclass only those it has, as its last sections.
        const kept = sidebars.slice(sidebars.length - headingLevels(subclassPage.body).filter((level) => level === 2).length);
        const moved = sidebars.filter((sidebar) => !kept.includes(sidebar)).flat();
        return [
            { ...section("class", blocks[start], movedSection([...blocks.slice(start + 1, middle), ...moved]), new Map()), fixed: page.path },
            { ...section("subclass", blocks[middle], blocks.slice(middle + 1, end).filter((block) => !moved.includes(block)), new Map()), fixed: subclassPage.path },
        ];
    });
}

/**
 * A class's blocks with the list of a feature under the feature, as the English page has it: the warlock's Eldritch Invocations, a section of its own after
 * the features in the SRD, goes on under the feature that names it.
 */
function movedSection(body)
{
    const start = body.findIndex((block) => block.kind === "heading" && block.size === 18 && block.text === language.invocations);

    if (start === -1) {
        return body;
    }

    const end = body.findIndex((block, index) => index > start && block.kind === "heading" && block.size >= 18);
    const list = body.slice(start + 1, end === -1 ? undefined : end);
    const rest = body.filter((block, index) => index < start || (end !== -1 && index >= end));
    const feature = rest.findIndex((block) => block.kind === "heading" && block.text === language.invocations);
    const next = rest.findIndex((block, index) => index > feature && block.kind === "heading" && block.size >= rest[feature].size);
    return [...rest.slice(0, next), ...list, ...rest.slice(next)];
}

/** The sidebars of a run of blocks, each its title, at 11 pt, with the blocks up to the next heading. */
function sidebarsOf(body)
{
    return body.flatMap((block, index) => {
        if (block.kind !== "heading" || block.size !== 11 || block.bold) {
            return [];
        }

        const end = body.findIndex((other, at) => at > index && other.kind === "heading" && other.size >= 11);
        return [body.slice(index, end === -1 ? undefined : end)];
    });
}
