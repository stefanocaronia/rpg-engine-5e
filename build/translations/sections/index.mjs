// The sections of the translated SRD, each the text of a page: what they hold tells which page (D-542), or their place in the SRD.
import { classSections, raceSections } from "./characters.mjs";
import { creatureSections } from "./creatures.mjs";
import { gearSections, magicItemSections } from "./items.mjs";
import { spellSections } from "./spells.mjs";
import { otherTopicSections } from "./topics.mjs";

/** Every section, of every kind. */
export function allSections()
{
    return [...spellSections(), ...magicItemSections(), ...creatureSections(), ...raceSections(), ...classSections(), ...gearSections(), ...otherTopicSections()];
}
