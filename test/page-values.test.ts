// The values the 5e's pages write from closed lists, as a category, a rarity or a language: each has its word in every language of the system's words, so that the
// dashboard shows none in English.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parse } from "yaml";
import { repository } from "./support.ts";

// The fields whose values come from a closed list, which the dashboard shows on the pages of creatures, items and spells.
const closedFields = [
    "size",
    "category",
    "alignment",
    "armor",
    "saves",
    "skills",
    "languages",
    "damage-vulnerabilities",
    "damage-resistances",
    "damage-immunities",
    "condition-immunities",
    "rarity",
    "attunement",
    "properties",
    "damage",
    "cost",
    "fly",
    "darkvision",
    "school",
    "casting-time",
    "range",
    "duration",
    "spell-lists",
];

/** Every value the system's pages write in the fields of a closed list, once. */
function closedValues(): string[]
{
    const world = join(repository, "world");
    const pages = readdirSync(world, { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".md"));
    const values = pages.flatMap((file) => {
        const fields = (parse(/^---\r?\n([\s\S]*?)\r?\n---/.exec(readFileSync(join(world, file), "utf8"))?.[1] ?? "") ?? {}) as Record<string, unknown>;
        return closedFields.flatMap((field) => fields[field] ?? []).filter((value) => typeof value === "string");
    });
    return [...new Set(values)];
}

/** A value with its lengths as {length}, as the engine looks its phrase up: Self ({length} radius sphere) of "Self (10-foot-radius sphere)". */
function aroundLengths(value: string): string
{
    return value.replace(/\d[\d,/]*[- ](?:foot|feet|ft|miles?)\b(-?)/g, (_, hyphen: string) => `{length}${hyphen === "" ? "" : " "}`);
}

/** The parts of a value with numbers in it, without them and their units: Stealth of "Stealth +4", hover of "40 ft (hover)", thrown and range of "thrown (range 20/60 ft)". */
function partsOf(value: string): string[]
{
    return value.split(/[()]/).map((part) => part.replace(/[+×-]?\d[\dd,/]*(?:\s*ft\b)?/g, "").trim()).filter((part) => part !== "");
}

describe("the values of the 5e's pages", () => {
    it("have a word in every language of its words, whole or part by part around their numbers", () => {
        const values = closedValues();
        const lacking = readdirSync(join(repository, "words")).filter((file) => file !== "en.yaml").flatMap((file) => {
            const { words, fields } = parse(readFileSync(join(repository, "words", file), "utf8")) as Record<"words" | "fields", Record<string, string>>;
            const known = new Set([...Object.keys(words), ...Object.keys(fields)].map((word) => word.toLowerCase()));
            const has = (text: string): boolean => known.has(text.toLowerCase());
            return values.filter((value) => !has(value) && !has(aroundLengths(value)) && !(/\d/.test(value) && partsOf(value).every(has))).map((value) => `${file}: ${value}`);
        });
        expect(values.length).toBeGreaterThan(400);
        expect(lacking).toEqual([]);
    });
});
