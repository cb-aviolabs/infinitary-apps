/**
 * A kept approval whose merge the host's merge train already held, run through the real settle,
 * kept-approval and change records (tests/helpers/crewHarness.ts, crewHarnessGit.ts).
 */

import { describe, expect, it, vi } from "vitest";
import { fakeCrewTimersEachTest, tick } from "../../../tests/helpers/crewHarness";
import { APPROVED, approved } from "../../../tests/helpers/crewHarnessGit";
import { captainMergeCommits } from "../projectFiles/captainMerges";
import { ChangeStore } from "../storage/changeStore";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeCrewTimersEachTest();

// Intent: INA-3's review of the GitLab merge train offer: a request the train already held when the
// app read it was never handed over by the app, so the approval follows its place but keeps no
// handoff, its later merge stays an outside one that waits for Apply, and a removal is never sent
// again unasked (docs/project-files.md, "Which text runs"; docs/forge.md, "The host's merge queue").
// A real add to the train beside it keeps its handoff and counts.
describe("a kept approval whose merge train already held the request", () => {
  async function clickMerge(heldBeforeClick: boolean) {
    const h = await approved();
    h.forge.hostQueue = true;
    h.forge.onTrain = true;
    h.forge.heldBeforeClick = heldBeforeClick;
    h.forge.inQueue = heldBeforeClick;
    h.supervisor.cardActions.act(h.card.id, "merge");
    await vi.waitFor(() =>
      expect(h.authorization()).toMatchObject({ waiting: { on: "host-queue", head: APPROVED } }),
    );
    h.crewmate.finishPrompt();
    await tick();
    return h;
  }

  async function counted(h: Awaited<ReturnType<typeof approved>>) {
    h.forge.queueMerges();
    // The approval reads the train's merge itself, as a later kept run does.
    await h.supervisor.settling.kept.runMergeAuthorization(h.taskId);
    await vi.waitFor(() => expect(h.supervisor.settling.locks.holder(h.taskId)).toBeUndefined());
    const record = h.tasks.get(h.taskId);
    const changes = new ChangeStore(h.db).list().filter((one) => one.taskId === h.taskId);
    return captainMergeCommits(changes, record?.repoId ?? "");
  }

  it("keeps the entry as observed, sends nothing, and leaves its later merge to wait for Apply", async () => {
    const h = await clickMerge(true);
    expect(h.forge.sends).toBe(0);
    expect(h.authorization()?.handed).toMatchObject({ head: APPROVED, observed: true });
    expect(await counted(h)).toEqual([]);
    await h.supervisor.disposeAll();
  });

  it("keeps a real add to the train as a handoff, whose later merge counts", async () => {
    const h = await clickMerge(false);
    expect(h.forge.sends).toBe(1);
    expect(h.authorization()?.handed?.head).toBe(APPROVED);
    expect(h.authorization()?.handed).not.toHaveProperty("observed");
    expect(await counted(h)).toEqual([{ sha: `squash-${APPROVED}` }]);
    await h.supervisor.disposeAll();
  });

  it("reads the observed entry's removal and sends nothing again", async () => {
    const h = await clickMerge(true);
    h.forge.inQueue = false;
    await h.supervisor.settling.kept.runMergeAuthorization(h.taskId);
    await vi.waitFor(() => expect(h.authorization()?.waiting?.on).toBe("host-removed"));
    expect(h.forge.sends).toBe(0);
    expect(h.authorization()?.handed).toMatchObject({ head: APPROVED, observed: true });
    await h.supervisor.disposeAll();
  });
});
