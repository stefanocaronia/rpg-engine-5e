// The background, the feat and the unarmed strike, by their place, and the spell lists.
import { plainText, trimmedRuns } from "../runs.mjs";
import { blocks, code, language, localWords } from "../source.mjs";
import { section } from "./section.mjs";
import { spellListSections } from "./spells.mjs";

// The background, the feat, the spell lists and the unarmed strike, the paragraph of Combat that tells it: by their place in the SRD.
export function otherTopicSections()
{
    const at = ([text, page]) => {
        const index = blocks.findIndex((block) => block.kind === "heading" && block.text === text && block.page === page);

        if (index === -1) {
            throw new Error(`No heading "${text}" on p. ${page} of the ${language.name} SRD: fix its place in languages/${code}.mjs.`);
        }

        return index;
    };

    const background = at(language.background.heading);
    const acolyte = at(language.background.acolyte);
    const backgroundEnd = blocks.findIndex((block) => block.kind === "heading" && block.size === 26 && block.page >= language.background.end);
    const feats = at(language.feats);
    const featsEnd = blocks.findIndex((block, index) => index > feats && block.kind === "heading" && block.size === 26);
    const unarmed = blocks.find((block) => block.kind === "paragraph" && block.page === language.unarmedStrike.page && plainText(block.runs).includes(language.unarmedStrike.text));

    if (unarmed === undefined) {
        throw new Error(`No paragraph with "${language.unarmedStrike.text}" on p. ${language.unarmedStrike.page} of the ${language.name} SRD: fix unarmedStrike in languages/${code}.mjs.`);
    }

    const generalPart = blocks.slice(background + 1, acolyte);
    const acolytePart = blocks.slice(acolyte + 1, backgroundEnd);
    return [
        { ...section("topic", blocks[acolyte], [...acolytePart.flatMap(labelHeading), { ...blocks[background], kind: "heading" }, ...generalPart.map(boldHeading)], new Map()), fixed: "world/topics/Acolyte (background).md" },
        { ...section("topic", blocks.find((block, index) => index > feats && block.kind === "heading"), blocks.slice(feats + 1, featsEnd), new Map()), fixed: "world/topics/Grappler.md" },
        { ...section("gear", { text: language.names["Unarmed Strike"] ?? localWords["Unarmed Strike"], page: unarmed.page }, [unarmed], new Map()), fixed: "world/items/Unarmed Strike.md" },
        ...spellListSections(),
    ];
}

/** A background's label, as "**Linguaggi:** due a scelta", as the English page's heading with its text: ### Linguaggi, then "due a scelta". */
function labelHeading(block)
{
    const label = block.kind === "paragraph" && block.runs[0]?.style === "**" && /:\s*$/.test(block.runs[0].text) ? block.runs[0].text.trim().replace(/\s*:$/, "") : undefined;
    return label === undefined ? [block] : [{ kind: "heading", size: 12, bold: false, text: label, page: block.page }, { ...block, runs: trimmedRuns(block.runs.slice(1)) }];
}

/** A heading as a paragraph in bold, as the English page writes the parts of the backgrounds' rules. */
function boldHeading(block)
{
    return block.kind === "heading" ? { kind: "paragraph", runs: [{ text: block.text, style: "**" }], page: block.page } : block;
}
