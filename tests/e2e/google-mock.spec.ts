import { test, expect } from "@playwright/test";

/**
 * NOTE: These tests use MOCKED Google API route responses to verify Noto's
 * client-side sync status, conflict handling, error recovery, and move logic.
 * They do NOT test a live Google Cloud account or real OAuth tokens.
 */
test.describe("Noto Google sync UI (MOCKED API responses)", () => {
  test("displays honest unconfigured OAuth notice when env vars are missing", async ({
    page,
  }) => {
    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: false,
          configured: false,
          user: null,
          rootFolderId: null,
        }),
      });
    });

    await page.goto("/auth");
    await expect(page.getByText("Server OAuth not configured")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Sign in with Google" })
    ).toBeDisabled();
  });

  test("surfaces sync failure honestly and recovers on retry", async ({ page }) => {
    let createCalls = 0;

    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          configured: true,
          user: {
            id: "mock-user",
            email: "tester@example.com",
            name: "Mock Tester",
          },
          rootFolderId: "root-folder-id",
        }),
      });
    });

    await page.route("**/api/docs/create", async (route) => {
      createCalls += 1;
      if (createCalls === 1) {
        await route.fulfill({
          status: 500,
          contentType: "application/json",
          body: JSON.stringify({ error: "Google API temporarily unavailable." }),
        });
        return;
      }
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "mock-drive-doc-123",
          name: "Mock Synced Doc",
          modifiedTime: new Date().toISOString(),
          webViewLink: "https://docs.google.com/document/d/mock-drive-doc-123/edit",
          revisionId: "rev-1",
        }),
      });
    });

    await page.goto("/");
    await expect(page.getByText("Mock Tester")).toBeVisible();
    await page.getByRole("button", { name: "New document", exact: true }).click();
    await expect(page).toHaveURL(/\/documents\/.+/);

    // First sync attempt fails -> must show honest "Sync failed" + Retry
    await expect(page.getByText("Sync failed")).toBeVisible();
    await page.getByRole("button", { name: "Retry" }).click();

    // Second attempt succeeds -> must show "Synced"
    await expect(page.getByText("Synced", { exact: true })).toBeVisible();
    expect(createCalls).toBe(2);
  });

  test("opens conflict dialog on HTTP 409 instead of silently overwriting", async ({
    page,
  }) => {
    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          configured: true,
          user: {
            id: "mock-user",
            email: "tester@example.com",
            name: "Mock Tester",
          },
          rootFolderId: "root-folder-id",
        }),
      });
    });

    await page.route("**/api/docs/create", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "mock-conflict-doc",
          name: "Conflict Doc",
          modifiedTime: new Date(Date.now() - 60_000).toISOString(),
          webViewLink: "https://docs.google.com/document/d/mock-conflict-doc/edit",
          revisionId: "rev-1",
        }),
      });
    });

    await page.route("**/api/docs/mock-conflict-doc", async (route) => {
      const body = route.request().postDataJSON() as { forceOverwrite?: boolean };
      if (!body.forceOverwrite) {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({
            conflict: true,
            remoteTitle: "Conflict Doc (Remote Edit)",
            remoteContent: {
              type: "doc",
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Newer remote content from Docs." }],
                },
              ],
            },
            remoteModifiedTime: new Date().toISOString(),
            remoteRevisionId: "rev-2",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          conflict: false,
          id: "mock-conflict-doc",
          title: "Conflict Doc",
          modifiedTime: new Date().toISOString(),
          webViewLink: "https://docs.google.com/document/d/mock-conflict-doc/edit",
          revisionId: "rev-3",
        }),
      });
    });

    await page.goto("/");
    await page.getByRole("button", { name: "New document", exact: true }).click();
    await expect(page.getByText("Synced", { exact: true })).toBeVisible();

    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Local edit.");
    await page.getByRole("button", { name: "Sync" }).click();

    await expect(page.getByText("Sync conflict detected")).toBeVisible();
    await expect(page.getByText("Newer remote content from Docs.")).toBeVisible();

    // User accepts remote version explicitly
    await page.getByRole("button", { name: "Use Google Docs version" }).click();
    await expect(page.getByLabel("Document title")).toHaveValue(
      "Conflict Doc (Remote Edit)"
    );
    await expect(page.locator(".ProseMirror")).toContainText(
      "Newer remote content from Docs."
    );
  });

  test("rejects missing or mismatched OAuth state on callback", async ({
    request,
  }) => {
    const missingStateRes = await request.get("/api/auth/callback?code=fake", {
      maxRedirects: 0,
    });
    expect(missingStateRes.status()).toBe(307);
    expect(missingStateRes.headers()["location"]).toContain(
      "/auth?error=invalid_oauth_state"
    );

    const mismatchedStateRes = await request.get(
      "/api/auth/callback?code=fake&state=wrong-state-value-1234567890",
      {
        maxRedirects: 0,
        headers: {
          cookie: "noto_oauth_state=expected-state-value-0987654321",
        },
      }
    );
    expect(mismatchedStateRes.status()).toBe(307);
    expect(mismatchedStateRes.headers()["location"]).toContain(
      "/auth?error=invalid_oauth_state"
    );
  });

  test("explains invalid_oauth_state clearly when an existing session is active", async ({
    page,
  }) => {
    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          configured: true,
          user: {
            id: "mock-user",
            email: "tester@example.com",
            name: "Existing User",
          },
          rootFolderId: "root-folder-id",
        }),
      });
    });

    await page.goto("/auth?error=invalid_oauth_state");
    await expect(
      page.getByText("Authentication attempt failed: invalid_oauth_state")
    ).toBeVisible();
    await expect(
      page.getByText("Existing session active: Existing User")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Try signing in again" })
    ).toBeVisible();
  });

  test("triggers PUT /api/docs/[id] automatically after editing a synced doc post-refresh", async ({
    page,
  }) => {
    let putCalls = 0;

    await page.route("**/api/auth/session", async (route) => {
      // Delay session response slightly to ensure scheduleSyncRef handles
      // late session hydration after Tiptap mounts on reload.
      await new Promise((r) => setTimeout(r, 150));
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: true,
          configured: true,
          user: {
            id: "mock-user",
            email: "tester@example.com",
            name: "Mock Tester",
          },
          rootFolderId: "root-folder-id",
        }),
      });
    });

    await page.route("**/api/docs/create", async (route) => {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "mock-post-refresh-doc",
          name: "Post Refresh Sync Doc",
          modifiedTime: new Date().toISOString(),
          webViewLink: "https://docs.google.com/document/d/mock-post-refresh-doc/edit",
          revisionId: "rev-1",
        }),
      });
    });

    await page.route("**/api/docs/mock-post-refresh-doc", async (route) => {
      putCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          conflict: false,
          id: "mock-post-refresh-doc",
          title: "Post Refresh Sync Doc",
          modifiedTime: new Date().toISOString(),
          webViewLink: "https://docs.google.com/document/d/mock-post-refresh-doc/edit",
          revisionId: "rev-2",
        }),
      });
    });

    await page.goto("/");
    await expect(page.getByText("Mock Tester")).toBeVisible();
    await page.getByRole("button", { name: "New document", exact: true }).click();
    await expect(page).toHaveURL(/\/documents\/.+/);
    await expect(page.getByText("Synced", { exact: true })).toBeVisible();

    // Hard reload document editor — session resolves AFTER Tiptap mounts
    await page.reload();
    await expect(page).toHaveURL(/\/documents\/.+/);
    await expect(page.getByText("Mock Tester")).toBeVisible();

    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Auto sync after refresh.");

    // Debounced autosave (2.5s default) should automatically fire PUT /api/docs/[id]
    await expect.poll(() => putCalls, { timeout: 6000 }).toBeGreaterThanOrEqual(1);
    await expect(page.getByText("Synced", { exact: true })).toBeVisible();
  });

  test("keeps unauthenticated users in local-only mode without calling Drive/Docs APIs", async ({
    page,
  }) => {
    let apiCalls = 0;

    await page.route("**/api/auth/session", async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          authenticated: false,
          configured: true,
          user: null,
          rootFolderId: null,
        }),
      });
    });

    await page.route("**/api/docs/**", async (route) => {
      apiCalls += 1;
      await route.abort();
    });
    await page.route("**/api/drive/**", async (route) => {
      apiCalls += 1;
      await route.abort();
    });

    await page.goto("/");
    await page.getByRole("button", { name: "New document", exact: true }).click();
    await page.locator(".ProseMirror").click();
    await page.keyboard.type("Local only text.");
    await page.waitForTimeout(3000);

    await expect(page.getByText("Local only", { exact: true })).toBeVisible();
    expect(apiCalls).toBe(0);
  });
});
