// @vitest-environment jsdom
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { SwipeDismissGrabber } from "./SwipeDismissGrabber";

afterEach(() => {
  cleanup();
  delete (window as unknown as { ontouchstart?: unknown }).ontouchstart;
});

describe("SwipeDismissGrabber", () => {
  beforeEach(() => {
    // jsdom may carry a touch event handler of its own; the "no touch" case
    // needs a device that has none.
    delete (window as unknown as { ontouchstart?: unknown }).ontouchstart
  })

  it("renders nothing on a device with no touch — a handle nobody can drag is a lie", () => {
    const { container } = render(<SwipeDismissGrabber />);
    expect(container.querySelector("[data-swipe-grabber]")).toBeNull();
  });

  it("renders the grabber on a touch device", () => {
    (window as unknown as { ontouchstart?: unknown }).ontouchstart = null;
    const { container } = render(<SwipeDismissGrabber />);
    const grabber = container.querySelector("[data-swipe-grabber]");
    expect(grabber).not.toBeNull();
    // Decorative: the close button carries the accessible way out.
    expect(grabber?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is centred and small — the platform's sheet handle", () => {
    (window as unknown as { ontouchstart?: unknown }).ontouchstart = null;
    const { container } = render(<SwipeDismissGrabber />);
    const grabber = container.querySelector("[data-swipe-grabber]") as HTMLElement;
    expect(grabber.className).toContain("mx-auto");
    expect(grabber.className).toContain("rounded-full");
    expect(grabber.className).toContain("w-9");
  });
});
