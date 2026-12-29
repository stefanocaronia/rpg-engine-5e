// Runs, a text's pieces each in one style, and the words a PDF breaks at the end of a line.

// A word broken at the end of a line, as Illimi- tata: a hyphen after a letter, then a space and a lowercase letter; but the hyphen of a word left for the
// next, as the German Nah- und Fernkampf.
const brokenWord = /(\p{L}+)- (?=(\p{Ll}\p{L}*))(?!(?:und|oder|bzw|sowie|bis)\b)/gu;
// A compound's hyphen at the end of a line, before a capital or after a number: the German Nicht-Spieler- Charaktere, SG-14- Konstitutionsrettungswurf.
const brokenCompound = /([\p{L}\d]-) (?=\p{Lu})/gu;
// How the PDF read last breaks its words: its words, when a hyphen at the end of a line may break a word, as the German Übungs- bonus; and whether a
// hyphen before a capital is a compound's.
export const breaks = { words: undefined, always: false, capitals: false, splits: {}, groups: {}, nounCapitals: false };

/** A text with the words broken at the end of a line joined. */
export function rejoined(text)
{
    return text.replace(brokenWord, joined).replace(brokenCompound, (match, start) => (breaks.capitals ? start : match));
}

/** Runs as markdown, with their styles; spaces stay outside the marks, and an asterisk of the text is escaped. */
export function runsText(runs)
{
    const text = joinRuns(runs).map((run) => {
        const text = run.text.replaceAll("*", "\\*");

        if (run.style === "" || text.trim() === "") {
            return text;
        }

        const [, before, inner, after] = /^(\s*)(.*?)(\s*)$/s.exec(text);
        return `${before}${run.style}${inner}${run.style}${after}`;
    }).join("");
    return rejoined(text.replace(/ {2,}/g, " ")).trim();
}

/** Runs as plain text, without their styles. */
export function plainText(runs)
{
    return rejoined(runs.map((run) => run.text).join("").replace(/\s+/g, " ")).trim();
}

/**
 * A word broken at the end of a line, joined: with its hyphen, as Illimi-tata; without it, where the PDF breaks words, when the PDF writes the word whole
 * elsewhere and never with the hyphen, as Übungsbonus, or always, where its words take a hyphen before a capital only, as in German.
 */
export function joined(match, first, second)
{
    const whole = `${first}${second}`.toLowerCase();
    return breaks.always || (breaks.words?.has(whole) && !breaks.words.has(`${first}-${second}`.toLowerCase())) ? first : `${first}-`;
}

/** The words of a PDF's lines, in lower case, those with a hyphen too, but at the end of a line. */
export function wordsOf(lines)
{
    const words = new Set();

    for (const line of lines) {
        for (const match of line.spans.map((span) => span.text).join("").matchAll(/[\p{L}\d]+(?:-[\p{L}\d]+)*/gu)) {
            words.add(match[0].toLowerCase());
            match[0].split("-").forEach((part) => words.add(part.toLowerCase()));
        }
    }

    return words;
}

/** The style of a span, by its font. */
export function spanStyle(span)
{
    const bold = /Bold/.test(span.font);
    const italic = /Italic|Oblique/.test(span.font);
    return bold && italic ? "***" : bold ? "**" : italic ? "*" : "";
}

/** Runs of the same style one after the other, as one. */
export function joinRuns(runs)
{
    const joined = [];

    for (const run of runs) {
        const last = joined.at(-1);

        if (last !== undefined && (last.style === run.style || run.text.trim() === "")) {
            last.text += run.text;
        } else if (last !== undefined && last.text.trim() === "") {
            joined.pop();
            joined.push({ text: last.text + run.text, style: run.style });
        } else {
            joined.push({ ...run });
        }
    }

    return joined;
}

export function trimStart(runs)
{
    const trimmed = runs.map((run) => ({ ...run }));

    while (trimmed.length > 0 && trimmed[0].text.trim() === "") {
        trimmed.shift();
    }

    if (trimmed.length > 0) {
        trimmed[0].text = trimmed[0].text.trimStart();
    }

    return trimmed;
}

export function trimmedRuns(runs)
{
    const trimmed = runs.map((run) => ({ ...run }));

    if (trimmed.length > 0) {
        trimmed[0].text = trimmed[0].text.trimStart();
    }

    return trimmed;
}
