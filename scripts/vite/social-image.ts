import { crc32, deflateSync } from "node:zlib";

export const SOCIAL_IMAGE_WIDTH = 1200;
export const SOCIAL_IMAGE_HEIGHT = 630;
const MARGIN = 48;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const INDEXED_COLOR = 3;

export interface SocialImageArtwork {
  height: number;
  palette: readonly string[];
  targetPixels: Uint8Array;
  width: number;
}

export function renderSocialImage({ height, palette, targetPixels, width }: SocialImageArtwork) {
  const scale = Math.max(
    1,
    Math.floor(Math.min((SOCIAL_IMAGE_WIDTH - MARGIN * 2) / width, (SOCIAL_IMAGE_HEIGHT - MARGIN * 2) / height))
  );
  const left = Math.floor((SOCIAL_IMAGE_WIDTH - width * scale) / 2);
  const top = Math.floor((SOCIAL_IMAGE_HEIGHT - height * scale) / 2);
  const rowLength = SOCIAL_IMAGE_WIDTH + 1;
  const rows = Buffer.alloc(rowLength * SOCIAL_IMAGE_HEIGHT);

  for (let y = 0; y < height * scale; y += 1) {
    const rowStart = (top + y) * rowLength + 1 + left;
    const sourceRow = Math.floor(y / scale) * width;
    for (let x = 0; x < width * scale; x += 1) {
      rows[rowStart + x] = targetPixels[sourceRow + Math.floor(x / scale)];
    }
  }

  const header = Buffer.alloc(13);
  header.writeUInt32BE(SOCIAL_IMAGE_WIDTH, 0);
  header.writeUInt32BE(SOCIAL_IMAGE_HEIGHT, 4);
  header.set([8, INDEXED_COLOR], 8);

  return Buffer.concat([
    PNG_SIGNATURE,
    chunk("IHDR", header),
    chunk("PLTE", Buffer.from(palette.flatMap(hexToRgb))),
    chunk("IDAT", deflateSync(rows, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function chunk(type: string, data: Buffer) {
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const framed = Buffer.alloc(typeAndData.length + 8);
  framed.writeUInt32BE(data.length, 0);
  typeAndData.copy(framed, 4);
  framed.writeUInt32BE(crc32(typeAndData), framed.length - 4);
  return framed;
}

function hexToRgb(color: string) {
  return [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
}
