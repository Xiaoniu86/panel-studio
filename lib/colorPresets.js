// lib/colorPresets.js
// Curated scientific palettes. Journal palettes are adapted from ggsci.

export const PRESET_CATEGORIES = [
  {
    label: "Colorblind-safe",
    description: "Recommended for categorical groups in papers.",
    palettes: [
      {
        label: "Okabe-Ito",
        type: "categorical",
        note: "High-confidence default for 2-8 categories.",
        colors: ["#0072B2", "#D55E00", "#009E73", "#CC79A7", "#E69F00", "#56B4E9", "#F0E442", "#000000"],
      },
      {
        label: "Tol Bright",
        type: "categorical",
        note: "Balanced bright colors for clear group separation.",
        colors: ["#4477AA", "#EE6677", "#228833", "#CCBB44", "#66CCEE", "#AA3377", "#BBBBBB"],
      },
      {
        label: "Tol Muted",
        type: "categorical",
        note: "Softer, publication-friendly categorical palette.",
        colors: ["#332288", "#88CCEE", "#44AA99", "#117733", "#999933", "#DDCC77", "#CC6677", "#882255", "#AA4499", "#DDDDDD"],
      },
      {
        label: "ColorBrewer Set2",
        type: "categorical",
        note: "Gentle colorblind-aware palette for grouped bars or boxes.",
        colors: ["#66C2A5", "#FC8D62", "#8DA0CB", "#E78AC3", "#A6D854", "#FFD92F", "#E5C494", "#B3B3B3"],
      },
      {
        label: "ColorBrewer Dark2",
        type: "categorical",
        note: "Stronger contrast for lines and points.",
        colors: ["#1B9E77", "#D95F02", "#7570B3", "#E7298A", "#66A61E", "#E6AB02", "#A6761D", "#666666"],
      },
    ],
  },
  {
    label: "Sequential",
    description: "Single-hue light-to-dark scales for ordered values.",
    palettes: [
      {
        label: "Purple 6",
        type: "sequential",
        note: "Single-color ordered scale; matches the Panel Studio accent.",
        colors: ["#F2F0FF", "#D9D2FF", "#B8A8FF", "#9278F2", "#6C63FF", "#3F2E9E"],
      },
      {
        label: "Blue 6",
        type: "sequential",
        note: "Clean ordered scale for continuous or ranked values.",
        colors: ["#EFF6FF", "#BFDBFE", "#93C5FD", "#60A5FA", "#2563EB", "#1E3A8A"],
      },
      {
        label: "Teal 6",
        type: "sequential",
        note: "Cool ordered scale with strong dark endpoint.",
        colors: ["#ECFEFF", "#A5F3FC", "#67E8F9", "#22D3EE", "#0891B2", "#164E63"],
      },
      {
        label: "Green 6",
        type: "sequential",
        note: "Good for enrichment, abundance, or positive response.",
        colors: ["#F0FDF4", "#BBF7D0", "#86EFAC", "#22C55E", "#15803D", "#14532D"],
      },
      {
        label: "Gray 6",
        type: "sequential",
        note: "Neutral ordered scale for grayscale-safe figures.",
        colors: ["#F8FAFC", "#E2E8F0", "#CBD5E1", "#94A3B8", "#475569", "#0F172A"],
      },
      {
        label: "Red 6",
        type: "sequential",
        note: "Ordered scale for intensity, depletion, or risk-like values.",
        colors: ["#FEF2F2", "#FECACA", "#FCA5A5", "#F87171", "#DC2626", "#7F1D1D"],
      },
    ],
  },
  {
    label: "Journal",
    description: "Journal-style categorical palettes.",
    palettes: [
      {
        label: "NPG (Nature)",
        type: "journal",
        note: "Saturated Nature-style categorical colors.",
        colors: ["#E64B35", "#4DBBD5", "#00A087", "#3C5488", "#F39B7F", "#8491B4", "#91D1C2", "#DC0000", "#7E6148", "#B09C85"],
      },
      {
        label: "AAAS (Science)",
        type: "journal",
        note: "High-contrast Science-style palette.",
        colors: ["#3B4992", "#EE0000", "#008B45", "#631879", "#008280", "#BB0021", "#5F559B", "#A20056", "#808180", "#1B1919"],
      },
      {
        label: "Lancet",
        type: "journal",
        note: "Strong blue-red-green medical journal style.",
        colors: ["#00468B", "#ED0000", "#42B540", "#0099B4", "#925E9F", "#FDAF91", "#AD002A", "#ADB6B6", "#1B1919"],
      },
      {
        label: "JAMA",
        type: "journal",
        note: "Muted clinical palette with restrained contrast.",
        colors: ["#374E55", "#DF8F44", "#00A1D5", "#B24745", "#79AF97", "#6A6599", "#80796B"],
      },
      {
        label: "NEJM",
        type: "journal",
        note: "Warm clinical palette for a small number of groups.",
        colors: ["#BC3C29", "#0072B5", "#E18727", "#20854E", "#7876B1", "#6F99AD", "#FFDC91", "#EE4C97"],
      },
      {
        label: "BMJ",
        type: "journal",
        note: "Mixed clinical palette with many category slots.",
        colors: ["#2A6EBB", "#F0AB00", "#C50084", "#7D5CC6", "#E37222", "#69BE28", "#00B2A9", "#CD202C", "#747678"],
      },
    ],
  },
  {
    label: "General",
    description: "Useful defaults when no journal or accessibility target is required.",
    palettes: [
      {
        label: "Publication",
        type: "categorical",
        note: "Compact six-color set for common paper figures.",
        colors: ["#2C7BB6", "#D7191C", "#1A9641", "#FDAE61", "#756BB1", "#636363"],
      },
      {
        label: "D3 Category10",
        type: "categorical",
        note: "Familiar web/chart default for many groups.",
        colors: ["#1F77B4", "#FF7F0E", "#2CA02C", "#D62728", "#9467BD", "#8C564B", "#E377C2", "#7F7F7F", "#BCBD22", "#17BECF"],
      },
      {
        label: "Observable",
        type: "categorical",
        note: "Modern categorical palette with good contrast.",
        colors: ["#4269D0", "#EFB118", "#FF725C", "#6CC5B0", "#3CA951", "#FF8AB7", "#A463F2", "#97BBF5", "#9C6B4E", "#9498A0"],
      },
      {
        label: "Pastel",
        type: "categorical",
        note: "Soft colors for low-density supporting panels.",
        colors: ["#AEC6CF", "#FFB347", "#B5EAD7", "#FF9AA2", "#C7CEEA", "#FFDAC1"],
      },
      {
        label: "Grayscale",
        type: "sequential",
        note: "Simple grayscale for print checks and neutral variants.",
        colors: ["#111111", "#444444", "#777777", "#AAAAAA", "#CCCCCC", "#EEEEEE"],
      },
    ],
  },
];
