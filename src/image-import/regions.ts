export function countSingleCells(pixels: Uint8Array, width: number, height: number) {
  let singleCells = 0;

  for (let index = 0; index < pixels.length; index += 1) {
    const x = index % width;
    const color = pixels[index];
    const joined =
      (x > 0 && pixels[index - 1] === color) ||
      (x < width - 1 && pixels[index + 1] === color) ||
      (index >= width && pixels[index - width] === color) ||
      (index < width * (height - 1) && pixels[index + width] === color);
    if (!joined) {
      singleCells += 1;
    }
  }

  return singleCells;
}
