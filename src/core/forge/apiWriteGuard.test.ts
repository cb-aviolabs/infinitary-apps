import { describe, expect, it } from "vitest";
import type { ApiRoute } from "./api";
import { guardApiWrite, MERGE_WRITE_REFUSAL } from "./apiWriteGuard";
import { ForgeError } from "./forge";

const route = (rest: string): ApiRoute => ({
  method: "DELETE",
  write: true,
  path: `/repos/examples/meter/${rest}`,
  rest,
  rerun: false,
  own: true,
});

// The working branch is protected with the same refusal as the default branch.
describe("guardApiWrite working branch", () => {
  it("refuses deleting the working branch and still allows another branch", async () => {
    const protect = () => Promise.resolve(["staging"]);
    const readDefault = () => Promise.resolve("main");
    await expect(
      guardApiWrite("github", route("git/refs/heads/staging"), undefined, readDefault, protect),
    ).rejects.toMatchObject({
      failure: "refused",
      message: MERGE_WRITE_REFUSAL,
    });
    await expect(
      guardApiWrite("github", route("git/refs/heads/feature"), undefined, readDefault, protect),
    ).resolves.toBeUndefined();
  });

  it("still refuses the default branch when no working branch is set", async () => {
    await expect(
      guardApiWrite("github", route("git/refs/heads/main"), undefined, () =>
        Promise.resolve("main"),
      ),
    ).rejects.toBeInstanceOf(ForgeError);
  });
});

// GitLab merges a request that joins its merge train once the train's pipeline passes, so
// that write needs the merge card like a direct merge does.
describe("guardApiWrite GitLab merges", () => {
  const gitlab = (method: ApiRoute["method"], rest: string): ApiRoute => ({
    method,
    write: true,
    path: `/projects/42/${rest}`,
    rest,
    rerun: false,
    own: true,
  });
  const readDefault = () => Promise.resolve("main");

  it.each<[ApiRoute["method"], string]>([
    ["PUT", "merge_requests/55/merge"],
    ["POST", "merge_trains/merge_requests/55"],
  ])("refuses %s %s", async (method, rest) => {
    await expect(
      guardApiWrite("gitlab", gitlab(method, rest), undefined, readDefault),
    ).rejects.toMatchObject({ failure: "refused", message: MERGE_WRITE_REFUSAL });
  });

  it("still allows reading a merge request's train and a comment on it", async () => {
    await expect(
      guardApiWrite("gitlab", gitlab("POST", "merge_requests/55/notes"), undefined, readDefault),
    ).resolves.toBeUndefined();
  });
});
