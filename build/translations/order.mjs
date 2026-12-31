// The sections of a translated page in the order of the English page's: a translated SRD sorts a creature's traits and a class's options by its own names, and the
// engine tells which section of the translation is which of the page's by its place (rpg-engine SYS-14). Sections are matched among those under the same
// heading, by the system's words in their titles and texts, by the pages their texts name in italics, as the spell an invocation casts, by the numbers of their
// texts, and by how often two titles stand together on the other pages.

/** The pages with their translated body's sections in the English order; each page is { path, name, english, translated }, the bodies without frontmatter. */
export function inEnglishOrder(pages, words)
{
    const trees = pages.map((page) => ({ own: tree(page.english), theirs: tree(page.translated) }));
    const known = { words: wordsOf(words), together: titlesTogether(trees), names: namesOf(pages) };
    return pages.map((page, index) => {
        sortLike(trees[index].own, trees[index].theirs, known);
        return { ...page, translated: textOf(trees[index].theirs) };
    });
}

/** Puts the sections of a node in the order of the English node's, each with those under it; a node with another number of them stays as it is. */
function sortLike(own, theirs, known)
{
    if (own.children.length !== theirs.children.length) {
        return;
    }

    const scores = own.children.map((one, row) => theirs.children.map((other, column) => likeness(one, other, known) + (row === column ? 0.05 : 0)));
    theirs.children = assignment(scores).map((column) => theirs.children[column]);
    own.children.forEach((one, index) => sortLike(one, theirs.children[index], known));
}

/** How much a section of the translation looks like one of the page. */
function likeness(one, other, known)
{
    const [title, translated] = [plain(one.title), plain(other.title)];
    const word = known.words.get(title);
    const [length, otherLength] = [one.text.length + 40, other.text.length + 40];
    return (word === undefined ? 0 : word === translated ? 6 : -2)
        + 5 * known.together(title, translated)
        + 4 * shared(numbersOf(one), numbersOf(other))
        + 4 * termsShared(textOf(one), textOf(other), known.words)
        + 6 * shared(pagesNamed(one, known.names.english), pagesNamed(other, known.names.translated))
        + (one.children.length === other.children.length ? 0.5 : 0)
        + Math.min(length, otherLength) / Math.max(length, otherLength);
}

/** How many of the system's words in a text the other has in its language, from 0 to 1, told by how they begin, as a language bends their end; a half for none. */
function termsShared(text, translated, words)
{
    const theirs = tokensOf(translated).map(beginning);
    const terms = [...new Set(tokensOf(text))].flatMap((token) => (token.length > 3 && words.has(token) ? [words.get(token).split(/[\s']/).findLast((part) => part.length > 3)] : [])).filter((term) => term !== undefined);
    return terms.length === 0 ? 0.5 : terms.filter((term) => theirs.includes(beginning(term))).length / terms.length;
}

/** The path of each page by its English name and by its translated one, as a text names a spell: without what tells it apart, as (spell). */
function namesOf(pages)
{
    const paths = (nameOf) => new Map(pages.map((page) => [plain(nameOf(page)), page.path]));
    return { english: paths((page) => page.path.split("/").at(-1).slice(0, -3)), translated: paths((page) => page.name) };
}

/** The paths of the pages a section names in italics. */
function pagesNamed(node, paths)
{
    const names = [...textOf(node).matchAll(/(?<!\*)\*([^*\n]+)\*(?!\*)/g)].map((found) => paths.get(plain(found[1])));
    return [...new Set(names.filter((path) => path !== undefined))];
}

function tokensOf(text)
{
    return text.toLowerCase().match(/\p{L}+/gu) ?? [];
}

function beginning(word)
{
    return word.slice(0, 5);
}

/** The numbers a section tells whatever its language: its dice, its bonuses, its difficulties, its days and its distances, feet in meters. */
function numbersOf(node)
{
    const text = `${node.title}\n${textOf(node)}`.replace(/(\d+)[dwW](\d+)/g, (_, count, sides) => ` ${count}d${sides} `);
    const inMeters = text.replace(/(\d+)(?:\/(\d+))?(?:-| )(?:foot|feet|ft)/g, (_, near, far) => ` ${meters(near)} ${far === undefined ? "" : meters(far)} `).replaceAll(",", ".");
    return [...inMeters.matchAll(/\d+d\d+|[+]\d+|\d+(?:\.\d+)?/g)].map((found) => found[0]);
}

function meters(feet)
{
    return String(Math.round(Number(feet) * 3) / 10);
}

/** How much of two lists of numbers is the same, from 0 to 1; a half for two empty ones. */
function shared(first, second)
{
    if (first.length + second.length === 0) {
        return 0.5;
    }

    const left = [...second];
    const same = first.filter((one) => {
        const at = left.indexOf(one);
        return at !== -1 && left.splice(at, 1).length === 1;
    }).length;
    return 2 * same / (first.length + second.length);
}

/** The column of each row that gives the highest sum of scores, each column once (the Hungarian method). */
function assignment(scores)
{
    const size = scores.length;
    const [rows, columns, rowOf, way] = [Array(size + 1).fill(0), Array(size + 1).fill(0), Array(size + 1).fill(0), Array(size + 1).fill(0)];

    for (let row = 1; row <= size; row += 1) {
        rowOf[0] = row;
        let column = 0;
        const least = Array(size + 1).fill(Infinity);
        const used = Array(size + 1).fill(false);

        do {
            used[column] = true;
            let [delta, next] = [Infinity, 0];

            for (let other = 1; other <= size; other += 1) {
                if (used[other]) {
                    continue;
                }

                const cost = -scores[rowOf[column] - 1][other - 1] - rows[rowOf[column]] - columns[other];

                if (cost < least[other]) {
                    [least[other], way[other]] = [cost, column];
                }

                if (least[other] < delta) {
                    [delta, next] = [least[other], other];
                }
            }

            for (let other = 0; other <= size; other += 1) {
                if (used[other]) {
                    rows[rowOf[other]] += delta;
                    columns[other] -= delta;
                } else {
                    least[other] -= delta;
                }
            }

            column = next;
        } while (rowOf[column] !== 0);

        while (column !== 0) {
            rowOf[column] = rowOf[way[column]];
            column = way[column];
        }
    }

    const result = Array(size);
    rowOf.slice(1).forEach((row, index) => {
        result[row - 1] = index;
    });
    return result;
}

/** A text as its sections, each with its own text and those under it. */
export function tree(text)
{
    const root = { level: 0, title: "", heading: "", text: "", children: [] };
    const open = [root];

    for (const line of text.replaceAll("\r", "").split("\n")) {
        const heading = /^(#{1,6})[ \t]+(.+?)[ \t]*$/.exec(line);

        if (heading === null) {
            const node = open.at(-1);
            node.text += `${line}\n`;
            continue;
        }

        const node = { level: heading[1].length, title: heading[2], heading: line, text: "", children: [] };

        while (open.at(-1).level >= node.level) {
            open.pop();
        }

        open.at(-1).children.push(node);
        open.push(node);
    }

    return root;
}

function textOf(node)
{
    return [node.heading === "" ? "" : `${node.heading}\n${node.text}`.trimEnd(), ...(node.heading === "" ? [node.text.trim()] : []), ...node.children.map(textOf)].filter((part) => part !== "").join("\n\n");
}

function wordsOf(words)
{
    return new Map(Object.entries(words).map(([english, word]) => [plain(english), plain(String(word))]));
}

/** Of a title and a translated one, how often they stand under the same heading, among the pages that have either: 1 when they always do. */
function titlesTogether(trees)
{
    const [own, theirs, both] = [new Map(), new Map(), new Map()];
    const count = (counts, key) => counts.set(key, (counts.get(key) ?? 0) + 1);

    const read = (first, second) => {
        if (first.children.length !== second.children.length) {
            return;
        }

        const [titles, translated] = [first, second].map((node) => [...new Set(node.children.map((child) => plain(child.title)))]);
        titles.forEach((title) => count(own, title));
        translated.forEach((title) => count(theirs, title));
        titles.forEach((title) => translated.forEach((other) => count(both, `${title}|${other}`)));
        // Only the groups that stand in their place whatever the order, as Traits and Actions, open the way to those under them.
        first.children.forEach((child, index) => read(child, second.children[index]));
    };

    trees.forEach((page) => read(page.own, page.theirs));
    return (title, other) => 2 * (both.get(`${title}|${other}`) ?? 0) / ((own.get(title) ?? 0) + (theirs.get(other) ?? 0) || 1);
}

/** A title without what a creature's own numbers put in it, as (Recharge 5–6) or (3/Day). */
function plain(title)
{
    return title.replace(/\s*\([^)]*\)/g, "").trim().toLowerCase();
}
