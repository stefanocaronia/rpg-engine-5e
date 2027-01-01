// The style of the alignment in Personality.
export const personalityStyle = `
/* The alignment, the first row of Personality (D-643): its label, then its icon large with its word beside the grid of the nine with its axes, law to
   chaos across and good to evil down, its cell lit in the accent; under them, across the card, what it means. */
.row.alignment {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas: "label label" "name grid" "text text";
    align-items: center;
    column-gap: 16px;
    row-gap: 8px;
}

/* With the reader's text so large, the grid under the name, not beside it: rem is the text they chose. */
@container (width < 14rem) {
    .row.alignment {
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas: "label" "name" "grid" "text";
    }

    .alignment-grid {
        justify-self: start;
    }
}

.row.alignment > .label {
    grid-area: label;
}

.alignment-name {
    grid-area: name;
    display: flex;
    align-items: center;
    gap: 10px;
    margin: 0;
    font-size: 1.15rem;
    font-weight: 700;
}

.alignment-name .icon {
    flex: none;
    width: 32px;
    height: 32px;
    color: var(--accent);
}

.alignment-text {
    grid-area: text;
    margin: 0;
    color: var(--muted);
    line-height: 1.45;
}

.alignment-grid {
    grid-area: grid;
    display: grid;
    grid-template-columns: auto auto;
    grid-template-rows: auto auto;
    column-gap: 6px;
    row-gap: 4px;
    font-size: 0.7rem;
    font-weight: 600;
    color: var(--muted);
}

.alignment-grid .across {
    grid-row: 1;
    grid-column: 2;
    display: flex;
    justify-content: space-between;
    gap: 8px;
}

.alignment-grid .down {
    grid-row: 2;
    grid-column: 1;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: end;
}

.alignment-grid .cells {
    grid-row: 2;
    grid-column: 2;
    justify-self: center;
    display: grid;
    grid-template-columns: repeat(3, 18px);
    grid-auto-rows: 18px;
    gap: 4px;
}

.alignment-grid .cell {
    border: 1.5px solid var(--rule);
    border-radius: 4px;
}

.alignment-grid .cell.lit {
    border-color: var(--accent);
    background: var(--accent);
}
`;
