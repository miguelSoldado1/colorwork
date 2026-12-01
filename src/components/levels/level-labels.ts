import type { LevelDescription } from "@/levels/describe-level";

export function describeLevelState({ completedColors, finished, puzzle, started }: LevelDescription) {
  if (finished) {
    return "Every cell painted.";
  }

  const colorWord = puzzle.palette.length === 1 ? "color" : "colors";
  if (!started) {
    return `${puzzle.palette.length} ${colorWord}, none started.`;
  }

  return `${completedColors} of ${puzzle.palette.length} ${colorWord} finished.`;
}

export function paintActionLabel({ finished, started }: LevelDescription) {
  // Opening a finished artwork restores the finished board, so the label cannot promise a repaint.
  if (finished) {
    return "Open the finished board";
  }

  return started ? "Keep painting" : "Start painting";
}
