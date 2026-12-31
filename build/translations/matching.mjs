// Which section each English page is: by hand, by place, or by what both hold.
import { englishFeatures, englishTextFeatures, localTextFeatures, merged, similarity } from "./fingerprints.mjs";
import { code, english, language, localWords } from "./source.mjs";

/**
 * Each English page matched to its translated section: by hand, or by a fingerprint it was sure of, as the table kept it; by place, as races, classes and lists are found; else by fingerprint,
 * the most alike first, each section to one page. A match is uncertain when another section is almost as alike.
 */
export function matched(pages, all, kept)
{
    const result = new Map();
    const taken = new Set();

    for (const page of pages) {
        const hand = kept[page.path];

        if (hand?.by === "hand") {
            const found = hand.none === undefined ? all.find((one) => one.kind === page.kind && one.page === hand.page && (one.name === hand[code] || one.id === `${hand[code]} (p. ${hand.page})`)) : undefined;

            if (hand.none === undefined && found === undefined) {
                throw new Error(`matches/${code}.json matches ${page.path} by hand to ${hand[code]} on p. ${hand.page}, which is no ${page.kind} of the ${language.name} SRD: fix the entry.`);
            }

            result.set(page.path, { section: found, by: "hand", none: hand.none });
            taken.add(found);
        }
    }

    // A match a run was sure of stays, though the English page or the words its fingerprint is made of have changed since; but where two
    // sections share a name on a page, which one it was is told by the fingerprint again.
    for (const page of pages.filter((one) => kept[one.path]?.by === "fingerprint" && kept[one.path].uncertain === undefined)) {
        const { [code]: name, page: number } = kept[page.path];
        const [found, twin] = all.filter((one) => one.kind === page.kind && one.page === number && one.name === name && !taken.has(one));

        if (found !== undefined && twin === undefined) {
            result.set(page.path, { section: found, by: "fingerprint" });
            taken.add(found);
        }
    }

    for (const one of all.filter((candidate) => candidate.fixed !== undefined || candidate.joins !== undefined || candidate.kind === "variant")) {
        if (one.fixed !== undefined && !result.has(one.fixed)) {
            result.set(one.fixed, { section: one, by: "place" });
        }

        taken.add(one);
    }

    const lists = spellListMembers(all);
    const spellNames = new Map(pages.filter((page) => page.kind === "spell").map((page) => [page.name.toLowerCase(), page.name.toLowerCase()]));
    const localSpells = new Map();

    for (const kind of ["spell", "magic item", "creature", "gear"]) {
        const open = pages.filter((page) => page.kind === kind && !result.has(page.path));
        const candidates = all.filter((one) => one.kind === kind && !taken.has(one));
        const withText = kind !== "creature";
        const english = (page) => (withText ? merged(englishFeatures(page), englishTextFeatures(page.body, spellNames)) : englishFeatures(page));
        const local = (one) => merged(one.features, withText ? localTextFeatures(one.body, localSpells) : new Map(), kind === "spell" ? lists.get(one.name.toLowerCase()) : new Map());
        matchByFingerprint(open, candidates, result, english, local);

        if (kind === "spell") {
            for (const [path, match] of result) {
                if (match.section?.kind === "spell") {
                    localSpells.set(match.section.name.toLowerCase(), path.slice("world/topics/".length, -3).toLowerCase());
                }
            }
        }
    }

    return result;
}

/** Each spell's lists, by its translated name, as the lists of the SRD give them: "list Wizard". */
function spellListMembers(all)
{
    const members = new Map();

    for (const list of all.filter((one) => one.kind === "spell list")) {
        const className = english.find((page) => page.path === list.fixed).name.replace(/ Spells$/, "");

        for (const name of list.levels.flatMap((level) => level.names)) {
            const features = members.get(name.toLowerCase()) ?? new Map();
            features.set(`list ${className}`, 1);
            members.set(name.toLowerCase(), features);
        }
    }

    return members;
}

/**
 * Matches the open pages of a kind to its sections, the most alike pair first, each once; a name words/it.yaml gives counts as much as a whole fingerprint.
 * A match is uncertain when it is little alike, or when a page or a section still free is almost as alike to it.
 */
function matchByFingerprint(open, candidates, result, englishOf, localOf)
{
    const names = new Map(open.map((page) => [page.path, (language.names[page.name] ?? localWords[page.name])?.toLowerCase()]));
    const local = new Map(candidates.map((candidate) => [candidate, localOf(candidate)]));
    const scores = open.map((page) => {
        const features = englishOf(page);
        return candidates.map((candidate) => ({ page, candidate, score: similarity(features, local.get(candidate)) + (names.get(page.path) === candidate.name.toLowerCase() ? 1 : 0) }));
    });
    const pairs = scores.flat().sort((first, second) => second.score - first.score || ordered(first.page.path, second.page.path) || ordered(first.candidate.id, second.candidate.id));
    const usedPages = new Set();
    const usedCandidates = new Set();

    for (const pair of pairs) {
        if (usedPages.has(pair.page) || usedCandidates.has(pair.candidate)) {
            continue;
        }

        usedPages.add(pair.page);
        usedCandidates.add(pair.candidate);
        const rivals = pairs.filter((other) => other !== pair && ((other.page === pair.page && !usedCandidates.has(other.candidate)) || (other.candidate === pair.candidate && !usedPages.has(other.page))));
        const rival = Math.max(0, ...rivals.map((other) => other.score));
        const uncertain = pair.score < 0.6
            ? `little alike (${pair.score.toFixed(2)})`
            : pair.score - rival < 0.08
            ? `another is almost as alike (${pair.score.toFixed(2)} against ${rival.toFixed(2)})`
            : undefined;
        result.set(pair.page.path, { section: pair.candidate, by: "fingerprint", score: pair.score, ...(uncertain === undefined ? {} : { uncertain }) });
    }
}

/** Two texts in the order of their code units, the same on every machine. */
export function ordered(first, second)
{
    return first < second ? -1 : first > second ? 1 : 0;
}
