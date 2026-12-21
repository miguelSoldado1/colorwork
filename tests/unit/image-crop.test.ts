import { describe, expect, it } from "vitest";
import {
  constrainImageCrop,
  DEFAULT_IMAGE_CROP,
  fitCropFrame,
  getImageCropRect,
  moveImageCrop,
  snapImageCropCenter,
  zoomImageCrop,
} from "@/image-import/image-crop";

describe("image crop geometry", () => {
  it("centers the largest crop matching the output ratio", () => {
    expect(getImageCropRect(DEFAULT_IMAGE_CROP, { height: 500, width: 1000 }, { height: 100, width: 100 })).toEqual({
      height: 500,
      width: 500,
      x: 250,
      y: 0,
    });
    expect(getImageCropRect(DEFAULT_IMAGE_CROP, { height: 1000, width: 500 }, { height: 100, width: 100 })).toEqual({
      height: 500,
      width: 500,
      x: 0,
      y: 250,
    });
  });

  it("clamps zoom and position inside the source image", () => {
    expect(
      constrainImageCrop(
        { centerX: 2, centerY: -1, zoom: 10 },
        { height: 500, width: 1000 },
        { height: 100, width: 100 }
      )
    ).toEqual({ centerX: 0.9375, centerY: 0.125, zoom: 4 });
  });

  it("moves by fractions of the current selected area", () => {
    expect(
      moveImageCrop({
        crop: { centerX: 0.5, centerY: 0.5, zoom: 2 },
        movement: { x: 0.5, y: -0.25 },
        output: { height: 100, width: 100 },
        source: { height: 500, width: 1000 },
      })
    ).toEqual({ centerX: 0.625, centerY: 0.375, zoom: 2 });
  });

  it("keeps the selected source point still while zooming", () => {
    const source = { height: 500, width: 1000 };
    const output = { height: 100, width: 100 };
    const crop = DEFAULT_IMAGE_CROP;
    const before = getImageCropRect(crop, source, output);
    const zoomed = zoomImageCrop({ anchor: { x: 0, y: 0 }, crop, output, source, zoom: 2 });
    const after = getImageCropRect(zoomed, source, output);

    expect({ x: after.x, y: after.y }).toEqual({ x: before.x, y: before.y });
    expect(after).toEqual({ height: 250, width: 250, x: 250, y: 0 });
  });

  it("snaps each axis to the image center only within the tolerance", () => {
    expect(
      snapImageCropCenter({
        crop: { centerX: 0.504, centerY: 0.52, zoom: 2 },
        output: { height: 100, width: 100 },
        source: { height: 500, width: 1000 },
        tolerance: 0.02,
      })
    ).toEqual({ crop: { centerX: 0.5, centerY: 0.52, zoom: 2 }, snapped: { x: true, y: false } });
  });

  it("does not report a snap on an axis the crop already fills", () => {
    expect(
      snapImageCropCenter({
        crop: DEFAULT_IMAGE_CROP,
        output: { height: 100, width: 100 },
        source: { height: 500, width: 1000 },
        tolerance: 0.02,
      }).snapped
    ).toEqual({ x: true, y: false });
  });

  it("fits wide and tall output frames without changing their ratio", () => {
    expect(fitCropFrame({ height: 100, width: 200 }, { height: 300, width: 300 })).toEqual({
      height: 150,
      width: 300,
    });
    expect(fitCropFrame({ height: 200, width: 100 }, { height: 300, width: 300 })).toEqual({
      height: 300,
      width: 150,
    });
  });
});
