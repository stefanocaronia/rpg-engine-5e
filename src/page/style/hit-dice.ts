// The style of the card of a rest's hit dice.
export const hitDiceStyle = `
/* The dice of a rest the master asks the player to spend (D-492, ASK-14): a card in the frame of the master's question, which stays while they roll. Who rests
   and the points the dice give, as a bar that keeps where the rest began; a row for each kind of die with its pips and its button; the dice rolled as chips;
   the one button that ends it. Wide, the points and the dice side by side; narrow, one under the other. */
.spend-play {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: 12px 24px;
    max-width: 880px;
    margin-bottom: 12px;
}

.spend-life {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr);
    align-items: center;
    gap: 14px;
}

.spend-token .token {
    --size: 56px;
}

.spend-points {
    display: grid;
    gap: 6px;
    min-width: 0;
}

.spend-points-head {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 4px 10px;
}

.spend-points-number {
    font-variant-numeric: tabular-nums;
}

.spend-points-number b {
    font-size: 1.6rem;
    font-weight: 700;
    line-height: 1;
}

.spend-points-max {
    color: var(--muted);
    font-weight: 700;
}

.spend-gain {
    color: var(--ally);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}

.spend-full {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    color: var(--muted);
    font-size: 0.85rem;
    font-weight: 600;
}

.spend-full svg.icon {
    width: 16px;
    height: 16px;
    color: var(--ally);
    stroke-width: 2.5;
}

/* Where the rest began, solid; what it gave, the same green lighter in both themes, a notch between them on the side the bar grows to. */
.bar.spend-bar {
    width: 100%;
    height: 12px;
    border-radius: var(--radius-s);
}

.spend-bar .spend-now {
    background: light-dark(color-mix(in srgb, var(--ally) 50%, var(--float)), color-mix(in srgb, var(--ally) 55%, white));
}

.spend-bar .spend-before {
    border-inline-end: 2px solid var(--float);
    background: var(--ally);
}

.spend-rows {
    display: grid;
    gap: 8px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.spend-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 4px 12px;
    padding-block: 6px;
    padding-inline: 12px 6px;
    border-radius: var(--radius-m);
    background: var(--panel-2);
}

.spend-row-name {
    font-weight: 700;
}

.spend-row.out .spend-row-name {
    color: var(--muted);
}

.spend-pips {
    gap: 6px;
}

.spend-pips .pip {
    width: 16px;
    height: 16px;
    border-width: 2px;
}

/* The die just spent: a ring around its pip. */
.spend-pips .pip.fresh {
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--accent) 25%, transparent);
}

.spend-count {
    color: var(--muted);
    font-weight: 700;
    font-variant-numeric: tabular-nums;
}

.spend-roll {
    /* The die in front hides its lines with the button's gold. */
    --die-ground: var(--gold);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: 116px;
    min-height: 44px;
    padding-block: 6px;
    padding-inline: 12px 16px;
    border: 0;
    border-radius: var(--radius-m);
    background: var(--gold);
    color: var(--on-gold);
    font: inherit;
    font-weight: 600;
    box-shadow: var(--raise);
    cursor: pointer;
}

.spend-roll[aria-disabled="true"] {
    cursor: default;
    opacity: 0.55;
}

.spend-roll.sent {
    opacity: 1;
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}

.spend-row.out .spend-roll {
    --die-ground: transparent;
    background: transparent;
    color: var(--muted);
    box-shadow: inset 0 0 0 1px var(--rule);
    opacity: 1;
}

.spend-foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    max-width: 880px;
}

.spend-hint {
    margin: 0;
    color: var(--muted);
    font-size: 0.85rem;
}

.spend-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 6px 10px;
    margin: 0;
    padding: 0;
    list-style: none;
}

.spend-chip {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-variant-numeric: tabular-nums;
}

.spend-chip .die-chip {
    box-shadow: inset 0 0 0 1px var(--rule);
}

.spend-chip.fresh .die-chip {
    box-shadow: inset 0 0 0 2px var(--accent);
}

.spend-chip-adds {
    color: var(--muted);
    font-size: 0.85rem;
    font-weight: 600;
}

.spend-chip-total {
    font-weight: 700;
}

.spend-done {
    min-height: 44px;
    margin-inline-start: auto;
    padding: 8px 18px;
    border: 1px solid var(--rule);
    border-radius: var(--radius-m);
    background: var(--panel-2);
    color: var(--ink);
    font: inherit;
    font-weight: 600;
    cursor: pointer;
}

.spend-done[aria-disabled="true"] {
    cursor: default;
    opacity: 0.55;
}

/* Wide, the button keeps its width as its words change at the first die. */
@media (min-width: 601px) {
    .spend-done {
        min-width: 8.5em;
    }
}

/* With no die left, ending it is all there is to do. */
.spend-done.last {
    border-color: transparent;
    background: var(--gold);
    color: var(--on-gold);
    box-shadow: var(--raise);
}

@media (prefers-reduced-motion: no-preference) {
    .spend-chip.fresh {
        animation: spend-pop var(--medium) var(--ease-bounce) both;
    }

    .spend-pips .pip {
        transition: background-color var(--short) var(--ease), box-shadow var(--short) var(--ease);
    }
}

@keyframes spend-pop {
    from {
        opacity: 0;
        transform: scale(0.6);
    }
}

@media (max-width: 600px) {
    .spend-play {
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        margin-bottom: 10px;
    }

    .spend-life {
        gap: 10px;
    }

    .spend-token .token {
        --size: 44px;
    }

    .spend-points-number b {
        font-size: 1.35rem;
    }

    .spend-row {
        grid-template-columns: minmax(0, 1fr) auto;
        padding-inline: 10px 6px;
    }

    .spend-row-name {
        grid-column: 1;
        grid-row: 1;
        font-size: 0.85rem;
    }

    .spend-pips,
    .spend-count {
        grid-column: 1;
        grid-row: 2;
    }

    .spend-pips .pip {
        width: 14px;
        height: 14px;
    }

    .spend-roll {
        grid-column: 2;
        grid-row: 1 / span 2;
        min-width: 104px;
    }

    .spend-foot {
        gap: 8px;
    }

    .spend-done {
        flex: 1 1 100%;
    }

    .spend-hint {
        font-size: 0.85rem;
    }
}

/* Right to left, the numbers with their signs stay in their order, as the dashboard keeps its own. */
:is(.asked-dice, .spend-gain, .spend-chip-adds):dir(rtl) {
    direction: ltr;
    unicode-bidi: isolate;
}

.hit-dice {
    margin-top: 12px;
}

/* The portrait without the pip of its side. */
.spend-token .side-pip {
    display: none;
}
`;
