// The inside of the card of the hit dice of a rest (D-492, ASK-14): who rests and the points the dice give, a row for each die with its button, the dice rolled.
import type { CSSProperties } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { type BodyProps, Dice, Icon, Portrait, type RestDice } from "rpg-engine/page";

type Words = BodyProps["words"];

// How long the points take to climb to what a die gave.
const climbTime = 400;
// The kit's check, drawn on a grid of 24.
const checkPath = "M5 12.5l4.5 4.5L19 7.5";

/**
 * The inside of the card of the hit dice of a rest (ASK-14): the points as a bar that keeps where the rest began; a row for each die with its pips and its
 * button; the dice rolled as chips; the one button that ends it. What a roll changes shows once its dice land.
 */
export function HitDiceBody({ rest, buttons, sent, answer, words, field, number, reducedMotion }: BodyProps)
{
    const element = useRef<HTMLDivElement>(null);
    const done = useRef<HTMLButtonElement>(null);
    const [leaving, setLeaving] = useState(false);
    const value = useClimb(rest?.gives.value ?? 0, reducedMotion);

    // The last die spent, the focus that was on a button to roll goes to the one that ends it.
    const left = rest?.dice.some((dice) => dice.value > 0) === true;

    useEffect(() => {
        const active = (element.current?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement ?? null;

        if (!left && active !== null && element.current?.contains(active) === true) {
            done.current?.focus();
        }
    }, [left]);

    if (rest === undefined) {
        return null;
    }

    const last = rest.rolls.at(-1);
    const busy = sent !== undefined || leaving;

    const end = (): void => {
        if (!busy) {
            setLeaving(true);
            answer(buttons.length - 1);
        }
    };

    return (
        <div ref={element} class={leaving ? "hit-dice leaving" : "hit-dice"}>
            <div class="spend-play">
                <div class="spend-life">
                    <span class="spend-token">
                        <Portrait name={rest.who} />
                    </span>
                    <Points gives={rest.gives} shown={value} words={words} field={field} number={number} />
                </div>
                <ul class="spend-rows">
                    {rest.dice.map((dice, index) => <DiceRow key={dice.field} dice={dice} label={field(dice.field)} fresh={last?.field === dice.field} sent={sent === index} busy={busy} words={words} onRoll={() => answer(index)} />)}
                </ul>
            </div>
            <div class="spend-foot">
                {rest.rolls.length === 0 ? <p class="spend-hint">{words("One die at a time: stop when you like.")}</p> : <RolledDice rest={rest} words={words} />}
                <button ref={done} type="button" class={left ? "spend-done" : "spend-done last"} aria-disabled={busy ? "true" : undefined} onClick={end}>
                    {rest.rolls.length === 0 ? words("I spend none") : words("Done")}
                </button>
            </div>
            {/* Each die as it lands, for a screen reader: what it gave and what is left. */}
            <p class="visually-hidden" role="status">{last === undefined ? "" : landedText(rest, last, words, field)}</p>
        </div>
    );
}

/** The points the dice give, the number shown as it climbs, and their bar: where the rest began, then what it gave. */
function Points({ gives, shown, words, field, number }: { gives: RestDice["gives"]; shown: number; words: Words; field: BodyProps["field"]; number: BodyProps["number"]; })
{
    const gained = gives.value - gives.from;
    const full = gives.max !== undefined && gives.value >= gives.max;
    return (
        <div class="spend-points">
            <span class="spend-points-head">
                <span class="eyebrow">{field(gives.field)}</span>
                <span class="spend-points-number">
                    <b>{number(shown)}</b>
                    {gives.max !== undefined && <span class="spend-points-max">/{number(gives.max)}</span>}
                </span>
                {gained > 0 && <span class="spend-gain">+{number(gained)}</span>}
                {full && (
                    <span class="spend-full">
                        <Icon path={checkPath} />
                        {words("at the maximum")}
                    </span>
                )}
            </span>
            {gives.max !== undefined && gives.max > 0 && (
                <span
                    class="bar spend-bar"
                    role="meter"
                    aria-label={field(gives.field)}
                    aria-valuemin={0}
                    aria-valuemax={gives.max}
                    aria-valuenow={gives.value}
                    aria-valuetext={words("{value} of {max}", { value: gives.value, max: gives.max })}
                >
                    <span class="fill spend-now" style={{ "--fill": String(share(gives.value, gives.max)) } as CSSProperties} />
                    {gives.from > 0 && <span class="fill spend-before" style={{ "--fill": String(share(gives.from, gives.max)) } as CSSProperties} />}
                </span>
            )}
        </div>
    );
}

/** A kind of die: its name, those left as pips, or as a count past ten, and its button; `fresh` when the last die rolled is one of these. */
function DiceRow({ dice, label, fresh, sent, busy, words, onRoll }: { dice: RestDice["dice"][number]; label: string; fresh: boolean; sent: boolean; busy: boolean; words: Words; onRoll(): void; })
{
    const out = dice.value <= 0;
    const left = words("{value} of {max}", { value: dice.value, max: dice.max });
    return (
        <li class={out ? "spend-row out" : "spend-row"}>
            <span class="spend-row-name">{label}</span>
            {dice.max <= 10
                ? (
                    <span class="pips spend-pips" role="img" aria-label={`${label}: ${left}`}>
                        {Array.from({ length: dice.max }, (_, pip) => <span key={pip} class={["pip", pip < dice.value ? "on" : "", fresh && pip === dice.value ? "fresh" : ""].filter((name) => name !== "").join(" ")} />)}
                    </span>
                )
                : <span class="spend-count">{left}</span>}
            <button type="button" class={sent ? "spend-roll sent" : "spend-roll"} aria-disabled={out || busy ? "true" : undefined} onClick={() => !out && !busy && onRoll()}>
                <Dice notation={`1d${dice.sides}`} />
                <span class="asked-check-name">{out ? words("None left") : words("Roll")}</span>
                {!out && dice.adds !== 0 && <span class="asked-dice">{signed(dice.adds)}</span>}
                <span class="visually-hidden">{label}</span>
            </button>
        </li>
    );
}

/** The dice rolled so far, each a chip with its face, what it adds and its total, the last one lit. */
function RolledDice({ rest, words }: { rest: RestDice; words: Words; })
{
    return (
        <ol class="spend-chips" aria-label={words("Dice rolled")}>
            {rest.rolls.map((roll, index) => {
                const sides = rest.dice.find((dice) => dice.field === roll.field)?.sides;
                return (
                    <li key={roll.id} class={index === rest.rolls.length - 1 ? "spend-chip fresh" : "spend-chip"}>
                        <span class="die-chip">
                            {sides !== undefined && <Dice notation={`1d${sides}`} />}
                            {roll.face}
                        </span>
                        {roll.adds !== 0 && <span class="spend-chip-adds">{signed(roll.adds)}</span>}
                        <span class="spend-chip-total">= {roll.total}</span>
                    </li>
                );
            })}
        </ol>
    );
}

/** "Hit dice d8: 6 +2 = 8. HP: 22 of 27. Left: 1.": a die as it landed, for a screen reader. */
function landedText(rest: RestDice, roll: RestDice["rolls"][number], words: Words, field: BodyProps["field"]): string
{
    const dice = rest.dice.find((counter) => counter.field === roll.field);
    const points = rest.gives.max === undefined ? String(rest.gives.value) : words("{value} of {max}", { value: rest.gives.value, max: rest.gives.max });
    const rolled = `${roll.face}${roll.adds === 0 ? "" : ` ${signed(roll.adds)}`} = ${roll.total}`;
    return `${field(roll.field)}: ${rolled}. ${field(rest.gives.field)}: ${points}.${dice === undefined ? "" : ` ${words("Left: {count}", { count: dice.value })}`}`;
}

/** What a die adds, with its sign: +2, −1. */
function signed(value: number): string
{
    return value < 0 ? `−${Math.abs(value)}` : `+${value}`;
}

/** A value's share of its maximum, from 0 to 1. */
function share(value: number, max: number): number
{
    return Math.min(1, Math.max(0, value / max));
}

/** A number that climbs to its new value in a moment, at once for a player who asked for less motion. */
function useClimb(target: number, still: boolean): number
{
    const [value, setValue] = useState(target);
    const from = useRef(target);

    useEffect(() => {
        const start = from.current;
        from.current = target;

        if (start === target || still) {
            setValue(target);
            return;
        }

        const began = performance.now();
        let frame = 0;

        const step = (now: number): void => {
            const part = Math.min(1, (now - began) / climbTime);
            setValue(Math.round(start + (target - start) * part));

            if (part < 1) {
                frame = requestAnimationFrame(step);
            }
        };

        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [target]);

    return value;
}
