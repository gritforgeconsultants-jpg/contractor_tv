import type { Lead } from "@ctv/contracts";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { monthlyCost, plans } from "@/data/plans";
import { csvCell, leadsToCsv } from "./csv";
import { monthsAgo } from "./dates";
import { useAutosave } from "./use-autosave";

describe("CSV export", () => {
  it("defuses formulas and quotes separators", () => {
    expect(csvCell("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvCell("+1 972")).toBe("'+1 972");
    expect(csvCell('Say "hi", now')).toBe('"Say ""hi"", now"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(-5)).toBe("-5");
  });
  it("writes money in dollars and leaves missing values blank", () => {
    const lead = {
      createdAt: "2026-01-02T00:00:00Z",
      name: "Ann",
      phone: "9725550100",
      email: null,
      city: "Plano",
      zip: "75074",
      service: "Roof repair",
      channel: "call",
      campaignName: null,
      attribution: { confidence: "verified", reason: "" },
      status: "new",
      estimatedValueCents: 125050,
      revenueCents: null,
      appointmentAt: null,
      followUpAt: null,
      lostReason: null,
    } as unknown as Lead;
    const row = leadsToCsv([lead]).split("\r\n")[1]!;
    expect(row).toContain("1250.5,,");
  });
});

it("steps back by calendar month, never repeating one", () => {
  vi.useFakeTimers({ now: new Date(2026, 11, 31) });
  expect([0, 1, 2, 3, 12].map(monthsAgo)).toEqual([
    "2026-12-01",
    "2026-11-01",
    "2026-10-01",
    "2026-09-01",
    "2025-12-01",
  ]);
  vi.useRealTimers();
});

it("adds up the public price calculator", () => {
  expect(monthlyCost(plans[0]!, 300_000)).toMatchObject({ feeCents: 54_000, totalCents: 368_900 });
});

describe("autosave", () => {
  it("never overlaps saves and always ends on the latest value", async () => {
    let active = 0;
    let most = 0;
    const saved: number[] = [];
    const save = vi.fn(async (v: number) => {
      most = Math.max(most, ++active);
      await new Promise((r) => setTimeout(r, 5));
      active--;
      saved.push(v);
    });
    const { result } = renderHook(() => useAutosave(save, 1000));
    await act(async () => {
      result.current.schedule(1);
      const first = result.current.flush();
      result.current.schedule(2);
      result.current.schedule(3);
      await Promise.all([first, result.current.flush()]);
    });
    expect(most).toBe(1);
    expect(saved).toEqual([1, 3]);
    expect(result.current.state).toBe("saved");
  });
  it("keeps a failed value and retries it", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAutosave(save, 1000));
    await act(async () => {
      result.current.schedule("draft");
      await expect(result.current.flush()).rejects.toThrow("offline");
    });
    expect(result.current.state).toBe("error");
    await act(async () => result.current.flush());
    expect(save).toHaveBeenLastCalledWith("draft");
    expect(result.current.state).toBe("saved");
  });
});
