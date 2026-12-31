import { describe, expect, it } from "vitest";
import { DISMISS_KEY, buildIdFromHtml, runningBuildId, shouldPromptUpdate } from "@/lib/app-update";

describe("Update page detection", () => {
  it("reads the build id from the meta tag in fetched HTML", () => {
    expect(buildIdFromHtml('<html><head><meta name="laundry-build-id" content="abc123"/></head></html>')).toBe("abc123");
    expect(buildIdFromHtml("<meta content='xyz789' name='laundry-build-id'>")).toBe("xyz789");
    expect(buildIdFromHtml('<meta name="viewport" content="width=device-width"/>')).toBeNull();
    expect(buildIdFromHtml('<meta name="laundry-build-id" content=""/>')).toBeNull();
    expect(buildIdFromHtml("")).toBeNull();
    expect(buildIdFromHtml(null)).toBeNull();
  });

  it("reads the running build id from the page meta, with the inlined id as fallback", () => {
    const doc = (content: string | null) => ({ querySelector: () => (content === null ? null : { getAttribute: () => content }) });
    expect(runningBuildId(doc("run1"), "other")).toBe("run1");
    expect(runningBuildId(doc(null), "inline2")).toBe("inline2");
    expect(runningBuildId(doc("dev"), "dev")).toBeNull();
    expect(runningBuildId(undefined, undefined)).toBeNull();
  });

  it("prompts only when the deployed build differs from the running one", () => {
    expect(shouldPromptUpdate("a", "a", null)).toBe(false);
    expect(shouldPromptUpdate("a", "b", null)).toBe(true);
    expect(shouldPromptUpdate(null, "b", null)).toBe(false);
    expect(shouldPromptUpdate("a", null, null)).toBe(false);
    expect(shouldPromptUpdate("dev", "b", null)).toBe(false);
  });

  it("Skip hides the page for that deployed build only", () => {
    expect(shouldPromptUpdate("a", "b", "b")).toBe(false);
    // A still newer build after a skip shows the page again.
    expect(shouldPromptUpdate("a", "c", "b")).toBe(true);
    expect(DISMISS_KEY).toBe("laundry.update.skip");
  });
});
