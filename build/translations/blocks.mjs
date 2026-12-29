// The text of a translated SRD 5.1 as blocks, from the lines lines.py writes: headings by their type, paragraphs by their indent or the space before them,
// lists, and tables by the columns of their header and the shading of their rows.
import { readFileSync } from "node:fs";
import { breaks, plainText, rejoined, spanStyle, trimStart, wordsOf } from "./runs.mjs";
import { cellsOf, finishedTable } from "./tables.mjs";

// The left edge of each column, in points.
const margins = [57.6, 328.6];
// The type of the tables, smaller than the text's 10 pt.
const tableSize = 9.6;
// Lines farther apart than this, in sizes of their type, are two paragraphs: the stat blocks set paragraphs 15 pt apart, their lines 12.2.
const paragraphGap = 1.3;
// A table's line above the one before is in the next column: in another column of the page, or this far above, more than the tallest row.
const columnJump = 200;
// A list item's lines after the first are indented: 9.4 pt in, as a bullet's text.
const indent = 5;

/** A translated PDF's lines, without the blank ones, its shaded rectangles by page and its outline: what translation-lines.py writes. */
export function readTranslation(path)
{
    const items = readFileSync(path, "utf8").split("\n").filter((text) => text !== "").map((text) => JSON.parse(text));
    // A letter and its accent as one character, as the German PDF writes some: u and its diaeresis.
    const lines = items.filter((item) => item.spans !== undefined).map((item) => ({
        ...item,
        spans: item.spans.map(([text, font, size, x0, x1]) => ({ text: text.normalize("NFC"), font, size, x0, x1 })),
    }));
    const fills = new Map(items.filter((item) => item.fills !== undefined).map((item) => [item.page, item.fills]));
    const outline = items.find((item) => item.outline !== undefined).outline.map(([level, title, page]) => ({ level, title, page }));
    return { lines, fills, outline };
}

/**
 * The blocks of a run of lines, in order: headings ({ kind: "heading", size, bold, text }), paragraphs and list items ({ kind: "paragraph" or "item", runs }),
 * and tables ({ kind: "table", header, rows }), each cell as runs. Every block has the page, column and top of its first line. A run is text in one style:
 * "" plain, "*" italic, "**" bold, "***" bold italic. The language gives the labels of the stat blocks' lines.
 */
export function readBlocks(lines, fills, language)
{
    breaks.words = language.softHyphens ? wordsOf(lines) : undefined;
    breaks.always = language.softHyphens === "always";
    breaks.capitals = language.compoundCapitals === true;
    breaks.splits = language.cellSplits ?? {};
    breaks.groups = language.headerGroups ?? {};
    breaks.nounCapitals = language.nounCapitals === true;
    const reader = new BlockReader(fills, language.creature, language.tableHeaders ?? {});

    for (const line of lines) {
        reader.read(line);
    }

    reader.close();
    return reader.blocks;
}

/** What a line is, by the type of its first span with text: blank, heading, table, item or text. */
function lineKind(line)
{
    const first = line.spans.find((span) => span.text.trim() !== "");

    if (first === undefined) {
        return "blank";
    }

    if (first.text.trim() === "•") {
        return "item";
    }

    if (first.size <= tableSize && first.size > 2) {
        return "table";
    }

    // A heading in Calibri, or in Arial where the Spanish PDF sets one so: Objetos mágicos conscientes.
    return (first.font.startsWith("Calibri") || first.font.startsWith("Arial")) && !/Italic/.test(first.font) && first.size >= 11 ? "heading" : "text";
}

/** Reads the lines one after the other: what each one is depends on its type and on what came before it. */
class BlockReader
{
    blocks = [];
    /** The paragraph or list item that the next line of text may go on, if any. */
    open;
    /** The table that the next rows go into, if any. */
    table;
    /** Whether the last heading is a sidebar's title. */
    sidebar = false;
    previous;

    constructor(fills, creature, headers)
    {
        this.fills = fills;
        this.creature = creature;
        this.headers = headers;
    }

    read(line)
    {
        const kind = lineKind(line);

        if (kind === "blank") {
            this.open = undefined;
        } else if (kind === "heading") {
            this.heading(line);
        } else if (kind === "table" && !(this.sidebar && !isBoldLine(line) && (this.table === undefined || isSidebarText(line, this.table))) && !isTableNote(line) && !(this.open?.note && !isBoldLine(line))) {
            this.tableLine(line);
        } else {
            this.text(line, kind);
        }

        if (kind !== "blank") {
            this.previous = line;
        }
    }

    close()
    {
        this.open = undefined;

        if (this.table !== undefined) {
            this.blocks.push(finishedTable(this.table, this.fills, this.headers));
            this.table = undefined;
        }
    }

    /** A heading, or the next line of the one before, set at the same size just below it. */
    heading(line)
    {
        const first = line.spans.find((span) => span.text.trim() !== "");
        const text = line.spans.map((span) => span.text).join("").replace(/\s+/g, " ").trim();
        const last = this.blocks.at(-1);

        if (
            this.table === undefined && last?.kind === "heading" && this.previous === last.line && last.size === first.size && last.bold === /Bold/.test(first.font)
            && line.page === last.page && line.column === this.previous.column && line.top - this.previous.top > 0 && line.top - this.previous.top < first.size * 1.6
        ) {
            last.text = rejoined(`${last.text} ${text}`);
            last.line = line;
            return;
        }

        this.close();
        this.blocks.push({ kind: "heading", size: first.size, bold: /Bold/.test(first.font), text, page: line.page, column: line.column, top: line.top, line });
        // A sidebar's title, in Calibri at 11 pt: the small lines after it are its text, not a table's, until a table's header in bold.
        this.sidebar = first.size === 11 && !/Bold/.test(first.font);
    }

    /** A line of text: it goes on the open paragraph or list item, unless something in it or before it starts a new one. */
    text(line, kind)
    {
        if (this.table !== undefined) {
            this.close();
        }

        const runs = line.spans.map((span) => ({ text: span.text, style: spanStyle(span) }));
        const first = line.spans.find((span) => span.text.trim() !== "");

        if (kind === "item") {
            const bullet = line.spans.indexOf(first);
            const itemRuns = trimStart(runs.slice(bullet + 1));
            const last = this.blocks.at(-1);

            // A bullet the PDF sets again at the top of the next column, before the rest of an item, as the French goat of terror's "ou jusqu'à ce que".
            // The item's last line runs to the end of its column, cut by the column's end.
            const full = this.previous !== undefined && Math.max(...this.previous.spans.map((span) => span.x1)) - margins[this.previous.column] > 200;

            if (
                last?.kind === "item" && full && (last.page !== line.page || last.column !== line.column) && /^\p{Ll}/u.test(itemRuns[0]?.text ?? "")
                && !/[.:;!?]\s*$/.test(plainText(last.runs))
            ) {
                last.runs.push({ text: " ", style: "" }, ...itemRuns);
                this.open = last;
                return;
            }

            this.open = { kind: "item", runs: itemRuns, page: line.page, column: line.column, top: line.top, x0: line.x0, size: first.size, font: family(line) };
            this.blocks.push(this.open);
            return;
        }

        if (this.continues(line, first)) {
            this.open.runs.push({ text: " ", style: "" }, ...runs);
            return;
        }

        this.open = { kind: "paragraph", runs: trimStart(runs), page: line.page, column: line.column, top: line.top, x0: line.x0, size: first.size, font: family(line), note: isTableNote(line) };
        this.blocks.push(this.open);
    }

    /** Whether a line of text goes on the open block. */
    continues(line, first)
    {
        const open = this.open;
        const previous = this.previous;

        if (open === undefined || previous === undefined || open !== this.blocks.at(-1)) {
            return false;
        }

        // A title in bold that the line broke goes on: "Catene animate (ricarica dopo un riposo lungo", then "o breve).".
        if (open.runs.every((run) => /Bold|\*\*/.test(run.style) || run.text.trim() === "") && !/[.:]\s*$/.test(open.runs.map((run) => run.text).join("")) && /Bold/.test(first.font)) {
            return true;
        }

        // An indent or a label opens a paragraph: the PDF indents with a space, and starts a run-in title or a label in bold.
        if (/^\s/.test(line.spans[0].text) || isLabel(line, this.creature)) {
            return false;
        }

        // A sidebar's text is set smaller than the text around it.
        if (first.size !== open.size) {
            return false;
        }

        // The lines of a list item, or of a paragraph that opens with a label and a colon, as Durata:, after the first are indented; a stat block's label
        // with a colon, as the German Versteinernder Blick:, is not a spell's.
        const label = open.runs.find((run) => run.text.trim() !== "");
        const spellLabel = label?.style === "**" && /:\s*$/.test(label.text) && open.size === 10 && open.font !== "Calibri";

        if ((open.kind === "item" || spellLabel) && line.x0 - margins[line.column] < open.x0 - margins[open.column] + indent) {
            return false;
        }

        if (line.page === previous.page && line.column === previous.column) {
            const gap = line.top - previous.top;
            // A line set a paragraph's space below the one before, which its sentence goes on into, as the French bulette's "ou de Force", goes on it.
            const sentence = gap <= first.size * 2 && /^\p{Ll}/u.test(first.text.trim()) && !/[.:!?]\s*$/.test(open.runs.map((run) => run.text).join(""));
            return gap > 0 && (gap <= first.size * paragraphGap || sentence);
        }

        return true;
    }

    /** A line of a table: a cell, or a row's cells. A table goes on across a column or a page, where its header may come again. */
    tableLine(line)
    {
        this.open = undefined;
        const cells = cellsOf(line);

        if (cells.length === 0) {
            return;
        }

        const header = cells.every((cell) => cell.runs.every((run) => run.style === "**" || run.text.trim() === ""));
        let table = this.table;
        const jump = table !== undefined && (line.page !== table.last.page || (line.column !== table.last.column && line.top < table.last.top - 100) || line.top < table.last.top - columnJump);
        // After a column or a page break, a header is the table's again only with the same words; another one starts a table, as Ideale after Tratti.
        const repeated = jump && cells.every((cell) => table.header.some((other) => plainText(other.runs) === plainText(cell.runs)));
        // The header again below a row the next column opens with, as the French barbarian's level 7 before it, is the table's own; a line of it with other
        // words, as Bindung after the W6 of Ideal, makes it another table's header, which starts with the lines set aside.
        const own = cells.every((cell) => table?.header.some((other) => plainText(other.runs) === plainText(cell.runs)));
        const again = table !== undefined && header && !jump && table.fragments.length > 1 && table.fragments.at(-1).started;

        if (again && own) {
            table.again = [...(table.again ?? []), line];
            table.last = line;
            return;
        }

        if (again && table.again?.length > 0) {
            const lines = [...table.again, line];
            this.close();

            for (const one of lines) {
                this.tableLine(one);
            }

            return;
        }

        if (table !== undefined && !header) {
            table.again = [];
        }

        const fresh = table !== undefined && header && table.body.length > 0 && (jump ? !repeated : line.top - table.last.top > 15);

        if (fresh) {
            this.close();
            table = undefined;
        }

        if (table === undefined) {
            table = { header: [], body: [], fragments: [], last: line };
            this.table = table;
            table.fragments.push({ page: line.page, offset: 0, column: line.column, started: false });
        } else if (jump) {
            table.fragments.push({ page: line.page, offset: margins[line.column] - margins[table.fragments[0].column], column: line.column, started: false, skipped: [] });
        }

        const fragment = table.fragments.at(-1);
        table.last = line;
        const previous = table.fragments.at(-2);
        const left = Math.min(...table.body.filter((cell) => !cell.carried).map((cell) => cell.x0));

        // A row's last lines at the top of the next column, before the header comes again, as the French madness's "rire ou pleurer.", go on the row.
        if (!header && !fragment.started && previous !== undefined && table.header.length > 0 && table.body.length > 0 && cells.every((cell) => cell.x0 - fragment.offset > left + 5)) {
            for (const cell of cells) {
                table.body.push({ ...cell, page: line.page, top: 10000 + line.top, ax0: cell.x0, x0: cell.x0 - fragment.offset, x1: cell.x1 - fragment.offset, fragment: previous, carried: true });
            }

            return;
        }

        if (header && !fragment.started && table.body.length > 0) {
            // A header's next line, as Competenza under Bonus di, belongs to the header that came again; a line with other words, as Difetto after the
            // d6 of Legame, is another table's header, which starts with the lines skipped.
            if (cells.every((cell) => table.header.some((other) => plainText(other.runs) === plainText(cell.runs)))) {
                fragment.skipped.push(line);
                return;
            }

            table.fragments.pop();
            this.close();

            for (const skipped of [...fragment.skipped, line]) {
                this.tableLine(skipped);
            }

            return;
        }

        for (const cell of cells) {
            const entry = { ...cell, page: line.page, top: line.top, ax0: cell.x0, x0: cell.x0 - fragment.offset, x1: cell.x1 - fragment.offset, fragment };
            (header && table.body.length === 0 ? table.header : table.body).push(entry);
        }

        if (!header || table.header.length === 0) {
            fragment.started = true;
        }
    }
}

/** Whether a small line of a sidebar after a table is its text again: one cell, as wide as the column or opening a paragraph with a space. */
function isSidebarText(line, table)
{
    const cells = cellsOf(line);
    const left = Math.min(...table.header.map((cell) => cell.ax0));
    return cells.length === 1 && table.header.length > 1 && (/^\s/.test(line.spans[0].text) || (cells[0].x0 - left < 3 && cells[0].x1 - cells[0].x0 > 150));
}

/** Whether a small line is a table's note, after it: "* Presente solo in mazzi con 22 carte", or the French "*Voir la section". */
function isTableNote(line)
{
    return /^\*\s?\p{L}/u.test(line.spans.map((span) => span.text).join("").trim());
}

/** Whether every span with text of a line is in bold, as a table's header. */
function isBoldLine(line)
{
    return line.spans.every((span) => span.text.trim() === "" || /Bold/.test(span.font));
}

/**
 * Whether a line opens with a label in bold: a run-in title or a label ending in a full stop or a colon, or a label of a stat block; or with a line of a
 * stat block's spells, as "1° livello (4 slot):".
 */
function isLabel(line, creature)
{
    const spans = line.spans.filter((span, index) => index > 0 || span.text.trim() !== "");
    const bold = [];

    for (const span of spans) {
        if (!/Bold/.test(span.font) && span.text.trim() !== "") {
            break;
        }

        bold.push(span.text);
    }

    const text = bold.join("").trim();
    // A formula's name in bold, then its equals sign: "CD del tiro salvezza del Ki =".
    const formula = text !== "" && /^\s*=/.test(spans.slice(bold.length).map((span) => span.text).join(""));
    // A title in italics opens a paragraph too, as the options of the rock gnome's Inventore: *Accendino.*
    const italic = /Italic/.test(spans[0]?.font ?? "") && !/Bold/.test(spans[0].font) && /^\p{Lu}[^.]{0,40}\.$/u.test(spans[0].text.trim());
    return (text !== "" && (/[.:=]$/.test(text) || creature.labels.test(text))) || formula || italic || creature.spellLines.test(line.spans.map((span) => span.text).join("").trim());
}

/** The family of a line's type, by its first span with text: Cambria for the text, Calibri for the stat blocks and the sidebars. */
function family(line)
{
    return line.spans.find((span) => span.text.trim() !== "" && span.text.trim() !== "•")?.font.split("-")[0] ?? "";
}
