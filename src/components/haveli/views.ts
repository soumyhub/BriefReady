import type { FieldKey } from "@/lib/review/types";

/** Everything measured from our 3D scene, in the pixels of each picture. */
type Point2 = [x: number, y: number];
export type View = {
  w: number; h: number;
  /** Middle of each window, and the middle of its label below. */
  windows: { key: FieldKey; x: number; y: number; label: Point2 }[];
  /** Empty flag poles: top, bottom and tip of the cloth. */
  flags: [Point2, Point2, Point2][];
  /** The row of oil lamps. */
  lamp?: (i: number) => Point2;
  lamps: number;
  /** Open sky, where stars can twinkle: left, top, right, bottom. */
  sky: [number, number, number, number];
  /** The camel walks from `from` to `to` with its feet on `y`. It goes out of sight at `hide`, behind the palace. */
  camel?: { y: number; size: number; from: number; to: number; hide: number; start: number };
};

export const VIEWS = {
  home: {
    w: 1440, h: 900,
    windows: [
      { key: "pages", x: 927, y: 338, label: [925, 444] }, { key: "style", x: 1086, y: 350, label: [1082, 452] }, { key: "deadline", x: 1229, y: 364, label: [1224, 461] },
      { key: "budget", x: 856, y: 636, label: [856, 748] }, { key: "content", x: 1040, y: 634, label: [1034, 740] }, { key: "features", x: 1197, y: 630, label: [1192, 733] }, { key: "done", x: 1336, y: 626, label: [1332, 726] },
    ],
    flags: [[[770, 323], [770, 341], [823, 333]], [[1323, 375], [1323, 390], [1363, 384]], [[874, 53], [874, 74], [932, 67]], [[1175, 111], [1175, 129], [1226, 123]]],
    lamp: (i) => [688 + 42.4 * i - 0.44 * i * i, 818 - 2.1 * i], lamps: 24,
    sky: [40, 20, 700, 330],
    camel: { y: 762, size: 196, from: -200, to: 660, hide: 640, start: 0.3 },
  },
  palace: {
    w: 1440, h: 900,
    windows: [
      { key: "pages", x: 865, y: 340, label: [865, 462] }, { key: "style", x: 1026, y: 340, label: [1026, 461] }, { key: "deadline", x: 1179, y: 340, label: [1179, 460] },
      { key: "budget", x: 788, y: 640, label: [788, 764] }, { key: "content", x: 960, y: 634, label: [960, 756] }, { key: "features", x: 1123, y: 628, label: [1123, 747] }, { key: "done", x: 1278, y: 622, label: [1278, 739] },
    ],
    flags: [[[726, 350], [726, 367], [771, 358]], [[1302, 358], [1302, 373], [1345, 365]], [[841, 47], [841, 68], [896, 56]], [[1162, 67], [1162, 86], [1215, 76]]],
    lamp: (i) => [633 + 37 * i - 0.2 * i * i, 823 - 1.9 * i], lamps: 26,
    sky: [40, 20, 720, 260],
  },
  phone: {
    w: 390, h: 900, windows: [],
    flags: [[[80, 554], [79, 564], [108, 559]], [[328, 569], [328, 578], [354, 573]], [[129, 400], [129, 412], [162, 406]], [[256, 415], [256, 426], [287, 420]]],
    lamps: 0, sky: [10, 20, 380, 380],
    camel: { y: 886, size: 150, from: -160, to: 400, hide: 400, start: 0.25 },
  },
  /** The quiet evening behind every other page. */
  far: {
    w: 1440, h: 900, windows: [], flags: [], lamps: 0, sky: [40, 20, 1400, 400],
    camel: { y: 846, size: 150, from: -160, to: 990, hide: 978, start: 0.42 },
  },
  /** The same evening without the camel, for pages with a lot to read. */
  quiet: { w: 1440, h: 900, windows: [], flags: [], lamps: 0, sky: [40, 20, 1400, 400] },
} satisfies Record<string, View>;
export type ViewName = keyof typeof VIEWS;
