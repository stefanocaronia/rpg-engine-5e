// The style of the line of the heart and of the card of a death save.
export const deathSaveStyle = `
/* The inside of the card of a death save (D-460, D-461), in the tint of danger until the outcome is told: the portrait greyed in a ring that beats, the line
   of the heart behind it, the successes on one side and the failures on the other, the one button under them. The outcome sets its tint: gold back on
   their feet, green stable, grey at the last failure, the line flat. */
.death-save {
    --tint: var(--low);
    display: grid;
    gap: 12px;
}

.death-save.back {
    --tint: var(--gold);
}

.death-save.stable {
    --tint: var(--ally);
}

.death-save.dead {
    --tint: var(--muted);
}

.dying-life {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    gap: 12px;
    min-height: 112px;
}

/* The line runs between the two sides, behind the portrait. */
.dying-line {
    position: absolute;
    top: calc(50% - 30px);
    inset-inline-start: 120px;
    width: calc(100% - 240px);
    height: 60px;
    overflow: visible;
    color: var(--tint);
    opacity: 0.6;
    pointer-events: none;
}

.dying-line path {
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linejoin: round;
    vector-effect: non-scaling-stroke;
}

.person-mark.new {
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--mark) 30%, transparent);
}

.person-mark::after {
    content: "";
    position: absolute;
    inset: -7px;
    border: 2px solid var(--mark);
    border-radius: inherit;
    opacity: 0;
}

/* The portrait in its ring, greyed while dying: in colour again on the highest face, darker at the last failure. */
.dying-token {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    width: 102px;
    height: 102px;
    border: 3px solid var(--tint);
    border-radius: 50%;
    background: var(--float);
    transition: border-color var(--long) var(--ease);
}

.dying-token .token {
    --size: 90px;
}

.dying-token .token > :is(img, .initials) {
    filter: grayscale(0.85) brightness(0.8);
    transition: filter var(--long) var(--ease);
}

.death-save.back .dying-token .token > :is(img, .initials) {
    filter: none;
}

.death-save.dead .dying-token .token > :is(img, .initials) {
    filter: grayscale(1) brightness(0.5);
}

.dying-token::after {
    content: "";
    position: absolute;
    inset: -3px;
    border: 3px solid var(--tint);
    border-radius: 50%;
    opacity: 0;
    pointer-events: none;
}

.dying-foot {
    display: grid;
    justify-items: center;
    gap: 8px;
    text-align: center;
}

.dying-roll {
    /* The die in front hides the lines of the one behind it with the button's gold, as a check's button. */
    --die-ground: var(--gold);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    min-width: min(320px, 100%);
    min-height: 48px;
    padding: 8px 20px;
    border: 0;
    border-radius: var(--radius-m);
    background: var(--gold);
    color: var(--on-gold);
    font: inherit;
    font-weight: 600;
    box-shadow: var(--raise);
    cursor: pointer;
}

.dying-roll:disabled {
    cursor: default;
    opacity: 0.55;
}

.dying-roll.sent {
    opacity: 1;
    outline: 2px solid var(--accent);
    outline-offset: 2px;
}

.dying-stakes {
    margin: 0;
    color: var(--muted);
    font-size: 0.85rem;
}

/* The outcome, large where the button was and as tall: the total, then the word, green for a success, red for a failure, gold on its feet. */
.dying-word {
    display: grid;
    place-items: center;
    min-height: 48px;
    margin: 0;
    color: var(--low);
    font-size: 1.6rem;
    font-weight: 800;
    line-height: 1.2;
}

.dying-word:empty {
    display: none;
}

.death-save:is(.success, .stable) .dying-word {
    color: var(--ally);
}

/* A total the system's code wrote nothing of: no outcome, so no colour of one. */
.death-save.told:not(.success, .stable, .failure, .failures, .dead, .back) .dying-word {
    color: var(--ink);
}

.death-save.back .dying-word {
    color: var(--gold-ink);
}

/* Motion only for who wants it: the ring beats while dying, slower once stable, bursts on the highest face; the new mark pops. Reduced, the states alone. */
@media (prefers-reduced-motion: no-preference) {
    .death-save:is(.asking, .rolling, .success, .failure, .failures) .dying-token::after {
        animation: dying-beat 1.6s var(--ease-out) infinite;
    }

    .death-save.stable .dying-token::after {
        animation: dying-beat 2.6s var(--ease-out) infinite;
    }

    .death-save.back .dying-token::after {
        animation: dying-burst var(--linger) var(--ease-out) both;
    }

    .person-mark.new {
        animation: mark-pop var(--flight) var(--ease-bounce) both;
    }

    .person-mark.new::after {
        animation: mark-ring var(--long) var(--ease-out) var(--quick) both;
    }

    .death-save.told .dying-word {
        animation: word-rise var(--medium) var(--ease-out) both;
    }
}

@keyframes dying-beat {
    0%,
    30% {
        opacity: 0.8;
        transform: scale(1);
    }

    60%,
    100% {
        opacity: 0;
        transform: scale(1.35);
    }
}

@keyframes dying-burst {
    from {
        opacity: 1;
        transform: scale(1);
    }

    to {
        opacity: 0;
        transform: scale(1.9);
    }
}

/* The death save's card on a phone (D-461): the portrait over the two sides, the line left out, the button the whole width. */
@media (max-width: 600px) {
    .death-save {
        gap: 10px;
    }

    .death-save .dying-life {
        grid-template-columns: 1fr 1fr;
        min-height: 0;
    }

    .death-save .dying-line {
        display: none;
    }

    .death-save .dying-token {
        grid-column: 1 / -1;
        grid-row: 1;
        justify-self: center;
        width: 84px;
        height: 84px;
    }

    .death-save .dying-token .token {
        --size: 74px;
    }

    .death-save .person-side {
        grid-row: 2;
    }

    .death-save .dying-roll {
        width: 100%;
    }

    .death-save .dying-word {
        font-size: 1.35rem;
    }
}

/* The line of the heart over the word of one at 0, in their panel's tint. */
.dying-line.in-panel {
    position: static;
    display: block;
    width: 100%;
    height: 100%;
}

/* The portrait without the pip of its side. */
.dying-token .side-pip {
    display: none;
}
`;
