export interface DiagramPage {
  name: string;
  svg: string;
}

export interface RenderResult {
  pages: DiagramPage[];
  warnings: string[];
}

interface Cell {
  id: string;
  parent?: string;
  source?: string;
  target?: string;
  value: string;
  style: Record<string, string>;
  vertex: boolean;
  edge: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
}

const XML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&apos;": "'",
  "&#39;": "'",
  "&nbsp;": " ",
};

export function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&[a-zA-Z#0-9]+;/g, (entity) => XML_ENTITIES[entity] ?? entity);
}

export function stripHtml(value: string): string {
  return decodeXmlEntities(value)
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function parseStyle(style: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const part of style.split(";")) {
    if (!part) {
      continue;
    }
    const eq = part.indexOf("=");
    if (eq === -1) {
      result[part] = "1";
      continue;
    }
    result[part.slice(0, eq)] = part.slice(eq + 1);
  }
  return result;
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([:\w.-]+)\s*=\s*"([^"]*)"/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(raw))) {
    attrs[match[1]] = decodeXmlEntities(match[2]);
  }
  return attrs;
}

function parseGeometry(inner: string): {
  x: number;
  y: number;
  width: number;
  height: number;
} {
  const match = inner.match(/<mxGeometry\b([^>]*)/i);
  if (!match) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  const attrs = parseAttributes(match[1]);
  return {
    x: Number.parseFloat(attrs.x ?? "0") || 0,
    y: Number.parseFloat(attrs.y ?? "0") || 0,
    width: Number.parseFloat(attrs.width ?? "0") || 0,
    height: Number.parseFloat(attrs.height ?? "0") || 0,
  };
}

function parseCells(xml: string): Cell[] {
  const cells: Cell[] = [];
  // Do not let [^>]* consume the "/" on self-closing <mxCell ... /> tags.
  const re = /<mxCell\b([^>]*?)(?:\s*\/>|>([\s\S]*?)<\/mxCell>)/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml))) {
    const attrs = parseAttributes(match[1]);
    const geometry = parseGeometry(match[2] ?? "");
    cells.push({
      id: attrs.id ?? "",
      parent: attrs.parent,
      source: attrs.source,
      target: attrs.target,
      value: stripHtml(attrs.value ?? ""),
      style: parseStyle(attrs.style ?? ""),
      vertex: attrs.vertex === "1",
      edge: attrs.edge === "1",
      ...geometry,
    });
  }
  return cells;
}

function parseDiagrams(xml: string): { name: string; body: string }[] {
  const diagrams: { name: string; body: string }[] = [];
  const re = /<diagram\b([^>]*)>([\s\S]*?)<\/diagram>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(xml))) {
    const attrs = parseAttributes(match[1]);
    diagrams.push({
      name: attrs.name || `Page ${diagrams.length + 1}`,
      body: match[2],
    });
  }
  if (diagrams.length === 0 && xml.includes("<mxGraphModel")) {
    diagrams.push({ name: "Page-1", body: xml });
  }
  return diagrams;
}

function parsePageSize(body: string): { width: number; height: number } {
  const match = body.match(/<mxGraphModel\b([^>]*)/i);
  if (!match) {
    return { width: 827, height: 1169 };
  }
  const attrs = parseAttributes(match[1]);
  return {
    width: Number.parseFloat(attrs.pageWidth ?? "827") || 827,
    height: Number.parseFloat(attrs.pageHeight ?? "1169") || 1169,
  };
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function color(style: Record<string, string>, key: string, fallback: string): string {
  const value = style[key];
  if (!value || value === "none") {
    return fallback;
  }
  return value.startsWith("#") ? value : `#${value}`;
}

function isTextCell(cell: Cell): boolean {
  return (
    cell.style.shape === "text" ||
    cell.style.text === "1" ||
    (!cell.edge && cell.width > 0 && cell.style.fillColor === "none" && cell.style.strokeColor === "none")
  );
}

function vertexShape(cell: Cell): string {
  const fill = color(cell.style, "fillColor", "#dae8fc");
  const stroke = color(cell.style, "strokeColor", "#6c8ebf");
  const dashed = cell.style.dashed === "1" ? ' stroke-dasharray="6 4"' : "";
  const rx = cell.style.rounded === "1" || (cell.style.shape ?? "").includes("mxgraph") ? 12 : 2;
  const opacity = cell.style.opacity ? Number.parseFloat(cell.style.opacity) / 100 : 1;

  if (cell.style.shape === "ellipse" || cell.style.ellipse === "1") {
    return `<ellipse cx="${cell.x + cell.width / 2}" cy="${cell.y + cell.height / 2}" rx="${cell.width / 2}" ry="${cell.height / 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"${dashed} opacity="${opacity}" />`;
  }

  if (cell.style.shape === "rhombus") {
    const cx = cell.x + cell.width / 2;
    const cy = cell.y + cell.height / 2;
    const points = `${cx},${cell.y} ${cell.x + cell.width},${cy} ${cx},${cell.y + cell.height} ${cell.x},${cy}`;
    return `<polygon points="${points}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"${dashed} opacity="${opacity}" />`;
  }

  return `<rect x="${cell.x}" y="${cell.y}" width="${cell.width}" height="${cell.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"${dashed} opacity="${opacity}" />`;
}

function labelElement(cell: Cell): string {
  if (!cell.value) {
    return "";
  }
  const fontSize = Number.parseFloat(cell.style.fontSize ?? "12") || 12;
  const fontColor = color(cell.style, "fontColor", "#1a1a1a");
  const lines = cell.value.split("\n");
  const lineHeight = fontSize * 1.25;
  const startY =
    cell.y + cell.height / 2 - ((lines.length - 1) * lineHeight) / 2 + fontSize / 3;
  const tspans = lines
    .map((line, index) => {
      const dy = index === 0 ? 0 : lineHeight;
      return `<tspan x="${cell.x + cell.width / 2}" dy="${dy}">${escapeXml(line)}</tspan>`;
    })
    .join("");
  return `<text x="${cell.x + cell.width / 2}" y="${startY}" text-anchor="middle" font-size="${fontSize}" font-family="Segoe UI, Helvetica, Arial, sans-serif" fill="${fontColor}">${tspans}</text>`;
}

function edgeElement(cell: Cell, byId: Map<string, Cell>): string {
  const source = cell.source ? byId.get(cell.source) : undefined;
  const target = cell.target ? byId.get(cell.target) : undefined;
  if (!source || !target) {
    return "";
  }
  const x1 = source.x + source.width / 2;
  const y1 = source.y + source.height / 2;
  const x2 = target.x + target.width / 2;
  const y2 = target.y + target.height / 2;
  const stroke = color(cell.style, "strokeColor", "#6c8ebf");
  const marker = cell.style.endArrow === "none" ? "" : ` marker-end="url(#arrow)"`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="1.5"${marker} />`;
}

function renderPage(name: string, body: string): DiagramPage {
  const cells = parseCells(body);
  const byId = new Map(cells.map((cell) => [cell.id, cell]));
  const page = parsePageSize(body);

  const vertices = cells.filter((cell) => cell.vertex && cell.width > 0 && cell.height > 0);
  const edges = cells.filter((cell) => cell.edge);

  let minX = 0;
  let minY = 0;
  let maxX = page.width;
  let maxY = page.height;
  for (const cell of vertices) {
    minX = Math.min(minX, cell.x);
    minY = Math.min(minY, cell.y);
    maxX = Math.max(maxX, cell.x + cell.width);
    maxY = Math.max(maxY, cell.y + cell.height);
  }

  const pad = 24;
  const width = Math.max(page.width, maxX + pad);
  const height = Math.max(page.height, maxY + pad);

  const shapes = vertices.filter((cell) => !isTextCell(cell)).map(vertexShape);
  const connectors = edges.map((cell) => edgeElement(cell, byId));
  const labels = vertices.map(labelElement).filter(Boolean);

  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeXml(name)}">`,
    `<defs><marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#6c8ebf" /></marker></defs>`,
    `<rect width="100%" height="100%" fill="#f8fafc" />`,
    ...connectors,
    ...shapes,
    ...labels,
    `</svg>`,
  ].join("");

  return { name, svg };
}

export function renderDrawio(xml: string): RenderResult {
  const trimmed = xml.trim();
  if (!trimmed) {
    return { pages: [], warnings: ["Diagram is empty."] };
  }
  if (!trimmed.includes("<mxfile") && !trimmed.includes("<mxGraphModel")) {
    return { pages: [], warnings: ["Not a Draw.io / mxGraph XML document."] };
  }

  const diagrams = parseDiagrams(trimmed);
  if (diagrams.length === 0) {
    return { pages: [], warnings: ["No <diagram> pages found."] };
  }

  const pages = diagrams.map((diagram) => renderPage(diagram.name, diagram.body));
  const warnings: string[] = [];
  if (pages.every((page) => !page.svg.includes("<rect") && !page.svg.includes("<ellipse"))) {
    warnings.push("No drawable shapes were found.");
  }
  return { pages, warnings };
}
