"use client";

// A client theme block with its own dependency. The check asserts the
// dependency ships with the page that renders the block, not with the root
// layout (which every route loads).
import { sliderLabel } from "./heavy";

export default function Slider() {
  return <div data-block="demo--slider">{sliderLabel}</div>;
}
