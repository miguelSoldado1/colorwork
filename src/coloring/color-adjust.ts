import { fromOklab, type Oklab, toOklab } from "./oklab";

interface ColorAdjustment {
  contrast: number;
  data: Uint8ClampedArray;
  saturation: number;
}

export function adjustColors({ contrast, data, saturation }: ColorAdjustment) {
  const labs: Oklab[] = [];
  let lightnessTotal = 0;
  for (let offset = 0; offset < data.length; offset += 4) {
    const lab = toOklab(data[offset], data[offset + 1], data[offset + 2]);
    labs.push(lab);
    lightnessTotal += lab[0];
  }

  const pivot = lightnessTotal / labs.length;
  const adjusted = new Uint8ClampedArray(data.length);
  labs.forEach(([lightness, a, b], index) => {
    const { blue, green, red } = fromOklab([pivot + (lightness - pivot) * contrast, a * saturation, b * saturation]);
    adjusted.set([red, green, blue, 255], index * 4);
  });

  return adjusted;
}
