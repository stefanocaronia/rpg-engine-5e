// The inside of the card of a death save (D-460, D-461): the portrait greyed in a ring that beats between the successes and the failures, the one button, the
// outcome once the dice land.
import { type BodyProps, Dice, Portrait, statusIcons } from "rpg-engine/page";
import { type SaveData, type SaveOutcome, saveOutcome } from "../shown.ts";
import { HeartLine, type HeartLineKind } from "./heart-line.tsx";

/** The inside of the card of a death save, from the question to its outcome, which the player closes once read. */
export function DeathSaveBody({ data, before, rolled, buttons, sent, answer, words, field }: BodyProps)
{
    const save = data as SaveData;
    const was = before as SaveData | undefined;
    const button = buttons[0];
    const rolling = sent !== undefined;
    // The outcome once the dice landed and what the server's code wrote of them came: from the card before the roll to the card after.
    const outcome = rolled === undefined || was === undefined ? undefined : saveOutcome(was, save);
    const shown = was ?? save;
    const successes = outcome?.successes ?? (rolled === undefined ? save : shown).successes.value;
    const failures = outcome?.failures ?? (rolled === undefined ? save : shown).failures.value;
    const highest = `${save.highest.value} ${field(save.highest.field)}`;
    const told = rolled === undefined ? (rolling ? "rolling" : "asking") : outcome === undefined ? "told" : `told ${outcome.kind}`;
    const said = outcome === undefined ? "" : outcomeWords(outcome, highest, words);
    const label = (side: "successes" | "failures"): string => words(side === "successes" ? "Successes" : "Failures");
    const of = (value: number, max: number): string => words("{value} of {max}", { value, max });
    return (
        <div class={`death-save ${told}`}>
            <div class="dying-life">
                <HeartLine line={heartLine(outcome?.kind)} />
                <Marks kind="successes" label={label("successes")} value={successes} most={save.successes.most} lit={outcome?.kind === "success" || outcome?.kind === "stable" ? 1 : 0} of={of} />
                <span class="dying-token">
                    <Portrait name={save.who} large />
                </span>
                <Marks kind="failures" label={label("failures")} value={failures} most={save.failures.most} lit={outcome?.count ?? 0} of={of} />
            </div>
            <div class="dying-foot">
                {rolled === undefined && button !== undefined && (
                    <button type="button" class={rolling ? "dying-roll sent" : "dying-roll"} disabled={rolling} aria-describedby="dying-stakes" onClick={() => answer(0)}>
                        {button.dice !== undefined && <Dice notation={button.dice} />}
                        <span class="asked-check-name">{button.name}</span>
                        {button.dice !== undefined && <span class="visually-hidden">{button.dice}</span>}
                    </button>
                )}
                {/* The outcome in words where the button was, as tall, so that the card does not move; a screen reader hears it as it comes. */}
                <p class="dying-word" role="status">
                    {rolled !== undefined && (
                        <>
                            <span aria-hidden="true">
                                {outcome === undefined ? rolled.total : `${rolled.total} · `}
                                {outcome?.kind === "dead" && (
                                    <svg class="person-skull" viewBox="0 0 24 24" aria-hidden="true">
                                        <path d={statusIcons.dead} />
                                    </svg>
                                )}
                                {said}
                            </span>
                            <span class="visually-hidden">
                                {outcome === undefined
                                    ? String(rolled.total)
                                    : `${rolled.total}: ${said}. ${label("successes")}: ${of(successes, save.successes.most)}; ${label("failures")}: ${of(failures, save.failures.most)}.`}
                            </span>
                        </>
                    )}
                </p>
                <p id="dying-stakes" class="dying-stakes">
                    {[
                        words("{value} or more: a success", { value: save.atLeast }),
                        save.lowest === 2 ? words("{face}: two failures", { face: 1 }) : words("{face}: {count} failures", { face: 1, count: save.lowest }),
                        words("{face}: back up with {value}", { face: save.sides, value: highest }),
                    ].join(" · ")}
                </p>
            </div>
        </div>
    );
}

/** A side's marks, successes as circles, failures as squares; the last `lit` of those marked are new, lit as they come. */
function Marks({ kind, label, value, most, lit, of }: { kind: "successes" | "failures"; label: string; value: number; most: number; lit: number; of(value: number, max: number): string; })
{
    return (
        <div class={kind === "failures" ? "person-side bad" : "person-side good"}>
            <span class="eyebrow person-label" aria-hidden="true">{label}</span>
            <span class="person-marks">
                {Array.from({ length: most }, (_, index) => (
                    <span
                        key={index}
                        class={["person-mark", index < value ? "marked" : "", index < value && index >= value - lit ? "new" : ""].filter((name) => name !== "").join(" ")}
                        aria-hidden="true"
                    />
                ))}
                <span class="visually-hidden">{`${label}: ${of(value, most)}`}</span>
            </span>
        </div>
    );
}

/** The outcome in the 5e's words. */
function outcomeWords(outcome: SaveOutcome, highest: string, words: BodyProps["words"]): string
{
    switch (outcome.kind) {
        case "success":
            return words("Success");
        case "stable":
            return words("Stable");
        case "failure":
            return words("Failure");
        case "failures":
            return outcome.count === 2 ? words("Two failures") : words("{count} failures", { count: outcome.count });
        case "dead":
            return words("Dead");
        case "back":
            return words("Back up with {value}", { value: highest });
    }
}

/** The line of the heart for an outcome: faint while it is to roll, a beat at a success, weaker at a failure, strong back on their feet, flat at the last. */
function heartLine(kind: SaveOutcome["kind"] | undefined): HeartLineKind
{
    return kind === undefined ? "faint" : kind === "back" ? "strong" : kind === "dead" ? "flat" : kind === "success" || kind === "stable" ? "beat" : "weak";
}
