import type { PuzzleDefinition } from "./types";

const puzzleSignatures = new WeakMap<PuzzleDefinition, string>();

export function createPuzzleSignature(puzzle: PuzzleDefinition) {
  const cached = puzzleSignatures.get(puzzle);
  if (cached) {
    return cached;
  }

  const HASH_MODULUS = 4_294_967_291;
  let hash = 17;

  function mix(value: number) {
    hash = (hash * 31 + value) % HASH_MODULUS;
  }

  mix(puzzle.width);
  mix(puzzle.height);
  for (const color of puzzle.palette) {
    for (let index = 0; index < color.length; index += 1) {
      mix(color.charCodeAt(index));
    }
    mix(0);
  }
  for (const colorIndex of puzzle.targetPixels) {
    mix(colorIndex);
  }

  const signature = `${puzzle.width}x${puzzle.height}:${puzzle.palette.length}:${hash.toString(36)}`;
  puzzleSignatures.set(puzzle, signature);
  return signature;
}
