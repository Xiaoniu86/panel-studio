// components/PreviewOverlay.js
// Pixel-aligned overlay for selecting, dragging, and rotating SVG text.

import { useState, useEffect, useRef, useCallback } from "react";

const ACCENT = "#6C63FF";

function getTextElement(previewRef, textId, panelId) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return null;
  const escaped = textId.replace(/"/g, '\\"');
  const panelRoot = panelId
    ? svgEl.querySelector(`[data-panel-id="${panelId.replace(/"/g, '\\"')}"]`)
    : svgEl;
  const byId = panelRoot?.querySelector(`[data-panel-text-id="${escaped}"]`);
  if (byId) return byId;
  const idx = parseInt(textId.replace("text_", ""), 10);
  return panelRoot?.querySelectorAll("text")[idx] || null;
}

function getRenderedBox(previewRef, textId, panelId) {
  const container = previewRef.current;
  const el = getTextElement(previewRef, textId, panelId);
  if (!container || !el) return null;

  try {
    const box = el.getBoundingClientRect();
    const frame = container.querySelector('[data-preview-frame="true"]') || container;
    const frameBox = frame.getBoundingClientRect();
    return {
      x: box.left - frameBox.left,
      y: box.top - frameBox.top,
      width: Math.max(1, box.width),
      height: Math.max(1, box.height),
    };
  } catch {
    return null;
  }
}

function getSvgTextCenter(previewRef, textId, panelId, fallbackNode) {
  const el = getTextElement(previewRef, textId, panelId);
  try {
    const bbox = el?.getBBox();
    if (bbox) {
      return {
        x: bbox.x + bbox.width / 2,
        y: bbox.y + bbox.height / 2,
      };
    }
  } catch {
    // Fall through to the original text anchor.
  }
  return { x: fallbackNode?.x || 0, y: fallbackNode?.y || 0 };
}

function directlyTransformText(previewRef, textId, panelId, dx, dy, rotation, cx, cy) {
  const el = getTextElement(previewRef, textId, panelId);
  if (!el) return;

  if (!el.hasAttribute("data-orig-transform")) {
    el.setAttribute("data-orig-transform", el.getAttribute("transform") || "");
  }
  const orig = el.getAttribute("data-orig-transform");

  let transform = "";
  if (dx || dy) transform += `translate(${dx}, ${dy}) `;
  if (rotation) transform += `rotate(${rotation}, ${cx}, ${cy}) `;
  el.setAttribute("transform", `${transform}${orig}`.trim());
}

function screenToSVG(previewRef, screenX, screenY) {
  const svgEl = previewRef.current?.querySelector("svg");
  if (!svgEl) return { x: screenX, y: screenY };
  try {
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return { x: screenX, y: screenY };
    return {
      x: (screenX - ctm.e) / ctm.a,
      y: (screenY - ctm.f) / ctm.d,
    };
  } catch {
    return { x: screenX, y: screenY };
  }
}

function cleanupPreviewTransform(previewRef) {
  const svgEl = previewRef.current?.querySelector("svg");
  svgEl?.querySelectorAll("[data-orig-transform]").forEach(el =>
    el.removeAttribute("data-orig-transform")
  );
}

export default function PreviewOverlay({
  previewRef,
  textNodes,
  textEdits,
  selectedTextId,
  selectedPanelId,
  onTextEditMulti,
  previewSvg,
}) {
  const [box, setBox] = useState(null);
  const dragState = useRef(null);
  const rotateState = useRef(null);

  const refreshBox = useCallback(() => {
    setBox(getRenderedBox(previewRef, selectedTextId, selectedPanelId));
  }, [previewRef, selectedPanelId, selectedTextId]);

  useEffect(() => {
    if (!selectedTextId || !previewSvg) {
      setBox(null);
      return undefined;
    }

    const t = setTimeout(refreshBox, 50);
    window.addEventListener("resize", refreshBox);
    const container = previewRef.current;
    container?.addEventListener("scroll", refreshBox);

    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", refreshBox);
      container?.removeEventListener("scroll", refreshBox);
    };
  }, [previewSvg, previewRef, refreshBox, selectedTextId]);

  const handleDragStart = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();

    const edit = textEdits?.[selectedTextId] || {};
    const startSVG = screenToSVG(previewRef, e.clientX, e.clientY);
    dragState.current = {
      startX: startSVG.x,
      startY: startSVG.y,
      initDx: edit.newDx || 0,
      initDy: edit.newDy || 0,
    };

    const onMove = (ev) => {
      if (!dragState.current) return;
      const cur = screenToSVG(previewRef, ev.clientX, ev.clientY);
      const dx = dragState.current.initDx + (cur.x - dragState.current.startX);
      const dy = dragState.current.initDy + (cur.y - dragState.current.startY);
      const edit2 = textEdits?.[selectedTextId] || {};
      const node = textNodes?.find(n => n.id === selectedTextId);
      const center = getSvgTextCenter(previewRef, selectedTextId, selectedPanelId, node);
      directlyTransformText(previewRef, selectedTextId, selectedPanelId, dx, dy, edit2.newRotation || 0, center.x, center.y);
      dragState.current.lastDx = dx;
      dragState.current.lastDy = dy;
      refreshBox();
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (dragState.current && dragState.current.lastDx !== undefined) {
        onTextEditMulti(selectedTextId, {
          newDx: Math.round(dragState.current.lastDx * 100) / 100,
          newDy: Math.round(dragState.current.lastDy * 100) / 100,
        });
      }
      cleanupPreviewTransform(previewRef);
      dragState.current = null;
      refreshBox();
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [onTextEditMulti, previewRef, refreshBox, selectedPanelId, selectedTextId, textEdits, textNodes]);

  const handleRotateStart = useCallback((e) => {
    e.stopPropagation();
    e.preventDefault();

    const node = textNodes?.find(n => n.id === selectedTextId);
    const center = getSvgTextCenter(previewRef, selectedTextId, selectedPanelId, node);
    const edit = textEdits?.[selectedTextId] || {};
    const startSVG = screenToSVG(previewRef, e.clientX, e.clientY);
    const startAngle = Math.atan2(startSVG.y - center.y, startSVG.x - center.x) * (180 / Math.PI);

    rotateState.current = {
      center,
      startAngle,
      initRotation: edit.newRotation || 0,
    };

    const onMove = (ev) => {
      if (!rotateState.current) return;
      const cur = screenToSVG(previewRef, ev.clientX, ev.clientY);
      const angle = Math.atan2(cur.y - rotateState.current.center.y, cur.x - rotateState.current.center.x) * (180 / Math.PI);
      const rotation = rotateState.current.initRotation + (angle - rotateState.current.startAngle);
      const edit2 = textEdits?.[selectedTextId] || {};
      directlyTransformText(
        previewRef,
        selectedTextId,
        selectedPanelId,
        edit2.newDx || 0,
        edit2.newDy || 0,
        rotation,
        rotateState.current.center.x,
        rotateState.current.center.y
      );
      rotateState.current.lastRotation = rotation;
      refreshBox();
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      if (rotateState.current && rotateState.current.lastRotation !== undefined) {
        onTextEditMulti(selectedTextId, {
          newRotation: Math.round(rotateState.current.lastRotation * 10) / 10,
        });
      }
      cleanupPreviewTransform(previewRef);
      rotateState.current = null;
      refreshBox();
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }, [onTextEditMulti, previewRef, refreshBox, selectedPanelId, selectedTextId, textEdits, textNodes]);

  if (!box) return null;

  const pad = 4;
  const handleSize = 11;

  return (
    <div style={{ position:"absolute", inset:0, pointerEvents:"none", zIndex:8 }}>
      <div
        data-panel-text-selection="box"
        style={{
          position:"absolute",
          left:box.x - pad,
          top:box.y - pad,
          width:box.width + pad * 2,
          height:box.height + pad * 2,
          border:`1px dashed ${ACCENT}`,
          cursor:"move",
          pointerEvents:"all",
        }}
        onMouseDown={handleDragStart}
      />
      <div
        data-panel-text-selection="line"
        style={{
          position:"absolute",
          left:box.x + box.width / 2,
          top:box.y - 28,
          width:1,
          height:24,
          background:ACCENT,
        }}
      />
      <div
        data-panel-text-selection="handle"
        style={{
          position:"absolute",
          left:box.x + box.width / 2 - handleSize / 2,
          top:box.y - 34,
          width:handleSize,
          height:handleSize,
          borderRadius:"50%",
          background:ACCENT,
          border:"1.5px solid #ffffff",
          cursor:"grab",
          pointerEvents:"all",
        }}
        onMouseDown={handleRotateStart}
      />
    </div>
  );
}
