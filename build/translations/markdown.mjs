// Blocks as markdown, as the English pages write it.
import { markdown as joinedBlocks } from "../srd/markdown.mjs";
import { runsText } from "./runs.mjs";

/** Blocks as markdown, as the English converters join them, each in the translations' way: a heading at the level the block was given. */
export function markdown(blocks)
{
    return joinedBlocks(blocks, blockText);
}

/** A block as markdown. */
export function blockText(block)
{
    if (block.kind === "heading") {
        return `${"#".repeat(block.level)} ${block.text}`;
    }

    if (block.kind === "item") {
        return `- ${runsText(block.runs)}`;
    }

    if (block.kind === "table") {
        return tableText(block);
    }

    // A step with its number in its bold title, "**1. Determinare la sorpresa.**", is an item of a numbered list, as the English text has it.
    const text = runsText(block.runs);
    const step = /^(\*\*\*?)(\d+)\.\s+/.exec(text);
    return step === null ? text : `${step[2]}. ${step[1]}${text.slice(step[0].length)}`;
}

function tableText(block)
{
    const width = block.columns.length;
    const row = (cells) => `| ${cells.map((cell) => runsText(cell).replaceAll("|", "\\|")).join(" | ")} |`.replace(/ {2,}/g, " ");
    // A header in plain type, as its row says it is one; the PDF sets it in bold.
    const header = (block.header ?? Array.from({ length: width }, () => [])).map((cell) => cell.map((run) => ({ ...run, style: run.style === "**" ? "" : run.style })));
    return [row(header), `|${"---|".repeat(width)}`, ...block.rows.map(row)].join("\n");
}
