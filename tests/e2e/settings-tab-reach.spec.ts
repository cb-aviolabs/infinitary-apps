import { expect, test } from "@playwright/test";
import { chooseSize } from "./captureMarkers";
import { launchApp } from "./launch";
import { minimumWindowSize, resizeWindow } from "./layout";
import { settingsSection } from "./settings";

// The last tabs sat below the viewport with Keyboard open at the minimum
// window and 150% Size, out of reach unless the page itself scrolled. Use the
// development build so Observe is offered.
for (const withAsk of [false, true]) {
  test(`every offered Settings tab opens by pointer without scrolling the Keyboard section${withAsk ? " under a banner above the tabs" : ""}`, async () => {
    const launched = await launchApp({ withMockProvider: true });
    try {
      const { app, page } = launched;
      await resizeWindow(app, page, await minimumWindowSize(app));
      await chooseSize(app, page, 150);
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      const tabs = page.getByRole("tablist");
      const tab = (id: string) => tabs.locator(`[data-settings-tab="${id}"]`);
      await expect(tab("devices")).toBeAttached();
      await expect(tab("observe")).toBeAttached();
      await tab("keyboard").click();
      await expect(settingsSection(page, "keyboard")).toBeVisible();
      if (withAsk) {
        // The sharing ask opens only after a first local model, so a block of its
        // height stands in for it above the tabs.
        await page.locator("[data-settings-column]").evaluate((column) => {
          const banner = document.createElement("div");
          banner.style.cssText = "height: 76px; margin-bottom: 20px";
          column.prepend(banner);
        });
      }

      const offered = await tabs
        .getByRole("tab")
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute("data-settings-tab") ?? ""));
      const page_ = page.locator('[data-screen-label="Settings"]');
      const nav = page.locator("[data-settings-nav]");
      for (const id of offered.reverse()) {
        await test.step(`Click ${id} without scrolling the page`, async () => {
          const target = tab(id);
          // The wheel scrolls smoothly: read the tab's place only once it stops moving.
          const settled = async () => {
            let previous = "";
            await expect
              .poll(async () => {
                const now = JSON.stringify(await target.boundingBox());
                const still = now === previous;
                previous = now;
                return still;
              })
              .toBe(true);
          };
          const navRect = await nav.boundingBox();
          if (!navRect) throw new Error("No Settings tab column");
          await page.mouse.move(navRect.x + navRect.width / 2, navRect.y + navRect.height / 2);
          // The tab column may scroll by itself; the page and its section may not.
          for (let step = 0; step < 20; step++) {
            await settled();
            const rect = await target.boundingBox();
            if (!rect) throw new Error(`No pointer target for Settings tab ${id}`);
            if (rect.y >= navRect.y && rect.y + rect.height <= navRect.y + navRect.height) break;
            await page.mouse.wheel(0, rect.y < navRect.y ? -120 : 120);
          }
          await settled();
          const rect = await target.boundingBox();
          if (!rect) throw new Error(`No pointer target for Settings tab ${id}`);
          await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
          await expect(target).toHaveAttribute("aria-selected", "true");
          await expect(settingsSection(page, id)).toBeVisible();
          expect(await page_.evaluate((node) => node.scrollTop)).toBe(0);
        });
      }
    } finally {
      await launched.close();
    }
  });
}
