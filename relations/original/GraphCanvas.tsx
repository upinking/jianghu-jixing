/**
 * 水墨江湖 · 人物关系图谱画布
 * Upstream: stephninja028-creator/Jinyong_network-map, 57d5dac7f98dcaa6a16e286f23369e731187e979.
 * 本站保留原版布局和样式，首次绘制前计算力布局。
 * 墨迹轮廓使用固定矢量路径，拖动只更新当前人物和与其相连的线。
 */
import React, { useLayoutEffect, useMemo, useRef, useState, useCallback, useImperativeHandle } from "react";
import {
  forceSimulation,
  forceLink,
  forceManyBody,
  forceCenter,
  forceCollide,
  forceX,
  forceY,
  type SimulationNodeDatum,
} from "d3-force";
import { select } from "d3-selection";
import { zoom, zoomIdentity, zoomTransform, type ZoomBehavior } from "d3-zoom";
import { drag } from "d3-drag";
import type { BookId, Character, Relation } from "./source-data";
import { RELATION_STYLES, BOOKS } from "./source-data";
import { MAIN_SEAL_PATH, MAJOR_INK_PATH, SECONDARY_INK_PATH, CROSS_BOOK_SEAL_PATH } from "./ink-shapes";

interface GraphNode extends SimulationNodeDatum {
  id: string;
  char: Character;
  links: GraphLink[];
  washes: Map<BookId, SVGCircleElement>;
  element?: SVGGElement | null;
  miniElement?: SVGCircleElement | null;
}

interface GraphLink {
  source: GraphNode;
  target: GraphNode;
  rel: Relation;
  bend: number;
  element?: SVGGElement | null;
  miniElement?: SVGLineElement | null;
}

export interface GraphControls {
  zoom(factor: number): void;
  reset(): void;
  focus(id: string, scale?: number): void;
}

type CameraTarget = { id: string; scale: number } | { id: null };
type PointerPosition = Pick<MouseEvent, "clientX" | "clientY">;
type CameraGesture = { kind: "wheel"; pointer: PointerPosition | null } | { kind: "pan" };

function personAtPointer(scene: SVGSVGElement | null, pointer: PointerPosition | null) {
  if (!scene || !pointer) return null;
  const node = scene.ownerDocument.elementFromPoint(pointer.clientX, pointer.clientY)
    ?.closest<SVGGElement>(".graph-node");
  return node && scene.contains(node) ? node.dataset.person ?? null : null;
}

interface Props {
  characters: Character[];
  relations: Relation[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  bookFilter: BookId | "all";
  controlsRef: React.Ref<GraphControls>;
  onZoomChange: (scale: number) => void;
}

function nodeRadius(c: Character): number {
  switch (c.importance) {
    case "protagonist":
      return 28;
    case "major":
      return 21;
    default:
      return 14;
  }
}

function jitter(id: string, salt: number) {
  let hash = salt;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) % 997;
  return (hash / 997 - 0.5) * 2;
}

function linkGeometry({ source, target, bend }: GraphLink) {
  const sx = source.x ?? 0;
  const sy = source.y ?? 0;
  const tx = target.x ?? 0;
  const ty = target.y ?? 0;
  const dx = tx - sx;
  const dy = ty - sy;
  const distance = Math.hypot(dx, dy) || 1;
  const offsetX = -dy / distance * bend;
  const offsetY = dx / distance * bend;
  const centerX = (sx + tx) / 2;
  const centerY = (sy + ty) / 2;
  return {
    sx, sy, tx, ty,
    d: `M ${sx} ${sy} Q ${centerX + offsetX} ${centerY + offsetY} ${tx} ${ty}`,
    labelX: centerX + offsetX * 0.55,
    labelY: centerY + offsetY * 0.55,
  };
}

function placeNode(node: GraphNode) {
  const x = String(node.x ?? 0);
  const y = String(node.y ?? 0);
  node.element?.setAttribute("transform", `translate(${x},${y})`);
  for (const circle of node.washes.values()) {
    circle.setAttribute("cx", x);
    circle.setAttribute("cy", y);
  }
  node.miniElement?.setAttribute("cx", x);
  node.miniElement?.setAttribute("cy", y);
}

function placeLink(link: GraphLink) {
  const { sx, sy, tx, ty, d, labelX, labelY } = linkGeometry(link);
  link.element?.querySelectorAll("path").forEach(path => path.setAttribute("d", d));
  const label = link.element?.querySelector(".link-label");
  label?.setAttribute("x", String(labelX));
  label?.setAttribute("y", String(labelY));
  link.miniElement?.setAttribute("x1", String(sx));
  link.miniElement?.setAttribute("y1", String(sy));
  link.miniElement?.setAttribute("x2", String(tx));
  link.miniElement?.setAttribute("y2", String(ty));
}

const INK_DARK = "#33302a";
const INK_MID = "#57534a";
const CINNABAR = "#a63a2e";
const PAPER = "#f2ede2";

const BOOK_BG_COLORS: Record<BookId, { color: string; text: string }> = {
  tianlong: { color: "#dbeaf7", text: "天龙八部" },
  shediao: { color: "#fdf0c2", text: "射雕英雄传" },
  shendiao: { color: "#ffdbe3", text: "神雕侠侣" },
  xiaoao: { color: "#dcf5d4", text: "笑傲江湖" },
  yitian: { color: "#ffe1ce", text: "倚天屠龙记" },
  ludingji: { color: "#ebdbf7", text: "鹿鼎记" },
  feihuwaizhuan: { color: "#e1e8e0", text: "飞狐外传" },
  xueshanfeihu: { color: "#daf0f7", text: "雪山飞狐" },
  lianchengjue: { color: "#d4dfe8", text: "连城诀" },
  baimaxiaoxifeng: { color: "#fcf1d4", text: "白马啸西风" },
  shujianenchoulu: { color: "#dbe0f5", text: "书剑恩仇录" },
  xiakexing: { color: "#ebdccb", text: "侠客行" },
  bixuejian: { color: "#ffdcd4", text: "碧血剑" },
  yuanyangdao: { color: "#cafae9", text: "鸳鸯刀" },
};

// A gradient approximates the original blurred disks without rasterizing the entire graph.
const WASH_RADIUS = 196;
const WASH_STOPS = [[0, .51], [28, .448], [42, .354], [54, .23], [67, .107], [80, .031], [93, .004], [100, 0]];

export default function GraphCanvas({
  characters,
  relations,
  selectedId,
  onSelect,
  bookFilter,
  controlsRef,
  onZoomChange,
}: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const gRef = useRef<SVGGElement>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const cameraTarget = useRef<CameraTarget | null>(null);
  const cameraGesture = useRef<CameraGesture | null>(null);

  // Minimap interactions & refs
  const minimapSvgRef = useRef<SVGSVGElement>(null);
  const viewfinderRef = useRef<SVGRectElement>(null);
  const [isDraggingMinimap, setIsDraggingMinimap] = useState(false);

  // Card dragging states for moving the minimap panel itself
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCard, setIsDraggingCard] = useState(false);
  const cardDragStartRef = useRef({ x: 0, y: 0, offsetX: 0, offsetY: 0 });

  const handleCardDragStart = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCard(true);
    cardDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      offsetX: dragOffset.x,
      offsetY: dragOffset.y,
    };
  };

  const handleCardDragMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingCard) return;
    const dx = e.clientX - cardDragStartRef.current.x;
    const dy = e.clientY - cardDragStartRef.current.y;
    setDragOffset({
      x: cardDragStartRef.current.offsetX + dx,
      y: cardDragStartRef.current.offsetY + dy,
    });
  };

  const handleCardDragEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isDraggingCard) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setIsDraggingCard(false);
    }
  };

  const [hoverId, setHoverId] = useState<string | null>(null);

  const boundNodes = useRef(new WeakSet<SVGGElement>());
  const activeDrags = useRef(new Set<number | string>());
  const refreshAfterDrag = useRef<(() => void) | null>(null);

  const { nodes, links, bookNodesById } = useMemo(() => {
    const nodes: GraphNode[] = characters.map(char => ({ id: char.id, char, links: [], washes: new Map() }));
    const nodeById = new Map(nodes.map(node => [node.id, node]));
    const bookNodesById = new Map(BOOKS.map(book => [book.id, [] as GraphNode[]]));
    for (const node of nodes) {
      for (const id of node.char.books) bookNodesById.get(id)?.push(node);
    }

    const links: GraphLink[] = [];
    for (const rel of relations) {
      const source = nodeById.get(rel.source);
      const target = nodeById.get(rel.target);
      if (!source || !target) continue;
      const link = { source, target, rel, bend: 14 + jitter(rel.source + rel.target, links.length) * 6 };
      links.push(link);
      source.links.push(link);
      if (target !== source) target.links.push(link);
    }
    return { nodes, links, bookNodesById };
  }, [characters, relations]);

  const adjacency = useMemo(() => {
    const map = new Map(nodes.map(node => [node.id, new Set<string>()]));
    for (const { source, target } of links) {
      map.get(source.id)!.add(target.id);
      map.get(target.id)!.add(source.id);
    }
    return map;
  }, [nodes, links]);

  const boundsRef = useRef({ x: -200, y: -200, width: 400, height: 400 });

  const applyCameraTarget = useCallback(() => {
    const svg = svgRef.current;
    const behavior = zoomRef.current;
    const target = cameraTarget.current;
    if (!svg || !behavior || !target || !nodes.length) return;
    const { width, height } = svg.getBoundingClientRect();
    if (!width || !height) return;

    if (target.id !== null) {
      const node = nodes.find(({ id }) => id === target.id);
      if (node?.x == null || node.y == null) return;
      const { scale } = target;
      cameraTarget.current = null;
      select(svg).call(behavior.transform,
        zoomIdentity.translate(width / 2 - node.x * scale, height / 2 - node.y * scale).scale(scale));
      return;
    }

    const x = nodes.map(node => node.x ?? 0);
    const y = nodes.map(node => node.y ?? 0);
    const left = Math.min(...x);
    const right = Math.max(...x);
    const top = Math.min(...y);
    const bottom = Math.max(...y);
    const scale = Math.max(.25, Math.min(1, width / (right - left + 140), height / (bottom - top + 140)));
    cameraTarget.current = null;
    select(svg).call(behavior.transform, zoomIdentity
      .translate(width / 2 - (left + right) * scale / 2, height / 2 - (top + bottom) * scale / 2)
      .scale(scale));
  }, [nodes]);

  useImperativeHandle(controlsRef, () => ({
    focus(id, scale) {
      const svg = svgRef.current;
      if (!svg) return;
      const current = zoomTransform(svg).k;
      const comfortable = svg.clientWidth < 550 ? .62 : .83;
      cameraTarget.current = { id, scale: scale ?? Math.max(comfortable, current) };
      applyCameraTarget();
    },
    reset() {
      cameraTarget.current = { id: null };
      applyCameraTarget();
    },
    zoom(factor) {
      const svg = svgRef.current;
      const behavior = zoomRef.current;
      if (!svg || !behavior) return;
      cameraTarget.current = null;
      select(svg).call(behavior.scaleBy, factor);
    },
  }), [applyCameraTarget]);

  // Refit the overview only after layout or a completed drag.
  const updateMinimapDOM = useCallback(() => {
    if (nodes.length === 0) return;
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const n of nodes) {
      const nx = n.x ?? 0;
      const ny = n.y ?? 0;
      if (nx < minX) minX = nx;
      if (nx > maxX) maxX = nx;
      if (ny < minY) minY = ny;
      if (ny > maxY) maxY = ny;
    }
    const padding = 160;
    minX -= padding;
    maxX += padding;
    minY -= padding;
    maxY += padding;
    const width = Math.max(200, maxX - minX);
    const height = Math.max(200, maxY - minY);
    const bounds = { x: minX, y: minY, width, height };
    boundsRef.current = bounds;

    const mSvg = minimapSvgRef.current;
    if (mSvg) {
      mSvg.setAttribute("viewBox", `${minX} ${minY} ${width} ${height}`);
      for (const link of links) {
        link.miniElement?.setAttribute("stroke-width", String(width / 320));
      }
      for (const node of nodes) {
        node.miniElement?.setAttribute("stroke-width", String(width / 500));
      }
    }

    const rect = viewfinderRef.current;
    const mainSvg = svgRef.current;
    if (mainSvg && rect) {
      try {
        const t = zoomTransform(mainSvg);
        const { width: vW, height: vH } = mainSvg.getBoundingClientRect();
        const k = t.k;
        const tx = t.x;
        const ty = t.y;

        const vx = -tx / k;
        const vy = -ty / k;
        const vWidth = vW / k;
        const vHeight = vH / k;

        rect.setAttribute("x", String(vx));
        rect.setAttribute("y", String(vy));
        rect.setAttribute("width", String(vWidth));
        rect.setAttribute("height", String(vHeight));
        rect.setAttribute("stroke-width", String(width / 130));
      } catch (e) {
        // Uninitialized zoom
      }
    }
  }, [nodes, links]);

  const focusId = hoverId && adjacency.has(hoverId) ? hoverId : selectedId;

  // Solve only on a dataset change. Dragging repositions a single node on this settled layout.
  useLayoutEffect(() => {
    const svg = svgRef.current;
    const g = gRef.current;
    if (!svg || !g) return;
    const { width, height } = svg.getBoundingClientRect();
    const simulation = forceSimulation<GraphNode>(nodes)
      .stop()
      .force("link", forceLink<GraphNode, GraphLink>(links)
        .id(node => node.id)
        .distance(({ rel }) => rel.type === "family" || rel.type === "lover" ? 92 : 132)
        .strength(0.35))
      .force("charge", forceManyBody().strength(-390))
      .force("center", forceCenter(width / 2, height / 2))
      .force("collide", forceCollide<GraphNode>().radius(node => nodeRadius(node.char) + 26))
      .force("x", forceX(width / 2).strength(0.045))
      .force("y", forceY(height / 2).strength(0.06));
    const settlingTicks = Math.ceil(Math.log(simulation.alphaMin()) / Math.log1p(-simulation.alphaDecay()));
    simulation.tick(settlingTicks);

    const updateBookTitles = () => {
      for (const [id, members] of bookNodesById) {
        if (!members.length) continue;
        const title = g.querySelector(`.bg-text-${id}`);
        const x = members.reduce((sum, node) => sum + (node.x ?? 0), 0) / members.length;
        const y = members.reduce((sum, node) => sum + (node.y ?? 0), 0) / members.length;
        title?.setAttribute("x", String(x));
        title?.setAttribute("y", String(y + (members.length <= 2 ? 65 : 0)));
      }
    };

    refreshAfterDrag.current = () => {
      updateBookTitles();
      updateMinimapDOM();
    };
    nodes.forEach(placeNode);
    links.forEach(placeLink);
    applyCameraTarget();
    refreshAfterDrag.current();

    return () => {
      refreshAfterDrag.current = null;
      activeDrags.current.clear();
      g.classList.remove("is-node-dragging");
    };
  }, [nodes, links, bookNodesById, updateMinimapDOM, applyCameraTarget]);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    const g = gRef.current;
    if (!svg || !g) return;
    const zoomBehavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 3])
      .filter((event) => !event.button)
      .on("start", (event) => {
        const pointer = event.sourceEvent;
        if (!pointer) return;
        cameraTarget.current = null;
        if (pointer instanceof WheelEvent) {
          // The wheel keeps the point under the pointer anchored during zoom.
          cameraGesture.current = { kind: "wheel", pointer };
          if (!activeDrags.current.size) setHoverId(personAtPointer(svg, pointer));
        } else {
          cameraGesture.current = { kind: "pan" };
          if (!activeDrags.current.size) setHoverId(null);
        }
      })
      .on("end", () => {
        const gesture = cameraGesture.current;
        cameraGesture.current = null;
        if (gesture?.kind === "wheel" && !activeDrags.current.size) {
          setHoverId(personAtPointer(svg, gesture.pointer));
        }
      })
      .on("zoom", (event) => {
        const gesture = cameraGesture.current;
        if (gesture?.kind === "wheel" && event.sourceEvent instanceof WheelEvent) {
          gesture.pointer = event.sourceEvent;
        }
        g.setAttribute("transform", event.transform.toString());
        onZoomChange(event.transform.k);

        const rect = viewfinderRef.current;
        if (svg && rect) {
          const { width: vW, height: vH } = svg.getBoundingClientRect();
          const k = event.transform.k;
          const tx = event.transform.x;
          const ty = event.transform.y;

          const x = -tx / k;
          const y = -ty / k;
          const width = vW / k;
          const height = vH / k;

          rect.setAttribute("x", String(x));
          rect.setAttribute("y", String(y));
          rect.setAttribute("width", String(width));
          rect.setAttribute("height", String(height));
          rect.setAttribute("stroke-width", String(boundsRef.current.width / 130));
        }
      });
    zoomRef.current = zoomBehavior;
    const sel = select(svg);
    sel.call(zoomBehavior);
    sel.on("dblclick.zoom", null);
    applyCameraTarget();
    return () => {
      sel.on(".zoom", null);
    };
  }, []);

  // 定位小地图交互
  const handleMinimapPointer = useCallback((e: React.PointerEvent<SVGSVGElement>) => {
    const minimapSvg = minimapSvgRef.current;
    const mainSvg = svgRef.current;
    if (!minimapSvg || !mainSvg || !zoomRef.current) return;

    cameraTarget.current = null;
    const rect = minimapSvg.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    const pctX = Math.max(0, Math.min(1, mx / rect.width));
    const pctY = Math.max(0, Math.min(1, my / rect.height));

    const bounds = boundsRef.current;
    const gX = bounds.x + pctX * bounds.width;
    const gY = bounds.y + pctY * bounds.height;

    const { width: vW, height: vH } = mainSvg.getBoundingClientRect();
    let k = 1;
    try {
      const currentTransform = zoomTransform(mainSvg);
      k = currentTransform.k;
    } catch (err) {
      // Fallback
    }

    const tx = vW / 2 - k * gX;
    const ty = vH / 2 - k * gY;

    const newTransform = zoomIdentity.translate(tx, ty).scale(k);
    select(mainSvg).call(zoomRef.current.transform, newTransform);
  }, []);

  // Keep the drag listener bound to the SVG element; React can update its datum.
  const attachDrag = useCallback((element: SVGGElement | null, node: GraphNode) => {
    node.element = element;
    if (!element) return;
    const selection = select(element).datum(node);
    if (boundNodes.current.has(element)) return;
    boundNodes.current.add(element);

    selection.call(drag<SVGGElement, GraphNode>()
      .clickDistance(3)
      .on("drag", (event, current) => {
        const gesture = event.identifier;
        if (!activeDrags.current.has(gesture)) {
          const distance = Math.hypot(event.x - (current.x ?? event.x), event.y - (current.y ?? event.y));
          if (distance < 2) return;
          activeDrags.current.add(gesture);
          gRef.current?.classList.add("is-node-dragging");
        }
        current.x = event.x;
        current.y = event.y;
        placeNode(current);
        current.links.forEach(placeLink);
      })
      .on("end", event => {
        if (!activeDrags.current.delete(event.identifier) || activeDrags.current.size) return;
        gRef.current?.classList.remove("is-node-dragging");
        refreshAfterDrag.current?.();
        const pointer = event.sourceEvent;
        setHoverId(personAtPointer(svgRef.current, pointer instanceof MouseEvent ? pointer : null));
      }));
  }, []);

  const isDimmed = useCallback(
    (id: string) => {
      if (!focusId) return false;
      if (id === focusId) return false;
      return !adjacency.get(focusId)?.has(id);
    },
    [focusId, adjacency],
  );

  const linkActive = useCallback(
    (l: GraphLink) => {
      if (!focusId) return true;
      return l.source.id === focusId || l.target.id === focusId;
    },
    [focusId],
  );

  return (
    <div className="original-graph-canvas">
      <svg
        ref={svgRef}
        className="original-graph-scene"
        onPointerMove={({ clientX, clientY }) => {
          const gesture = cameraGesture.current;
          if (gesture?.kind === "wheel") gesture.pointer = { clientX, clientY };
        }}
        onPointerLeave={() => {
          const gesture = cameraGesture.current;
          if (gesture?.kind !== "wheel") return;
          gesture.pointer = null;
          if (!activeDrags.current.size) setHoverId(null);
        }}
        onClick={(e) => {
          if (e.target === svgRef.current) onSelect(null);
        }}
        role="group"
        aria-label="金庸武侠人物关系图谱"
      >
        <defs>
          <radialGradient id="ink-major" cx="42%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#2b2822" />
            <stop offset="72%" stopColor={INK_DARK} />
            <stop offset="100%" stopColor="#4a463d" />
          </radialGradient>
          <radialGradient id="ink-secondary" cx="42%" cy="40%" r="65%">
            <stop offset="0%" stopColor="#5c574b" />
            <stop offset="75%" stopColor="#6e695c" />
            <stop offset="100%" stopColor="#837d6d" />
          </radialGradient>
          <radialGradient id="seal-red" cx="45%" cy="42%" r="70%">
            <stop offset="0%" stopColor="#b34335" />
            <stop offset="70%" stopColor={CINNABAR} />
            <stop offset="100%" stopColor="#8f3226" />
          </radialGradient>
          {Object.entries(BOOK_BG_COLORS).map(([id, { color }]) => (
            <radialGradient key={id} id={`book-wash-${id}`}>
              {WASH_STOPS.map(([offset, opacity]) => (
                <stop key={offset} offset={`${offset}%`} stopColor={color} stopOpacity={opacity} />
              ))}
            </radialGradient>
          ))}
        </defs>
        <g ref={gRef}>
          {/* ===== 最底层：小说水墨烟云背景 ===== */}
          <g className="original-book-wash" pointerEvents="none">
            {BOOKS.map((book) => {
              const bookNodes = bookNodesById.get(book.id);
              if (!bookNodes?.length) return null;

              const config = BOOK_BG_COLORS[book.id];
              if (!config) return null;

              return (
                <g key={`bg-cloud-${book.id}`}>
                  {bookNodes.map((n) => (
                    <circle
                      key={`bg-circle-${book.id}-${n.id}`}
                      className="bg-circle"
                      ref={(el) => {
                        if (el) n.washes.set(book.id, el);
                        else n.washes.delete(book.id);
                      }}
                      cx={n.x ?? 0}
                      cy={n.y ?? 0}
                      r={WASH_RADIUS}
                      fill={`url(#book-wash-${book.id})`}
                    />
                  ))}
                </g>
              );
            })}
          </g>

          {/* ===== 中层：书名宣纸大字题字（大字、极淡） ===== */}
          <g style={{ pointerEvents: "none" }}>
            {BOOKS.map((book) => {
              const bookNodes = bookNodesById.get(book.id);
              if (!bookNodes?.length) return null;

              const config = BOOK_BG_COLORS[book.id];
              if (!config) return null;

              const avgX = bookNodes.reduce((sum, n) => sum + (n.x ?? 0), 0) / bookNodes.length;
              const avgY = bookNodes.reduce((sum, n) => sum + (n.y ?? 0), 0) / bookNodes.length;
              const offsetY = bookNodes.length <= 2 ? 65 : 0;

              return (
                <g key={`bg-text-${book.id}`} opacity={0.14}>
                  <text
                    className={`bg-text-${book.id}`}
                    x={avgX}
                    y={avgY + offsetY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill={INK_DARK}
                    fontSize={26}
                    fontWeight={700}
                    style={{
                      fontFamily: "'Jianghu Ma Shan Zheng', 'Jianghu Noto Serif SC', 'Songti SC', serif",
                      letterSpacing: "4px",
                    }}
                  >
                    {config.text}
                  </text>
                </g>
              );
            })}
          </g>

          {/* ===== 连线层：毛笔行线（两层叠加模拟提按） ===== */}
          <g className="original-link-layer" pointerEvents="none">
            {links.map((l, i) => {
              const style = RELATION_STYLES[l.rel.type];
              const active = linkActive(l);
              const { d, labelX, labelY } = linkGeometry(l);
              const baseW = active && focusId ? 2.4 : 1.4;

              return (
                <g
                  key={`${l.rel.source}-${l.rel.target}-${i}`}
                  className="graph-link"
                  ref={el => { l.element = el; }}
                  opacity={active ? (focusId ? 0.92 : 0.5) : 0.07}
                  style={{ transition: "opacity 200ms" }}
                >
                  <path
                    className="brush-layer-bg"
                    d={d}
                    fill="none"
                    stroke={style.color}
                    strokeWidth={baseW * 2.2}
                    strokeLinecap="round"
                    opacity={0.16}
                  />
                  <path
                    className="brush-layer-fg"
                    d={d}
                    fill="none"
                    stroke={style.color}
                    strokeWidth={baseW}
                    strokeDasharray={style.dash}
                    strokeLinecap="round"
                    opacity={0.85}
                  />
                  {focusId && active && (
                    <text
                      className="link-label"
                      x={labelX}
                      y={labelY}
                      textAnchor="middle"
                      fontSize={11.5}
                      fill={style.color}
                      style={{ fontFamily: "'Jianghu Noto Serif SC', 'Songti SC', serif" }}
                      paintOrder="stroke"
                      stroke={PAPER}
                      strokeWidth={3.5}
                    >
                      {l.rel.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* ===== 节点层 ===== */}
          <g>
            {nodes.map((n, index) => {
              const r = nodeRadius(n.char);
              const dimmed = isDimmed(n.id);
              const isSelected = n.id === selectedId;
              const isFocus = n.id === focusId;
              const isProtagonist = n.char.importance === "protagonist";
              const rot = jitter(n.id, 13) * 6;

              return (
                <g
                  key={n.id}
                  className="graph-node"
                  data-person={n.id}
                  role="button"
                  aria-label={n.char.name}
                  aria-pressed={isSelected}
                  tabIndex={isSelected || (!selectedId && index === 0) ? 0 : -1}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      onSelect(n.id);
                    } else if (event.key === "Escape") {
                      onSelect(null);
                    }
                  }}
                  ref={(el) => attachDrag(el, n)}
                  transform={`translate(${n.x ?? 0},${n.y ?? 0})`}
                  opacity={dimmed ? 0.15 : 1}
                  style={{ transition: "opacity 200ms", cursor: "pointer" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(n.id);
                  }}
                  onMouseEnter={() => {
                    if (!cameraGesture.current && !activeDrags.current.size) setHoverId(n.id);
                  }}
                  onMouseLeave={() => {
                    if (!cameraGesture.current && !activeDrags.current.size) setHoverId(null);
                  }}
                >
                  {/* 聚焦墨晕圈 */}
                  {isFocus && (
                    <circle
                      r={r + 8}
                      fill="none"
                      stroke={isProtagonist || isSelected ? CINNABAR : INK_MID}
                      strokeWidth={0.9}
                      opacity={0.55}
                      strokeDasharray="1 4"
                      strokeLinecap="round"
                    />
                  )}

                  {isProtagonist ? (
                    /* ===== 主角：朱砂方印 ===== */
                    <g transform={`rotate(${rot})`}>
                      <path className="graph-node-mark" d={MAIN_SEAL_PATH} fill="url(#seal-red)" />
                      <rect
                        x={-r + 4}
                        y={-r + 4}
                        width={r * 2 - 8}
                        height={r * 2 - 8}
                        rx={1.5}
                        fill="none"
                        stroke={PAPER}
                        strokeWidth={0.8}
                        opacity={0.55}
                      />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={PAPER}
                        style={{
                          fontFamily: "'Jianghu Ma Shan Zheng', 'Jianghu Noto Serif SC', 'Songti SC', serif",
                          pointerEvents: "none",
                        }}
                      >
                        {n.char.name.length === 2 ? (
                          <>
                            <tspan x="0" y="-0.45em" fontSize={r * 0.75}>{n.char.name[0]}</tspan>
                            <tspan x="0" y="0.55em" fontSize={r * 0.75}>{n.char.name[1]}</tspan>
                          </>
                        ) : n.char.name.length === 3 ? (
                          <>
                            <tspan x="0" y="-0.72em" fontSize={r * 0.56}>{n.char.name[0]}</tspan>
                            <tspan x="0" y="0.08em" fontSize={r * 0.56}>{n.char.name[1]}</tspan>
                            <tspan x="0" y="0.88em" fontSize={r * 0.56}>{n.char.name[2]}</tspan>
                          </>
                        ) : (
                          <>
                            <tspan x="0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[0]}</tspan>
                            <tspan x="0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[1]}</tspan>
                            <tspan x="-0.45em" y="-0.4em" fontSize={r * 0.46}>{n.char.name[2]}</tspan>
                            <tspan x="-0.45em" y="0.6em" fontSize={r * 0.46}>{n.char.name[3]}</tspan>
                          </>
                        )}
                      </text>
                    </g>
                  ) : (
                    /* ===== 要角/配角：墨点 ===== */
                    <g>
                      <path
                        className="graph-node-mark"
                        d={n.char.importance === "major" ? MAJOR_INK_PATH : SECONDARY_INK_PATH}
                        fill={
                          isSelected
                            ? "url(#seal-red)"
                            : n.char.importance === "major"
                              ? "url(#ink-major)"
                              : "url(#ink-secondary)"
                        }
                        opacity={n.char.importance === "secondary" ? 0.88 : 0.96}
                      />
                      <circle
                        cx={-r * 0.3}
                        cy={-r * 0.32}
                        r={r * 0.22}
                        fill={PAPER}
                        opacity={0.12}
                      />
                      {r >= 19 && (
                        <text
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={PAPER}
                          fontWeight={600}
                          style={{
                            fontFamily: "'Jianghu Noto Serif SC', 'Songti SC', serif",
                            pointerEvents: "none",
                          }}
                        >
                          {n.char.name.length <= 3 ? (
                            <tspan x="0" y="0.05em" fontSize={r * 0.58}>{n.char.name}</tspan>
                          ) : (
                            <>
                              <tspan x="0" y="-0.42em" fontSize={r * 0.46}>{n.char.name.slice(0, 2)}</tspan>
                              <tspan x="0" y="0.58em" fontSize={r * 0.46}>{n.char.name.slice(2)}</tspan>
                            </>
                          )}
                        </text>
                      )}
                    </g>
                  )}

                  {/* 姓名批注 */}
                  {(isProtagonist || r < 19 || n.char.name.length > 3 || isFocus) && (
                    <text
                      y={r + 15}
                      textAnchor="middle"
                      fill={INK_DARK}
                      fontSize={isProtagonist ? 13.5 : 12.5}
                      fontWeight={isProtagonist ? 600 : 500}
                      style={{
                        fontFamily: "'Jianghu Noto Serif SC', 'Songti SC', serif",
                        pointerEvents: "none",
                      }}
                      paintOrder="stroke"
                      stroke={PAPER}
                      strokeWidth={3}
                    >
                      {n.char.name}
                    </text>
                  )}

                  {/* 跨书朱批小印 */}
                  {bookFilter === "all" && n.char.books.length > 1 && (
                    <g transform={`translate(${r * 0.78},${-r * 0.78}) rotate(${jitter(n.id, 29) * 10})`}>
                      <path d={CROSS_BOOK_SEAL_PATH} fill={CINNABAR} opacity={0.92} />
                      <text
                        textAnchor="middle"
                        dominantBaseline="central"
                        fill={PAPER}
                        fontSize={9}
                        style={{
                          fontFamily: "'Jianghu Noto Serif SC', 'Songti SC', serif",
                          pointerEvents: "none",
                        }}
                      >
                        跨
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* ===== 右上角：水墨微缩导航图 (舆图) ===== */}
      <div
        className="original-minimap"
        style={{
          transform: `translate(${dragOffset.x}px, ${dragOffset.y}px)`,
          pointerEvents: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="original-minimap-card"
          style={{
            boxShadow:
              "2px 3px 12px -4px oklch(0.28 0.012 75 / 0.25), inset 0 0 24px oklch(0.9 0.02 85 / 0.5)",
          }}
        >
          {/* 舆图标题栏 */}
          <div
            onPointerDown={handleCardDragStart}
            onPointerMove={handleCardDragMove}
            onPointerUp={handleCardDragEnd}
            onPointerCancel={handleCardDragEnd}
            className="original-minimap-heading"
            title="鼠标按下拖拽可移动地图位置"
          >
            <div className="original-minimap-title">
              <span className="original-minimap-mark" />
              <span className="original-minimap-brush">江湖舆图</span>
            </div>
            <span className="original-minimap-tag">MINIMAP</span>
          </div>

          {/* 舆图画布 */}
          <div className="original-minimap-sheet">
            <svg
              ref={minimapSvgRef}
              className="original-minimap-scene"
              aria-label="人物图谱缩略舆图"
              style={{ cursor: isDraggingMinimap ? "grabbing" : "grab" }}
              viewBox={`${boundsRef.current.x} ${boundsRef.current.y} ${boundsRef.current.width} ${boundsRef.current.height}`}
              onPointerDown={(e) => {
                e.stopPropagation();
                const minimapSvg = minimapSvgRef.current;
                if (minimapSvg) {
                  minimapSvg.setPointerCapture(e.pointerId);
                }
                setIsDraggingMinimap(true);
                handleMinimapPointer(e);
              }}
              onPointerMove={(e) => {
                if (isDraggingMinimap) {
                  e.stopPropagation();
                  handleMinimapPointer(e);
                }
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                const minimapSvg = minimapSvgRef.current;
                if (minimapSvg) {
                  minimapSvg.releasePointerCapture(e.pointerId);
                }
                setIsDraggingMinimap(false);
              }}
              onPointerCancel={(e) => {
                e.stopPropagation();
                const minimapSvg = minimapSvgRef.current;
                if (minimapSvg) {
                  minimapSvg.releasePointerCapture(e.pointerId);
                }
                setIsDraggingMinimap(false);
              }}
            >
              {/* 舆图中的连线 */}
              <g>
                {links.map((l, i) => (
                  <line
                    key={`mini-link-${i}`}
                    className="mini-link"
                    ref={el => { l.miniElement = el; }}
                    x1={l.source.x ?? 0}
                    y1={l.source.y ?? 0}
                    x2={l.target.x ?? 0}
                    y2={l.target.y ?? 0}
                    stroke={INK_DARK}
                    strokeWidth={boundsRef.current.width / 320}
                    opacity={0.12}
                  />
                ))}
              </g>

              {/* 舆图中的节点 */}
              <g>
                {nodes.map((n) => {
                  const r = nodeRadius(n.char);
                  const bookId = n.char.books[0];
                  const bgConfig = BOOK_BG_COLORS[bookId];
                  const dotColor = bgConfig ? bgConfig.color : INK_DARK;
                  const isSelected = n.id === selectedId;

                  return (
                    <circle
                      key={`mini-node-${n.id}`}
                      className="mini-node"
                      ref={el => { n.miniElement = el; }}
                      cx={n.x ?? 0}
                      cy={n.y ?? 0}
                      r={r * 0.7}
                      fill={isSelected ? CINNABAR : dotColor}
                      stroke={INK_DARK}
                      strokeWidth={boundsRef.current.width / 500}
                      opacity={0.8}
                    />
                  );
                })}
              </g>

              {/* 视口指示器 */}
              <rect
                ref={viewfinderRef}
                fill="rgba(166, 58, 46, 0.04)"
                stroke={CINNABAR}
                strokeWidth={boundsRef.current.width / 130}
                strokeDasharray={`${boundsRef.current.width / 150} ${boundsRef.current.width / 220}`}
              />
            </svg>
          </div>
        </div>

        <span className="original-minimap-hint">
          按住标题栏拖移 · 舆图内拖动定睛
        </span>
      </div>
    </div>
  );
}
