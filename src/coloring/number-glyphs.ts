const GLYPH_WIDTH = 3;
const GLYPH_HEIGHT = 5;
const GLYPH_GAP = 1;
const ATLAS_GAP = 1;

const ROOMY_CELL_RATIO = 2;
const CROWDED_CELL_RATIO = 1;
const CROWDED_ALPHA = 0.15;

const DIGIT_GLYPHS = Object.freeze([
  Object.freeze(["111", "101", "101", "101", "111"]),
  Object.freeze(["010", "110", "010", "010", "111"]),
  Object.freeze(["111", "001", "111", "100", "111"]),
  Object.freeze(["111", "001", "111", "001", "111"]),
  Object.freeze(["101", "101", "111", "001", "001"]),
  Object.freeze(["111", "100", "111", "001", "111"]),
  Object.freeze(["111", "100", "111", "101", "111"]),
  Object.freeze(["111", "001", "001", "001", "001"]),
  Object.freeze(["111", "101", "111", "101", "111"]),
  Object.freeze(["111", "101", "111", "001", "111"]),
]);

interface NumberGlyphSprite {
  height: number;
  selectedY: number;
  unselectedY: number;
  width: number;
  x: number;
}

interface NumberGlyphAtlas {
  canvas: HTMLCanvasElement;
  sprites: readonly NumberGlyphSprite[];
}

interface NumberGlyphColors {
  selected: string;
  unselected: string;
}

export function createNumberGlyphAtlas(labelCount: number, colors: NumberGlyphColors): NumberGlyphAtlas {
  const labels = Array.from({ length: labelCount }, (_, index) => String(index + 1));
  const widths = labels.map(getLabelWidth);
  const canvas = document.createElement("canvas");
  canvas.width = widths.reduce((width, labelWidth) => width + labelWidth + ATLAS_GAP, ATLAS_GAP);
  canvas.height = GLYPH_HEIGHT * 2 + ATLAS_GAP * 3;

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Canvas 2D is not available in this browser.");
  }

  context.imageSmoothingEnabled = false;
  const unselectedY = ATLAS_GAP;
  const selectedY = GLYPH_HEIGHT + ATLAS_GAP * 2;
  const sprites: NumberGlyphSprite[] = [];
  let x = ATLAS_GAP;

  for (let index = 0; index < labels.length; index += 1) {
    const label = labels[index];
    const width = widths[index];
    drawLabel(context, { color: colors.unselected, label, x, y: unselectedY });
    drawLabel(context, { color: colors.selected, label, x, y: selectedY });
    sprites.push({ height: GLYPH_HEIGHT, selectedY, unselectedY, width, x });
    x += width + ATLAS_GAP;
  }

  return { canvas, sprites };
}

// Whole-pixel steps, never below 1: an unsmoothed fractional downscale drops glyph rows entirely.
export function numberGlyphScale(cellSize: number, spriteWidth: number, spriteHeight: number) {
  return Math.max(1, Math.floor(Math.min((cellSize * 0.5) / spriteWidth, (cellSize * 0.44) / spriteHeight)));
}

export function numberGlyphAlpha(cellSize: number, spriteWidth: number, spriteHeight: number) {
  const cellRatio = cellSize / Math.max(spriteWidth, spriteHeight);
  const room = (cellRatio - CROWDED_CELL_RATIO) / (ROOMY_CELL_RATIO - CROWDED_CELL_RATIO);

  return CROWDED_ALPHA + (1 - CROWDED_ALPHA) * Math.min(1, Math.max(0, room));
}

function getLabelWidth(label: string) {
  return label.length * GLYPH_WIDTH + (label.length - 1) * GLYPH_GAP;
}

interface DrawLabelOptions {
  color: string;
  label: string;
  x: number;
  y: number;
}

function drawLabel(context: CanvasRenderingContext2D, { color, label, x, y }: DrawLabelOptions) {
  context.fillStyle = color;
  for (let characterIndex = 0; characterIndex < label.length; characterIndex += 1) {
    const glyph = DIGIT_GLYPHS[Number(label[characterIndex])];
    const glyphX = x + characterIndex * (GLYPH_WIDTH + GLYPH_GAP);
    for (let row = 0; row < GLYPH_HEIGHT; row += 1) {
      const rowPixels = glyph[row];
      for (let column = 0; column < GLYPH_WIDTH; column += 1) {
        if (rowPixels[column] === "1") {
          context.fillRect(glyphX + column, y + row, 1, 1);
        }
      }
    }
  }
}
