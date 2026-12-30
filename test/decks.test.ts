// The Deck of Many Things as a deck of cards: its cards are those of the item's table, in every language the item is translated into.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { repository } from "./support.ts";

const page = "world/items/Deck of Many Things.md";
const deck = join(repository, "decks/many-things");
const { cards } = parse(readFileSync(join(deck, "deck.yaml"), "utf8")) as { cards: { name: string; }[]; };

/** The second column of the page's first table, without the mark of the cards a deck of thirteen lacks. */
function cardsOfTable(path: string): string[]
{
    const rows = readFileSync(join(repository, path), "utf8").split(/\r?\n/).filter((line) => line.startsWith("|")).slice(2);
    return rows.map((row) => row.split("|")[2].replace("\\*", "").trim());
}

describe("the Deck of Many Things", () => {
    it("has the twenty-two cards of its table", () => {
        expect(cards).toHaveLength(22);
        expect(cards.map((card) => card.name)).toEqual(cardsOfTable(page));
    });

    it.each(readdirSync(join(deck, "words")).map((file) => file.replace(".yaml", "")))("names them in %s as the translated page does", (code) => {
        const words = parse(readFileSync(join(deck, "words", `${code}.yaml`), "utf8")) as { cards: Record<string, string>; };
        expect(cards.map((card) => words.cards[card.name])).toEqual(cardsOfTable(`translations/${code}/${page}`));
    });
});
