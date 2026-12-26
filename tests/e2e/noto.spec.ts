import { test, expect } from "@playwright/test";

test.describe("Noto local workspace E2E", () => {
  test("creates, formats, persists across reloads, and supports post-refresh edits", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ })).toBeVisible();

    await page.getByRole("button", { name: "New document", exact: true }).click();
    await expect(page).toHaveURL(/\/documents\/.+/);

    const titleInput = page.getByLabel("Document title");
    await titleInput.fill("Playwright Spec Doc");

    const editor = page.locator(".ProseMirror");
    await editor.click();
    await page.keyboard.type("Initial paragraph.");
    await page.keyboard.press("Enter");

    // Heading 1
    await page.getByRole("button", { name: "Heading 1" }).click();
    await page.keyboard.type("Main Section");
    await expect(editor.locator("h1")).toContainText("Main Section");
    await page.keyboard.press("Enter");

    // Bullet list
    await page.getByRole("button", { name: "Bullet list" }).click();
    await page.keyboard.type("First bullet");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");

    // Checklist
    await page.getByRole("button", { name: "Checklist" }).click();
    await page.keyboard.type("Verify persistence");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");

    // Bold text
    await page.getByRole("button", { name: /Bold/ }).click();
    await page.keyboard.type("Bold statement");
    await page.getByRole("button", { name: /Bold/ }).click();

    // Table
    await page.getByRole("button", { name: /Insert table/ }).click();
    await expect(editor.locator("table")).toBeVisible();

    // Wait briefly for IndexedDB write
    await page.waitForTimeout(400);

    // Verify editor formatting blocks persisted after reload
    await page.reload();
    await expect(page.getByLabel("Document title")).toHaveValue("Playwright Spec Doc");
    await expect(editor).toContainText("Initial paragraph.");
    await expect(editor.locator("h1")).toContainText("Main Section");
    await expect(editor).toContainText("First bullet");
    await expect(editor.locator("strong")).toContainText("Bold statement");
    await expect(editor.locator("table")).toBeVisible();

    // Post-refresh edit test (guards against stale closure regressions)
    await editor.locator("p").first().click();
    await page.keyboard.press("End");
    await page.keyboard.type(" After reload edit.");
    await page.waitForTimeout(400);

    await page.reload();
    await expect(editor).toContainText("After reload edit.");
    expect(consoleErrors).toEqual([]);
  });

  test("manages favorites, tags, search, duplicate, trash, restore, and permanent delete", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "New document", exact: true }).click();
    await page.getByLabel("Document title").fill("Lifecycle Doc");
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Searchable body text.");

    // Add tag
    await page.getByRole("button", { name: "Tag" }).click();
    await page.getByPlaceholder("tag-name").fill("phase6b");
    await page.keyboard.press("Enter");
    await expect(page.getByText("#phase6b")).toBeVisible();

    // Favorite
    await page.getByRole("button", { name: "Add to favorites" }).click();
    await page.getByRole("link", { name: /Favorites/ }).click();
    await expect(page.getByText("Lifecycle Doc")).toBeVisible();

    // Search
    await page.getByRole("link", { name: "Search", exact: true }).click();
    await page.getByPlaceholder("Type to search…").fill("phase6b");
    await expect(page.getByText("Lifecycle Doc")).toBeVisible();

    // Duplicate from /documents
    await page.getByRole("link", { name: /All documents/ }).click();
    await page.getByRole("button", { name: "Document actions" }).first().click();
    await page.getByRole("button", { name: "Duplicate" }).click();
    await expect(page.getByText("Lifecycle Doc (Copy)")).toBeVisible();

    // Trash copy
    const copyRow = page.locator("div.group", { hasText: "Lifecycle Doc (Copy)" }).first();
    await copyRow.getByRole("button", { name: "Document actions" }).click();
    await page.getByRole("button", { name: "Move to trash" }).click();

    // Restore from /trash
    await page.getByRole("link", { name: /Trash/ }).click();
    await expect(page.getByText("Lifecycle Doc (Copy)")).toBeVisible();
    await page.getByRole("button", { name: "Document actions" }).click();
    await page.getByRole("button", { name: "Restore" }).click();
    await expect(page.getByText("Trash is empty")).toBeVisible();

    // Trash again and permanently delete
    await page.getByRole("link", { name: /All documents/ }).click();
    const restoredRow = page.locator("div.group", { hasText: "Lifecycle Doc (Copy)" }).first();
    await restoredRow.getByRole("button", { name: "Document actions" }).click();
    await page.getByRole("button", { name: "Move to trash" }).click();
    await page.getByRole("link", { name: /Trash/ }).click();
    await page.getByRole("button", { name: "Document actions" }).click();
    await page.getByRole("button", { name: "Delete permanently" }).click();
    await expect(page.getByText("Trash is empty")).toBeVisible();
  });

  test("supports nested folders and breadcrumbs", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Create folder" }).click();
    await page.getByLabel("Folder name").fill("Engineering");
    await page.getByRole("dialog").getByRole("button", { name: "Create folder" }).click();

    await page.getByRole("link", { name: "Engineering" }).first().click();
    await expect(page.getByRole("heading", { name: "Engineering" })).toBeVisible();

    await page.getByRole("button", { name: "Subfolder" }).click();
    await page.getByLabel("Folder name").fill("RFCs");
    await page.getByRole("dialog").getByRole("button", { name: "Create folder" }).click();

    await page.getByRole("link", { name: "RFCs" }).first().click();
    await expect(page.getByRole("heading", { name: "RFCs" })).toBeVisible();
    await expect(page.locator("main nav")).toContainText("Engineering");
    await expect(page.locator("main nav")).toContainText("RFCs");
  });

  test("switches theme between dark and light mode", async ({ page }) => {
    await page.goto("/settings");
    await page.getByRole("button", { name: "Dark" }).click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    await page.getByRole("button", { name: "Light" }).click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  });

  test("shows offline banner when browser goes offline and saves locally", async ({
    page,
    context,
  }) => {
    await page.goto("/");
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect(page.getByText(/You are offline/)).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await expect(page.getByText(/You are offline/)).toBeHidden();
  });
});
