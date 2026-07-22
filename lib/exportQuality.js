const EDITOR_MARKERS = [
  "data-panel-resize-handle",
  "data-snap-guides",
  "data-layout-grid",
];

function parseNumeric(value) {
  const number = parseFloat(String(value || "").replace(/px$/i, ""));
  return Number.isFinite(number) && number > 0 ? number : null;
}

function getSvgSize(root) {
  if (!root) return { width: null, height: null, viewBox: null };

  let width = parseNumeric(root.getAttribute("width"));
  let height = parseNumeric(root.getAttribute("height"));
  const viewBox = root.getAttribute("viewBox") || "";
  const viewBoxParts = viewBox.trim().split(/\s+/).map(Number);

  if ((!width || !height) && viewBoxParts.length === 4 && viewBoxParts.every(Number.isFinite)) {
    width = width || viewBoxParts[2];
    height = height || viewBoxParts[3];
  }

  return { width, height, viewBox: viewBox || null };
}

export function analyzeExportSvg(svgText) {
  if (!svgText) {
    return {
      isClean: false,
      width: null,
      height: null,
      viewBox: null,
      textElementCount: 0,
      editorMarkerCount: 0,
      parseError: "No SVG text available.",
    };
  }

  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, "image/svg+xml");
    const parserError = doc.querySelector("parsererror");
    if (parserError) {
      return {
        isClean: false,
        width: null,
        height: null,
        viewBox: null,
        textElementCount: 0,
        editorMarkerCount: 0,
        parseError: "SVG could not be parsed.",
      };
    }

    const root = doc.querySelector("svg");
    const { width, height, viewBox } = getSvgSize(root);
    const textElementCount = doc.querySelectorAll("text").length;
    const editorMarkerCount = EDITOR_MARKERS.reduce((count, marker) => (
      count + (svgText.includes(marker) ? 1 : 0)
    ), 0);
    const hasSelectionDash = svgText.includes('stroke-dasharray="7 4"');

    return {
      isClean: editorMarkerCount === 0 && !hasSelectionDash && Boolean(root),
      width,
      height,
      viewBox,
      textElementCount,
      editorMarkerCount: editorMarkerCount + (hasSelectionDash ? 1 : 0),
      parseError: null,
    };
  } catch (err) {
    return {
      isClean: false,
      width: null,
      height: null,
      viewBox: null,
      textElementCount: 0,
      editorMarkerCount: 0,
      parseError: err.message || "SVG analysis failed.",
    };
  }
}
