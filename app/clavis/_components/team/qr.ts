import QRCode from "qrcode";

/** A QR code as one SVG path in module units (n × n), each row's dark runs as rectangles. Made at build time by the
    director's page (a server component), so nothing of `qrcode` reaches the browser: import it from nowhere else.
    Error correction M: these URLs make a version-3 code (29 × 29). */
export function qrPath(text: string) {
  const { size: n, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; ) {
      if (!data[y * n + x]) {
        x++;
        continue;
      }
      let run = 1;
      while (x + run < n && data[y * n + x + run]) run++;
      d += `M${x} ${y}h${run}v1h-${run}z`;
      x += run;
    }
  }
  return { d, n };
}

export type QR = ReturnType<typeof qrPath>;
