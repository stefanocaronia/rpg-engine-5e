// The SRD 5.1 as pdf.py writes it, a JSON line for each row and line of its text, without the footer of each page.
import { readFileSync } from "node:fs";

/** The file a converter is run with, srd51.jsonl; without one, it says how to run it and stops. */
export function sourcePath(script)
{
    const path = process.argv[2];

    if (path === undefined) {
        console.error(`Usage: node build/${script}.mjs <srd51.jsonl>, from python -I build/srd/pdf.py <SRD_CC_v5.1.pdf> <srd51.jsonl>`);
        process.exit(1);
    }

    return path;
}

/** The rows in reading order, as spells.mjs and monsters.mjs read them: each with its page, column, left edge, size, font, text, and the style of each character. */
export function readRows(path)
{
    return readItems(path).filter((item) => item.text !== undefined && !isFooter(item.text)).map((row) => ({ ...row, ...oneHyphen(row) }));
}

/** The lines of the pages from first to last, as markdown.mjs reads them: each with its words. */
export function readWordLines(path, first, last)
{
    return readItems(path).filter((item) => item.words !== undefined && item.page >= first && item.page <= last && !isFooter(item.words.map(([text]) => text).join(" ")));
}

function readItems(path)
{
    return readFileSync(path, "utf8").split("\n").filter((text) => text !== "").map((text) => JSON.parse(text));
}

function isFooter(text)
{
    return /^System Reference Document 5\.1 \d+$/.test(text);
}

/** A row's text with the SRD's hyphen, a hyphen-minus followed by up to three others, as one, and the style of each character beside it. */
function oneHyphen({ text, styles })
{
    if (text.length !== styles.length) {
        throw new Error(`The styles of a line do not match its text: ${text}`);
    }

    let result = { text: "", styles: "" };

    for (let index = 0; index < text.length; index++) {
        result = { text: result.text + text[index], styles: result.styles + styles[index] };
        index += (/^-[\u00ad\u2010\u2011]+/.exec(text.slice(index))?.[0].length ?? 1) - 1;
    }

    return result;
}
