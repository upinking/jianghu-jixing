import React, { createRef } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import GraphCanvas, { type GraphControls } from "./GraphCanvas";
import type { Character, Relation } from "./source-data";

type View = {
  characters: Character[];
  relationships: Relation[];
  selectedId: string | null;
  bookFilter: string;
};

function unchanged<T>(first: T[], second: T[]) {
  return first.length === second.length && first.every((value, index) => value === second[index]);
}

function create(container: HTMLElement, {
  onSelect,
  onZoomChange = () => {}
}: {
  onSelect: (id: string | null) => void;
  onZoomChange?: (scale: number) => void;
}) {
  const controls = createRef<GraphControls>();
  const root = createRoot(container);
  let previous: View | undefined;

  return {
    update(view: View) {
      const characters = previous && unchanged(previous.characters, view.characters)
        ? previous.characters : view.characters;
      const relationships = previous && unchanged(previous.relationships, view.relationships)
        ? previous.relationships : view.relationships;
      previous = { ...view, characters, relationships };
      flushSync(() => root.render(
        <GraphCanvas
          characters={characters}
          relations={relationships}
          selectedId={view.selectedId}
          bookFilter={view.bookFilter}
          onSelect={onSelect}
          onZoomChange={onZoomChange}
          controlsRef={controls}
        />,
      ));
    },
    zoom(factor: number) { controls.current?.zoom(factor); },
    reset() { controls.current?.reset(); },
    focus(id: string, scale?: number) { controls.current?.focus(id, scale); },
    destroy() { root.unmount(); },
  };
}

(window as Window & { JianghuGraph: { create: typeof create } }).JianghuGraph = { create };
