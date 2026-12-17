// Minimal Code 128 encoder for printing IMEI barcodes. Digit pairs use code set C
// (half the width of set B, so the bars stay wide enough for 62 mm labels); any
// leftover or non-digit character uses set B.

// Bar/space widths for symbol values 0–106 (106 = stop, which has 7 elements).
const PATTERNS = [
  "212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213",
  "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132",
  "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211",
  "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313",
  "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331",
  "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111",
  "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214",
  "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111",
  "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141",
  "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141",
  "114131", "311141", "411131", "211412", "211214", "211232", "2331112",
];

const START_B = 104;
const START_C = 105;
const CODE_B = 100;
const CODE_C = 99;
const STOP = 106;

/** Symbol values (start, data, checksum, stop) for printable ASCII text. */
export function code128Values(text: string): number[] {
  const values: number[] = [];
  const isDigits = (s: string) => /^\d+$/.test(s);
  let i = 0;
  let set: "B" | "C" = text.length >= 2 && isDigits(text.slice(0, 2)) ? "C" : "B";
  values.push(set === "C" ? START_C : START_B);
  while (i < text.length) {
    const pair = text.slice(i, i + 2);
    if (pair.length === 2 && isDigits(pair)) {
      if (set !== "C") {
        values.push(CODE_C);
        set = "C";
      }
      values.push(Number(pair));
      i += 2;
    } else {
      if (set !== "B") {
        values.push(CODE_B);
        set = "B";
      }
      const code = text.charCodeAt(i);
      if (code < 32 || code > 127) throw new Error("Code 128 B supports printable ASCII only");
      values.push(code - 32);
      i += 1;
    }
  }
  const check = values.reduce((sum, v, idx) => sum + v * (idx === 0 ? 1 : idx), 0) % 103;
  values.push(check, STOP);
  return values;
}

/** Bars as [x, width] in modules, plus the total width (10-module quiet zones). */
export function code128Bars(text: string) {
  const bars: [number, number][] = [];
  let x = 10;
  for (const value of code128Values(text)) {
    const widths = PATTERNS[value];
    for (let k = 0; k < widths.length; k++) {
      const w = Number(widths[k]);
      if (k % 2 === 0) bars.push([x, w]);
      x += w;
    }
  }
  return { bars, width: x + 10 };
}

export { PATTERNS as CODE128_PATTERNS };
