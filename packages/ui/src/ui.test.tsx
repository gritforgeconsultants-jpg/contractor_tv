import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  Button,
  Chips,
  ErrorState,
  Field,
  Input,
  Meter,
  MoneyInput,
  ProvenanceBadge,
  Stepper,
  TooltipProvider,
} from "./index";

describe("Field", () => {
  it("connects label, hint and error to the control", () => {
    render(
      <Field label="Phone" hint="Ten digits" error="Enter a phone number" required>
        <Input />
      </Field>,
    );
    const input = screen.getByLabelText("Phone");
    expect(input).toHaveAccessibleDescription("Ten digits Enter a phone number");
    expect(input).toBeInvalid();
    expect(input).toBeRequired();
  });
});

describe("MoneyInput", () => {
  it("shows dollars and reports cents", async () => {
    const seen = vi.fn();
    function Harness() {
      const [v, set] = useState<number | null>(null);
      return (
        <Field label="Budget">
          <MoneyInput value={v} onChange={(c) => (set(c), seen(c))} />
        </Field>
      );
    }
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Budget"), "2500");
    expect(seen).toHaveBeenLastCalledWith(250_000);
    expect(screen.getByLabelText("Budget")).toHaveValue("2,500");
    await userEvent.clear(screen.getByLabelText("Budget"));
    expect(seen).toHaveBeenLastCalledWith(null);
  });
});

describe("Button", () => {
  it("blocks clicks while loading and defaults to type=button", async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const b = screen.getByRole("button", { name: "Save" });
    expect(b).toHaveAttribute("type", "button");
    expect(b).toBeDisabled();
    await userEvent.click(b);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("ProvenanceBadge", () => {
  it("names the kind in text and explains it on focus", async () => {
    render(
      <TooltipProvider>
        <ProvenanceBadge kind="modeled" source="Attribution model" />
      </TooltipProvider>,
    );
    await userEvent.tab();
    expect(screen.getByRole("button", { name: "Modeled" })).toHaveFocus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Source: Attribution model");
  });
});

describe("Stepper", () => {
  it("lets you go back but not skip ahead", async () => {
    const onSelect = vi.fn();
    render(<Stepper steps={["Goal", "Area", "Review"]} current={1} reachable={1} onSelect={onSelect} />);
    await userEvent.click(screen.getByRole("button", { name: /Goal/ }));
    expect(onSelect).toHaveBeenCalledWith(0);
    expect(screen.getByRole("button", { name: /Review/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Area/ })).toHaveAttribute("aria-current", "step");
  });
});

it("Chips toggles values", async () => {
  const onChange = vi.fn();
  render(<Chips options={[{ value: "a", label: "Roof repair" }]} value={["a"]} onChange={onChange} />);
  expect(screen.getByRole("button", { name: "Roof repair" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(screen.getByRole("button", { name: "Roof repair" }));
  expect(onChange).toHaveBeenCalledWith([]);
});

it("Meter clamps overflow and stays labeled", () => {
  render(<Meter value={150} max={100} label="Budget used" />);
  expect(screen.getByRole("meter", { name: "Budget used" }).firstChild).toHaveStyle({ width: "100%" });
});

it("ErrorState offers a retry", async () => {
  const retry = vi.fn();
  render(<ErrorState message="Offline" onRetry={retry} />);
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});
