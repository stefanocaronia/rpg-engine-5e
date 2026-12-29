// The 5e's card of Personality (D-643): the alignment first, its icon large with its word, the grid of the nine with its cell lit and the line of the SRD
// that says what it means; then the traits, the ideal, the bond and the flaw, each with its label, as the dashboard draws a card of words.
import type { GroupProps, SheetNumber } from "rpg-engine/page";

/** The order of the grid's columns, law to chaos, and of its rows, good to evil. */
const ethics = ["lawful", "neutral", "chaotic"] as const;
const morals = ["good", "neutral", "evil"] as const;

/** What each of the nine says (pp. 58–59, Beyond 1st Level), as the package's words key it. */
const descriptions: Record<string, string> = {
    "lawful good": "Lawful good creatures can be counted on to do the right thing as expected by society. Gold dragons, paladins, and most dwarves are lawful good.",
    "neutral good": "Neutral good folk do the best they can to help others according to their needs. Many celestials, some cloud giants, and most gnomes are neutral good.",
    "chaotic good": "Chaotic good creatures act as their conscience directs, with little regard for what others expect. Copper dragons, many elves, and unicorns are chaotic good.",
    "lawful neutral": "Lawful neutral individuals act in accordance with law, tradition, or personal codes. Many monks and some wizards are lawful neutral.",
    neutral: "Neutral is the alignment of those who prefer to steer clear of moral questions and don't take sides, doing what seems best at the time. Lizardfolk, most druids, and many humans are neutral.",
    "chaotic neutral": "Chaotic neutral creatures follow their whims, holding their personal freedom above all else. Many barbarians and rogues, and some bards, are chaotic neutral.",
    "lawful evil": "Lawful evil creatures methodically take what they want, within the limits of a code of tradition, loyalty, or order. Devils, blue dragons, and hobgoblins are lawful evil.",
    "neutral evil": "Neutral evil is the alignment of those who do whatever they can get away with, without compassion or qualms. Many drow, some cloud giants, and goblins are neutral evil.",
    "chaotic evil": "Chaotic evil creatures act with arbitrary violence, spurred by their greed, hatred, or bloodlust. Demons, red dragons, and orcs are chaotic evil.",
};

/** The inside of Personality: the alignment, when written, over the other words of the card. */
export function PersonalityGroup({ values, words, field, language }: GroupProps)
{
    const alignment = values.find((value) => value.field === "alignment");
    const others = values.filter((value) => value.field !== "alignment");
    return (
        <div class="rows">
            {alignment !== undefined && <Alignment value={alignment} words={words} label={field("alignment")} language={language} />}
            {others.map((value) => (
                <div key={value.field} class="row row-text" data-field={value.field}>
                    <span class="label">{field(value.field)}</span>
                    <span class="text" dir="auto">{value.text}</span>
                </div>
            ))}
        </div>
    );
}

/** The cells of the grid an alignment lights, as column and row: one of the nine, or those a creature's "any chaotic alignment" allows; none unaligned. */
export function litCells(alignment: string): Set<string>
{
    const name = alignment.trim().toLowerCase();
    const all = ethics.flatMap((ethic, column) => morals.map((moral, row) => ({ ethic, moral, cell: `${column},${row}` })));
    const any = /^any (non-)?(\w+)? ?alignment$/.exec(name);

    if (any === null) {
        // One of the nine, or each it names, as "neutral good (50%) or neutral evil (50%)".
        const named = name.split(/\s+or\s+/).map((piece) => piece.replace(/\([^)]*\)/g, "").trim());
        return new Set(all.filter(({ ethic, moral }) => named.includes(nameOf(ethic, moral))).map(({ cell }) => cell));
    }

    const [, not, side] = any;
    const fits = (ethic: string, moral: string): boolean => side === undefined || (not === undefined) === (ethic === side || moral === side);
    return new Set(all.filter(({ ethic, moral }) => fits(ethic, moral)).map(({ cell }) => cell));
}

/** The name of one of the nine, as the files write it: neutral alone in the middle. */
function nameOf(ethic: string, moral: string): string
{
    return ethic === "neutral" && moral === "neutral" ? "neutral" : `${ethic} ${moral}`;
}

/** The alignment as a row of the card: its label, its icon and word beside the grid with its axes, and under them what it means. */
function Alignment({ value, words, label, language }: { value: SheetNumber; words: GroupProps["words"]; label: string; language: string; })
{
    // In lower case, as the package's words write the nine: a sheet may say Lawful Good.
    const name = value.text.trim().toLowerCase();
    const said = words(name);
    const description = descriptions[name];
    return (
        <div class="row row-text alignment" data-field="alignment">
            <span class="label">{label}</span>
            <p class="alignment-name">
                {value.icon !== undefined && (
                    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                        <path d={value.icon} />
                    </svg>
                )}
                {said.charAt(0).toLocaleUpperCase(language) + said.slice(1)}
            </p>
            <AlignmentGrid lit={litCells(value.text)} words={words} />
            {description !== undefined && <p class="alignment-text">{words(description)}</p>}
        </div>
    );
}

/** The nine in a grid, law to chaos across and good to evil down, the alignment's cells lit; each cell names its alignment to a pointer, the grid none to a screen reader. */
function AlignmentGrid({ lit, words }: { lit: Set<string>; words: GroupProps["words"]; })
{
    return (
        <div class="alignment-grid" aria-hidden="true">
            <span class="across">
                <span>{words("lawful")}</span>
                <span>{words("chaotic")}</span>
            </span>
            <span class="down">
                <span>{words("good")}</span>
                <span>{words("evil")}</span>
            </span>
            <div class="cells">
                {morals.flatMap((moral, row) => ethics.map((ethic, column) => <span key={`${column},${row}`} class={lit.has(`${column},${row}`) ? "cell lit" : "cell"} title={words(nameOf(ethic, moral))} />))}
            </div>
        </div>
    );
}
