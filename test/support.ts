// What the 5e's tests share: a campaign that plays this repository's 5e, made by the engine's test kit, never with the engine's own files (D-506, D-514).
import { fileURLToPath } from "node:url";
import { type Context, type TestCampaign, testCampaign, type TestCampaignOptions } from "rpg-engine/testing";
import { expect } from "vitest";

/** This repository's folder, the 5e's own, which the engine finds before one installed under the same name. */
export const repository = fileURLToPath(new URL("..", import.meta.url));

/** A campaign in play on this repository's 5e, in English unless told otherwise, with the extensions and settings given. */
export function fifthEdition(options: Omit<TestCampaignOptions, "system" | "systems"> = {}): Promise<TestCampaign>
{
    return testCampaign({ system: "5e", systems: [repository], ...options });
}

/** The commands of a test's campaign, the one in play at each call: one that succeeds and one that is refused, each giving what it says. */
export function commandsOf(campaign: () => TestCampaign): { ok: (...args: string[]) => Promise<string>; refused: (...args: string[]) => Promise<string>; }
{
    return {
        ok: (...args) => campaign().ok(...args),
        refused: async (...args) => {
            const result = await campaign().run(...args);
            expect(result.exitCode, result.output).toBe(1);
            return result.output;
        },
    };
}

/** What a call to a campaign gives, with part of its context changed for that call alone: a page or a player that answers, dice that show one face. */
export async function withContext<Given>(campaign: TestCampaign, given: Partial<Context>, call: () => Promise<Given>): Promise<Given>
{
    const context = campaign.context;
    campaign.context = { ...context, ...given };

    try {
        return await call();
    } finally {
        campaign.context = context;
    }
}
