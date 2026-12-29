import { onlineManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const DAY = 24 * 60 * 60 * 1000;

const SIGNED_IN = {
  session: { expiresAt: new Date(Date.now() + 90 * DAY), id: "session-1", token: "secret-token" },
  user: { email: "ana@example.com", id: "ana" },
};

let stored: Map<string, string>;
let respond: () => Promise<Response>;

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("window", Object.assign(new EventTarget(), { location: { origin: "http://localhost" } }));
  vi.stubGlobal("document", Object.assign(new EventTarget(), { visibilityState: "visible" }));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => stored.get(key) ?? null,
    removeItem: (key: string) => stored.delete(key),
    setItem: (key: string, value: string) => stored.set(key, value),
  });
  vi.stubGlobal("fetch", () => respond());
});

afterEach(() => {
  vi.restoreAllMocks();
  onlineManager.setOnline(true);
  vi.unstubAllGlobals();
});

async function openApp(getSession: () => Promise<Response>) {
  let requested = false;
  respond = () => {
    requested = true;
    return getSession();
  };

  vi.resetModules();
  const { authClient } = await import("@/lib/auth-client");
  const { session } = authClient.$store.atoms;
  await vi.waitFor(() => {
    expect(requested).toBe(true);
    expect(session.get().isRefetching).toBe(false);
  });
  return session;
}

async function openAppAs(getSession: () => Promise<Response>) {
  const session = await openApp(getSession);
  return session.get().data?.user;
}

const offline = () => Promise.reject(new TypeError("Failed to fetch"));
const answer = (session: unknown) => () => Promise.resolve(Response.json(session));

describe("remembering who is signed in", () => {
  it("keeps the player signed in when the app opens offline", async () => {
    await openApp(answer(SIGNED_IN));

    expect(await openAppAs(offline)).toMatchObject({ email: "ana@example.com", id: "ana" });
  });

  it("forgets the player once the server says the session ended", async () => {
    await openApp(answer(SIGNED_IN));

    expect(await openAppAs(answer(null))).toBeUndefined();
    expect(await openAppAs(offline)).toBeUndefined();
  });

  it("forgets the player offline once their session would have expired", async () => {
    await openApp(answer(SIGNED_IN));
    vi.spyOn(Date, "now").mockReturnValue(Date.now() + 91 * DAY);

    expect(await openAppAs(offline)).toBeUndefined();
    expect([...stored.values()]).toEqual([]);
  });

  it("doesn't bring back a player another tab signed out when its own check fails", async () => {
    const session = await openApp(answer(SIGNED_IN));
    stored.clear();
    respond = offline;
    await session.get().refetch();

    expect(session.get().error).not.toBeNull();
    expect([...stored.values()]).toEqual([]);
  });

  it("lets sync run when the server answers but the browser reports being offline", async () => {
    onlineManager.setOnline(false);
    await openApp(offline);
    expect(onlineManager.isOnline()).toBe(false);

    await openApp(answer(SIGNED_IN));
    expect(onlineManager.isOnline()).toBe(true);
  });

  it("checks the session again on returning to the tab, but only after a failed check", async () => {
    let checks = 0;
    const count = (getSession: () => Promise<Response>) => () => {
      checks += 1;
      return getSession();
    };
    const session = await openApp(count(offline));

    respond = count(answer(SIGNED_IN));
    document.dispatchEvent(new Event("visibilitychange"));
    await vi.waitFor(() => expect(session.get().data?.user.id).toBe("ana"));
    expect(checks).toBe(2);

    document.dispatchEvent(new Event("visibilitychange"));
    await new Promise((resolve) => setTimeout(resolve));
    expect(checks).toBe(2);
  });

  it("never stores the session token", async () => {
    await openApp(answer(SIGNED_IN));

    expect([...stored.values()].join()).toContain("ana@example.com");
    expect([...stored.values()].join()).not.toContain("secret-token");
  });
});
