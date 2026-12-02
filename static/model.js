const OPEN_GAP = 102;
const FIXED_GAP = 43;
const SAMPLE_MS = 400;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const mix = (from, to, t) => from + (to - from) * t;
const ease = (t) => t * t * (3 - 2 * t);
const toward = (prior, current, alpha) => prior.map((value, i) => mix(value, current[i], alpha));
const normalize = (value) => (value + 1) / 2;

const MATERIALS = {
  foam: { name: "폼 블록", hint: "부드럽고 잘 눌리는 물체", values: [0.28, -0.74, 0.58], width: 53, load: 0.32, color: "#dc996b" },
  acrylic: { name: "아크릴", hint: "단단하고 잘 미끄러지는 물체", values: [-0.8, 0.82, -0.65], width: 48, load: 0.52, color: "#72a9db" },
  wood: { name: "나무 블록", hint: "결이 보이는 비교적 단단한 물체", values: [0.48, 0.56, 0.24], width: 55, load: 0.51, color: "#b69362" },
  rubber: { name: "고무 패드", hint: "잘 밀리지 않고 눌리는 물체", values: [-0.16, -0.24, 0.88], width: 42, load: 0.26, color: "#9ca4b5" },
};

const OUTCOMES = {
  hold: { title: "유지", text: "모형의 기준에서 물체를 안정적으로 잡았습니다." },
  slip: { title: "미끄러짐", text: "모형의 마찰과 눌림이 하중을 버티기에 부족했습니다." },
  squeeze: { title: "과도하게 눌림", text: "요청한 닫힘 위치가 이 물체의 가상 눌림 한계를 넘었습니다." },
  miss: { title: "접촉 없음", text: "손가락 사이 목표 간격이 물체 너비보다 큽니다." },
};

function planGrip(mode, signal) {
  if (mode === "fixed") {
    return { mode, target: FIXED_GAP, duration: 1120 };
  }
  const [roughness, hardness, friction] = signal.map(normalize);
  // Educational control rule. Each lever has a visible effect on angle or travel time.
  const target = clamp(44 + 11 * friction - 6 * (1 - hardness), 33, 66);
  const duration = 830 + 450 * (1 - hardness) + 250 * (1 - roughness);
  return { mode, target, duration };
}

function assessGrip(plan, object) {
  const hardness = normalize(object.values[1]);
  const friction = normalize(object.values[2]);
  const overlap = Math.max(0, object.width - plan.target);
  const compression = overlap * mix(0.86, 0.24, hardness);
  const support = overlap * mix(0.44, 1.08, hardness) * mix(0.18, 0.94, friction);
  const limit = object.width * mix(0.13, 0.05, hardness);
  const demand = object.load * 7;
  const result = overlap <= 0.05 ? "miss" : compression > limit ? "squeeze" : support < demand ? "slip" : "hold";
  return { result, gap: Math.max(plan.target, object.width) - compression, compression, limit, support, demand };
}

function servoAngles(gap) {
  const progress = clamp((OPEN_GAP - gap) / (OPEN_GAP - 33), 0, 1);
  return [38 + progress * 47, 142 - progress * 47];
}

function videoSignals(pixels, width) {
  const count = pixels.length / 4;
  if (count === 0) return [0, 0, 0];
  const luma = new Float32Array(count);
  let total = 0;
  let sumSquares = 0;
  let edges = 0;
  let neighbors = 0;
  for (let i = 0; i < count; i++) {
    const offset = 4 * i;
    const value = 0.2126 * pixels[offset] + 0.7152 * pixels[offset + 1] + 0.0722 * pixels[offset + 2];
    luma[i] = value;
    total += value;
    sumSquares += value * value;
    if (i % width !== 0) {
      edges += Math.abs(value - luma[i - 1]);
      neighbors++;
    }
    if (i >= width) {
      edges += Math.abs(value - luma[i - width]);
      neighbors++;
    }
  }
  const mean = total / count;
  const deviation = Math.sqrt(Math.max(0, sumSquares / count - mean ** 2));
  return [mean / 255, deviation / 127.5, neighbors ? edges / neighbors / 255 : 0];
}

if (typeof module !== "undefined") {
  module.exports = { MATERIALS, planGrip, assessGrip, servoAngles, videoSignals, toward, ease };
}
