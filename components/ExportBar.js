// components/ExportBar.js
// Export the themed SVG as SVG or PNG (client-side, no server needed).

import { useCallback, useState, useEffect } from "react";

const ACCENT = "#6C63FF";
const BORDER = "#2A2A36";
const MUTED  = "#888899";
const TEXT   = "#E8E8F0";
const GREEN  = "#1A9641";

// Inject spin keyframes once
if (typeof document !== 'undefined') {
  const styleId = 'export-bar-spin';
  if (!document.getElementById(styleId)) {
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent = `@keyframes export-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`;
    document.head.appendChild(style);
  }
}

export default function ExportBar({
  svgText,
  fileName,
  onDownloadProject,
  canDownloadProject = false,
  exportIsClean = true,
  exportDiagnostics = null,
}) {
  const [pngScale,   setPngScale]   = useState(3);
  const [exporting,  setExporting]  = useState(null);  // null | "png" | "done"

  const baseName = (fileName || "figure").replace(/\.svg$/i, "");

  // ── SVG download ──────────────────────────────────────────────────────────
  const downloadSVG = useCallback(() => {
    if (!svgText) return;
    const blob = new Blob([svgText], { type:"image/svg+xml" });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement("a");
    a.href     = url;
    a.download = `${baseName}_themed.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }, [svgText, baseName]);

  // ── PNG download (via canvas) ─────────────────────────────────────────────
  const downloadPNG = useCallback(async () => {
    if (!svgText) return;
    setExporting("png");

    try {
      // Parse SVG to get natural dimensions
      const parser = new DOMParser();
      const doc    = parser.parseFromString(svgText, "image/svg+xml");
      const root   = doc.querySelector("svg");
      let   w      = parseFloat(root?.getAttribute("width"))  || 800;
      let   h      = parseFloat(root?.getAttribute("height")) || 600;

      // Handle viewBox-only SVGs
      if ((!root?.getAttribute("width") || !root?.getAttribute("height"))) {
        const vb = (root?.getAttribute("viewBox") || "").split(/\s+/);
        if (vb.length === 4) { w = parseFloat(vb[2]); h = parseFloat(vb[3]); }
      }

      const canvas = document.createElement("canvas");
      canvas.width  = w * pngScale;
      canvas.height = h * pngScale;
      const ctx = canvas.getContext("2d");
      ctx.scale(pngScale, pngScale);

      // Draw SVG onto canvas via Image
      const blob  = new Blob([svgText], { type:"image/svg+xml;charset=utf-8" });
      const url   = URL.createObjectURL(blob);
      const img   = new Image();
      img.src     = url;

      await new Promise((resolve, reject) => {
        img.onload  = resolve;
        img.onerror = reject;
      });

      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);

      // Export as PNG
      canvas.toBlob(pngBlob => {
        const pngUrl = URL.createObjectURL(pngBlob);
        const a = document.createElement("a");
        a.href     = pngUrl;
        a.download = `${baseName}_themed_${pngScale}x.png`;
        a.click();
        URL.revokeObjectURL(pngUrl);
        setExporting("done");
        setTimeout(() => setExporting(null), 1500);
      }, "image/png");

    } catch (err) {
      console.error(err);
      alert("PNG export failed: " + err.message);
      setExporting(null);
    }
  }, [svgText, baseName, pngScale]);

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      {/* SVG */}
      <button onClick={downloadSVG} disabled={!svgText}
        style={{ ...btnStyle, background:`${ACCENT}22`, border:`1px solid ${ACCENT}55`,
          color: svgText ? ACCENT : MUTED }}>
        ↓ Download SVG
      </button>

      <button onClick={onDownloadProject} disabled={!canDownloadProject}
        style={{ ...btnStyle, background:"#1A1A24", border:`1px solid ${BORDER}`,
          color: canDownloadProject ? TEXT : MUTED }}>
        ↓ Export Project JSON
      </button>

      {/* PNG row */}
      <div style={{ display:"flex", gap:6, alignItems:"center" }}>
        <button onClick={downloadPNG} disabled={!svgText || exporting === "png"}
          style={{ ...btnStyle, flex:1, background:`${GREEN}22`, border:`1px solid ${GREEN}55`,
            color: svgText ? GREEN : MUTED }}>
          {exporting === "png" ? (
            <span style={{ display:"inline-flex", alignItems:"center", gap:6 }}>
              <span style={{ display:"inline-block", width:14, height:14, border:`2px solid ${GREEN}`,
                borderTopColor:"transparent", borderRadius:"50%",
                animation:"export-spin 0.8s linear infinite" }} />
              Exporting…
            </span>
          ) : exporting === "done" ? (
            <span style={{ color:GREEN }}>Done</span>
          ) : "↓ Download PNG"}
        </button>
        <div style={{ display:"flex", alignItems:"center", gap:4 }}>
          <span style={{ fontSize:10, color:MUTED }}>×</span>
          <select value={pngScale} onChange={e => setPngScale(Number(e.target.value))}
            style={{ padding:"4px 5px", background:"#1a1a22", border:`1px solid ${BORDER}`,
              borderRadius:6, color:TEXT, fontSize:11, cursor:"pointer", width:52 }}>
            {[1,2,3,4].map(s => <option key={s} value={s}>{s}× DPI</option>)}
          </select>
        </div>
      </div>

      <div style={{ fontSize:10, color:"#444", lineHeight:1.5 }}>
        PNG rendered at {pngScale}× native SVG resolution.
        For print, use SVG or set 3–4×.
      </div>

      {exportDiagnostics && (
        <div style={qualityGridStyle}>
          <div>
            <span style={qualityLabelStyle}>Size:</span>
            <span>{exportDiagnostics.width && exportDiagnostics.height
              ? `${Math.round(exportDiagnostics.width)} × ${Math.round(exportDiagnostics.height)}`
              : "Unknown"}</span>
          </div>
          <div>
            <span style={qualityLabelStyle}>Text:</span>
            <span>{exportDiagnostics.textElementCount} SVG text node{exportDiagnostics.textElementCount === 1 ? "" : "s"}</span>
          </div>
        </div>
      )}

      <div style={{
        fontSize:10,
        color: exportIsClean ? GREEN : "#E18727",
        lineHeight:1.5,
        border:`1px solid ${exportIsClean ? GREEN : "#E18727"}33`,
        background:`${exportIsClean ? GREEN : "#E18727"}12`,
        borderRadius:7,
        padding:"7px 8px",
      }}>
        {exportIsClean
          ? "Export is clean: editor handles, grids, and snap guides are omitted."
          : `Export warning: ${exportDiagnostics?.parseError || "editor-only marks were detected."}`}
      </div>
    </div>
  );
}

const btnStyle = {
  padding:"9px 14px",
  border:"1px solid",
  borderRadius:9,
  cursor:"pointer",
  fontSize:12,
  fontFamily:"'DM Mono', monospace",
  fontWeight:500,
  transition:"opacity 0.15s",
  textAlign:"center",
};

const qualityGridStyle = {
  display:"grid",
  gridTemplateColumns:"1fr",
  gap:5,
  fontSize:10,
  color:MUTED,
  lineHeight:1.4,
  border:`1px solid ${BORDER}`,
  background:"#111119",
  borderRadius:7,
  padding:"7px 8px",
};

const qualityLabelStyle = {
  display:"inline-block",
  minWidth:42,
  color:"#555566",
};
