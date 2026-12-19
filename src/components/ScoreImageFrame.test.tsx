// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, fireEvent } from "@testing-library/react";
import { ScoreImageFrame } from "./ScoreImageFrame";

afterEach(() => {
  cleanup();
});

describe("ScoreImageFrame", () => {
  it("reserves the image's space with an aspect box", () => {
    const { container } = render(
      <ScoreImageFrame src="https://cdn.example/score.jpg" alt="Original score" />,
    );
    const box = container.firstElementChild as HTMLElement;
    expect(box.className).toContain("aspect-[4/3]");
    expect(box.className).toContain("relative");
  });

  it("shows a wireframe until the image loads", () => {
    const { container } = render(
      <ScoreImageFrame src="https://cdn.example/score.jpg" alt="Original score" />,
    );
    expect(container.querySelector("[data-score-wireframe]")).not.toBeNull();
  });

  it("takes the wireframe away when the image has loaded", () => {
    const { container } = render(
      <ScoreImageFrame src="https://cdn.example/score.jpg" alt="Original score" />,
    );
    const img = container.querySelector("img") as HTMLImageElement;
    fireEvent.load(img);
    expect(container.querySelector("[data-score-wireframe]")).toBeNull();
  });

  it("takes the wireframe away when the image fails, so it cannot stand for ever", () => {
    const { container } = render(
      <ScoreImageFrame src="https://cdn.example/missing.jpg" alt="Original score" />,
    );
    const img = container.querySelector("img") as HTMLImageElement;
    fireEvent.error(img);
    expect(container.querySelector("[data-score-wireframe]")).toBeNull();
  });

  it("keeps the image's own alt text and request", () => {
    const { container } = render(
      <ScoreImageFrame src="https://cdn.example/score.jpg" alt="Original score for Beatitudo" />,
    );
    const img = container.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://cdn.example/score.jpg");
    expect(img.getAttribute("alt")).toBe("Original score for Beatitudo");
  });

  it("does not ask for the image twice", () => {
    const fetchSpy = vi.fn();
    const original = window.fetch;
    window.fetch = fetchSpy as unknown as typeof window.fetch;
    render(
      <ScoreImageFrame src="https://cdn.example/score.jpg" alt="Original score" />,
    );
    window.fetch = original;
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
