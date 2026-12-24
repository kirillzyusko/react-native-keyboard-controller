import { sv } from "../../../../__fixtures__/sv";
import { createRender, reactionEffect } from "../__fixtures__/setup";

type Scenario = {
  contentBlankSpace: number;
  keyboardPadding: number;
  scroll: number;
};

const setup = (scenario: Scenario) => {
  const scroll = sv(scenario.scroll);
  const contentOffsetY = sv(scenario.scroll);

  createRender()({
    extraContentPadding: sv(0),
    keyboardPadding: sv(scenario.keyboardPadding),
    contentBlankSpace: sv(scenario.contentBlankSpace),
    scroll,
    layout: sv({ width: 390, height: 800 }),
    size: sv({ width: 390, height: 2000 }),
    contentOffsetY,
    inverted: false,
    keyboardLiftBehavior: "whenAtEnd",
    freeze: false,
  });

  const changePadding = (current: number, previous: number) => {
    reactionEffect(current, previous);
    scroll.value = contentOffsetY.value;

    return contentOffsetY.value;
  };

  return { changePadding };
};

describe("useExtraContentPadding — contentBlankSpace", () => {
  it("should not scroll when the blank space absorbs the change", () => {
    const { changePadding } = setup({
      contentBlankSpace: 500,
      keyboardPadding: 300,
      scroll: 1200,
    });

    expect(changePadding(20, 0)).toBe(1200);
    expect(changePadding(0, 20)).toBe(1200);
  });

  it("should scroll by the part that doesn't fit into the blank space", () => {
    const { changePadding } = setup({
      contentBlankSpace: 310,
      keyboardPadding: 300,
      scroll: 1200,
    });

    expect(changePadding(30, 0)).toBe(1220);
    expect(changePadding(0, 30)).toBe(1200);
  });

  it("should scroll by the full change when the keyboard took all blank space", () => {
    // the keyboard has already lifted the content by 200px
    const { changePadding } = setup({
      contentBlankSpace: 100,
      keyboardPadding: 300,
      scroll: 1400,
    });

    expect(changePadding(20, 0)).toBe(1420);
    expect(changePadding(0, 20)).toBe(1400);
  });

  it("should use only the visible part of the blank space", () => {
    // the last message ends at 1500, the viewport ends at 1510
    const { changePadding } = setup({
      contentBlankSpace: 500,
      keyboardPadding: 0,
      scroll: 710,
    });

    expect(changePadding(30, 0)).toBe(730);
  });
});
