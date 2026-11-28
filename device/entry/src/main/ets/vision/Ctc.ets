// Greedy CTC decoding of a PP-OCR recognizer's output: per time step the most likely class; repeats collapse, the
// blank (class 0) separates characters and is dropped. Class i (1..dict.length) is dict[i - 1]; the class after
// the dictionary is a space.

export interface Decoded {
  text: string;
  // Mean probability of the kept characters (Paddle's line confidence). An unsure read is dropped (TextRecognizer);
  // a confident read can still be wrong, so it never decides whether a value may be typed.
  confidence: number;
}

// probs: steps x classes values, row-major.
export function ctcDecode(probs: Float32Array, steps: number, classes: number, dict: string[]): Decoded {
  let text = '';
  let sum = 0;
  let kept = 0;
  let prev = -1;
  for (let t = 0; t < steps; t++) {
    const row = t * classes;
    let best = 0;
    let bestP = probs[row];
    for (let c = 1; c < classes; c++) {
      if (probs[row + c] > bestP) {
        best = c;
        bestP = probs[row + c];
      }
    }
    if (best !== 0 && best !== prev) {
      text += best <= dict.length ? dict[best - 1] : ' ';
      sum += bestP;
      kept++;
    }
    prev = best;
  }
  const d: Decoded = { text: text, confidence: kept > 0 ? sum / kept : 0 };
  return d;
}
