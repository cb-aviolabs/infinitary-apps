import type { MergeWay } from "@shared/batches";
import {
  type Forge,
  ForgeAllowanceSpent,
  type ForgeChange,
  ForgeError,
  ForgeWriteError,
  isTransientForgeFailure,
  type MergeAnswer,
} from "./forge";

export type MergeSend =
  | { kind: "merged"; answer: MergeAnswer }
  | { kind: "queued"; held?: true }
  | { kind: "unconfirmed"; message: string; mergeTask?: string; unbound: boolean }
  | { kind: "refused"; cause: unknown; sent: boolean };

type Dispatch = {
  prepare: (sent: () => void, onTrain: boolean) => ((observing?: true) => void) | undefined;
  markUnbound?: () => void;
  markUnconfirmed?: () => void;
};

/** The versionless host runs prepare's hook after its last read. A failed
 * confirmation is not evidence that this hook never ran. */
export async function sendMerge(
  forge: Forge,
  change: ForgeChange,
  head: string,
  way: MergeWay | undefined,
  dispatch?: Dispatch,
): Promise<MergeSend> {
  let sent = !dispatch;
  let answer: MergeAnswer | undefined;
  let onTrain = false;
  try {
    // Only a merge card's click, which brings a dispatch, takes a train; a batch merges directly.
    onTrain =
      dispatch !== undefined &&
      change.number !== undefined &&
      (await forge.mergesOnTrain?.({ number: change.number, headSha: head })) === true;
    const leaving = dispatch?.prepare(() => {
      sent = true;
    }, onTrain);
    answer = onTrain
      ? await forge.putIn(change, head, way, leaving, true)
      : leaving
        ? await forge.putIn(change, head, way, leaving)
        : await forge.putIn(change, head, way);
  } catch (cause) {
    if (cause instanceof ForgeError && cause.beforeSend) sent = false;
    const unbound = cause instanceof ForgeWriteError && cause.outcome === "uncertain";
    if (
      sent &&
      (unbound ||
        (forge.mergeNamesNoVersion &&
          isTransientForgeFailure(cause) &&
          !(cause instanceof ForgeAllowanceSpent)))
    ) {
      if (unbound) dispatch?.markUnbound?.();
      return {
        kind: "unconfirmed",
        message: cause instanceof Error ? cause.message : String(cause),
        unbound,
      };
    }
    // A train's definite refusal says nothing was added: a request that left the train or merged
    // afterwards is another actor's, found later and waiting for Apply, never this send's.
    const refusedTrainAdd =
      onTrain && cause instanceof ForgeWriteError && cause.outcome === "failed";
    return { kind: "refused", cause, sent: sent && !refusedTrainAdd };
  }
  if (answer?.unconfirmed) {
    dispatch?.markUnconfirmed?.();
    return {
      kind: "unconfirmed",
      ...answer.unconfirmed,
      unbound: false,
    };
  }
  return answer?.queued
    ? { kind: "queued", ...(answer.held ? { held: true as const } : {}) }
    : { kind: "merged", answer: answer ?? {} };
}
