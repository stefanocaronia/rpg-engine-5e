// The tables of a translated SRD: the cells of a line, and the columns and rows they make.
import { breaks, plainText, spanStyle } from "./runs.mjs";

/** The cells of a line of a table: its spans, those closer than a word space joined. */
export function cellsOf(line)
{
    const cells = [];

    for (const span of line.spans) {
        if (span.text.trim() === "") {
            continue;
        }

        const last = cells.at(-1);
        const run = { text: span.text, style: spanStyle(span) };

        if (last !== undefined && span.x0 - last.x1 < 3) {
            last.runs.push(run);
            last.x1 = span.x1;
        } else {
            cells.push({ runs: [run], x0: span.x0, x1: span.x1, size: span.size });
        }
    }

    return cells.flatMap(splitCell);
}

/**
 * A cell the PDF sets as one span over two columns, among the language's splits, as the Spanish header's "competencia Rasgos": a cell for each part, as wide
 * as its share of the letters.
 */
function splitCell(cell)
{
    const text = plainText(cell.runs);
    const parts = breaks.splits[text];

    if (parts === undefined) {
        return [cell];
    }

    const width = (cell.x1 - cell.x0) / text.length;
    let at = 0;
    return parts.map((part) => {
        const start = text.indexOf(part, at);
        at = start + part.length;
        return { runs: [{ text: part, style: cell.runs[0].style }], x0: cell.x0 + start * width, x1: cell.x0 + at * width, size: cell.size };
    });
}

/**
 * A table's cells as its header and rows: the columns by the header's cells, the rows by the shading of every other row, or by a first cell. A header the
 * PDF sets as one cell, among the language's headers, has the columns of the rows, with its names.
 */
export function finishedTable(table, fills, headers = {})
{
    const groups = table.header.filter((cell) => isGroupHeader(cell, table.header));
    const headerCells = table.header.filter((cell) => !groups.includes(cell));
    const names = headerCells.length === 1 ? headers[plainText(headerCells[0].runs)] : undefined;

    if (names !== undefined) {
        const columns = columnsOf(table.body);
        const rows = table.fragments.flatMap((fragment) => rowsOf(table.body.filter((cell) => cell.fragment === fragment), fills.get(fragment.page) ?? []));
        return { kind: "table", header: names.map((name) => [{ text: name, style: "" }]), rows: rows.map((row) => columnTexts(columns, row)), page: table.header[0].page, columns };
    }

    const columns = widened(columnsOf(headerCells.length > 0 ? headerCells : table.body), table.body);
    const header = headerCells.length > 0 ? columnTexts(columns, headerCells).map((cell, index) => groupedHeader(cell, columns[index], groups)) : undefined;
    const rows = table.fragments.flatMap((fragment) => fragmentRows(table.body.filter((cell) => cell.fragment === fragment), fills.get(fragment.page) ?? []));
    return { kind: "table", header, rows: rows.map((row) => columnTexts(columns, row)), page: (table.header[0] ?? table.body[0]).page, columns };
}

/** The rows of a fragment of a table, the lines of its last row carried to the next column on that row. */
function fragmentRows(cells, fills)
{
    const rows = rowsOf(cells.filter((cell) => !cell.carried), fills);
    rows.at(-1)?.push(...cells.filter((cell) => cell.carried));
    return rows;
}

/**
 * Whether a header's cell names a group of columns, over two or more of the cells below it, as "—Slot incantesimo per livello di incantesimo—" over 1°…9°: the
 * columns are those below it, as the English tables have them.
 */
function isGroupHeader(cell, header)
{
    return header.filter((other) => other.top > cell.top + 5 && overlap(other, cell) > 0).length >= 2;
}

/**
 * A column's header under a group's: the group's words before its own, as "Distanza percorsa ogni minuto" under "Distanza percorsa ogni..."; a group between
 * dashes, as "—Slot incantesimo per livello di incantesimo—", names its columns no further, as the English tables have it.
 */
function groupedHeader(cell, column, groups)
{
    // A group's lines, one over the other, are one group: "—Slot incantesimo per livello" over "di incantesimo—". A group the PDF sets off its columns, as the
    // French "Distance parcourue par…", names its columns in the language's groups.
    const lines = groups.filter((one) => {
        const names = breaks.groups[plainText(one.runs)];
        return names === undefined ? overlap(one, column) > 0 : names.includes(plainText(cell));
    });
    const stacked = groups.filter((one) => lines.some((line) => overlap(one, line) > 0));
    const group = plainText(stacked.sort((a, b) => a.top - b.top).flatMap((one) => [{ text: " ", style: "" }, ...one.runs]));

    if (group === "" || /^—.*—$/.test(group)) {
        return cell;
    }

    // The column's name in lower case after its group's, but where the language writes its nouns in capitals, as the German Minute.
    const name = breaks.nounCapitals ? plainText(cell) : plainText(cell).toLowerCase();
    return [{ text: `${group.replace(/(?:\.{3}|…)$/, "")} ${name}`, style: "" }];
}

/**
 * The columns as wide as the cells under them, where a header is narrower than its column, as Effetto set in the middle of its text: a cell under one column
 * only widens it, so that a short line of a cell, as "essa svanisce.", finds its column.
 */
function widened(columns, cells)
{
    const result = columns.map((column) => ({ ...column }));

    for (const cell of cells) {
        const under = columns.filter((column) => overlap(column, cell) > 0);

        if (under.length === 1) {
            const column = result[columns.indexOf(under[0])];
            column.x0 = Math.min(column.x0, cell.x0);
            column.x1 = Math.max(column.x1, cell.x1);
        }
    }

    return result;
}

/** The columns of a table, by its header's cells: those one above the other, as "Bonus di" over "Competenza", are one column. */
function columnsOf(cells)
{
    const columns = [];

    for (const cell of [...cells].sort((a, b) => a.x0 - b.x0)) {
        const column = columns.find((other) => overlap(other, cell) > 0);

        if (column === undefined) {
            columns.push({ x0: cell.x0, x1: cell.x1 });
        } else {
            column.x0 = Math.min(column.x0, cell.x0);
            column.x1 = Math.max(column.x1, cell.x1);
        }
    }

    return columns.sort((a, b) => a.x0 - b.x0);
}

/** The rows of a fragment of a table: a shaded rectangle holds a row, and the lines between two of them are the row between; without shading, by its cells. */
function rowsOf(cells, fills)
{
    const shades = fills.filter((fill) => fill[3] - fill[1] < 300);
    // A shaded cell has a rectangle for its row's height and one for each of its lines: the tallest is the row's.
    const shadeOf = (cell) => shades.filter((fill) => middleOf(cell) >= fill[1] && middleOf(cell) <= fill[3] && cell.ax0 >= fill[0] - 1 && cell.ax0 <= fill[2]).sort((a, b) => b[3] - b[1] - (a[3] - a[1]))[0];
    // Rectangles one under the other, a line each, as the French exhaustion's, are a sidebar's background, not the shading of every other row.
    const used = [...new Set(cells.map(shadeOf).filter((fill) => fill !== undefined))].sort((a, b) => a[1] - b[1]);
    const background = used.length > 2 && used.every((fill, index) => index === 0 || Math.abs(fill[1] - used[index - 1][3]) < 1);
    const shaded = used.length > 0 && !background;
    const rows = [];
    let row;
    let key;

    for (const cell of cells) {
        const shade = shaded ? shadeOf(cell) : undefined;
        const band = !shaded ? undefined : shade !== undefined ? `shade ${shade[1]}` : `after ${Math.max(0, ...shades.filter((fill) => fill[3] <= middleOf(cell) && cell.ax0 >= fill[0] - 1 && cell.ax0 <= fill[2]).map((fill) => fill[3]))}`;

        if (row === undefined || (shaded ? band !== key : startsRow(row, cell))) {
            row = [];
            rows.push(row);
        }

        key = band;
        row.push(cell);
    }

    return rows;
}

function middleOf(cell)
{
    return cell.top + cell.size * 0.6;
}

/** Without shading, a cell lower than the row's first starts a row when it is at the row's left edge. */
function startsRow(row, cell)
{
    return cell.top > row[0].top + 1 && cell.x0 <= Math.min(...row.map((other) => other.x0)) + 2;
}

/** The text of each column of a row: its cells, by the column they overlap most or lie nearest to. */
function columnTexts(columns, cells)
{
    const texts = columns.map(() => []);

    for (const cell of [...cells].sort((a, b) => a.top - b.top || a.x0 - b.x0)) {
        let best = 0;

        for (const [index, column] of columns.entries()) {
            const score = overlap(column, cell) - Math.abs(center(column) - center(cell)) / 1000;
            const bestScore = overlap(columns[best], cell) - Math.abs(center(columns[best]) - center(cell)) / 1000;

            if (score > bestScore) {
                best = index;
            }
        }

        const last = texts[best].at(-1);

        if (last !== undefined && /\p{L}-\s*$/u.test(last.text) && /^\p{Ll}/u.test(cell.runs[0]?.text ?? "") && !/^(?:und|oder|bzw|sowie|bis)\b/.test(cell.runs[0].text)) {
            // A hyphen at the end of a line of a narrow cell, as Illimi- before tata, is the break of the line: the word goes on.
            last.text = last.text.replace(/-\s*$/, "");
        } else if (last !== undefined) {
            texts[best].push({ text: " ", style: "" });
        }

        texts[best].push(...cell.runs);
    }

    return texts;
}

function overlap(a, b)
{
    return Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
}

function center(a)
{
    return (a.x0 + a.x1) / 2;
}
