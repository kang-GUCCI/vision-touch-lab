function canvasContext(canvas, width, height) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const pixelsWide = Math.round(width * ratio);
  const pixelsHigh = Math.round(height * ratio);
  if (canvas.width !== pixelsWide || canvas.height !== pixelsHigh) {
    canvas.width = pixelsWide;
    canvas.height = pixelsHigh;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

function rounded(ctx, x, y, width, height, radius, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function segment(ctx, x, y, endX, endY, color, width = 1) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
  ctx.lineWidth = 1;
}

function metal(ctx, y, height) {
  const finish = ctx.createLinearGradient(0, y, 0, y + height);
  finish.addColorStop(0, "#687482");
  finish.addColorStop(0.11, "#39424e");
  finish.addColorStop(0.58, "#202631");
  finish.addColorStop(1, "#141820");
  return finish;
}

function hinge(ctx, x, y, radius) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 2 * Math.PI);
  ctx.fillStyle = metal(ctx, y - radius, radius * 2);
  ctx.fill();
  ctx.strokeStyle = "#74808c";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, radius * 0.48, 0, 2 * Math.PI);
  ctx.fillStyle = "#11161e";
  ctx.fill();
  segment(ctx, x - radius * 0.27, y, x + radius * 0.27, y, "#9dabb8", 1.5);
}

function drawFinger(ctx, side, gap, active) {
  ctx.save();
  ctx.scale(side, 1);
  const tip = 14 + gap * 1.35;
  ctx.beginPath();
  ctx.moveTo(145, 116);
  ctx.lineTo(188, 131);
  ctx.lineTo(tip + 36, 255);
  ctx.lineTo(tip + 28, 302);
  ctx.lineTo(tip + 10, 302);
  ctx.lineTo(tip + 3, 286);
  ctx.lineTo(tip + 14, 247);
  ctx.lineTo(139, 152);
  ctx.closePath();
  ctx.fillStyle = metal(ctx, 116, 186);
  ctx.fill();
  ctx.strokeStyle = "#637080";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.lineWidth = 1;
  segment(ctx, 179, 143, tip + 27, 246, "#74808e");
  rounded(ctx, tip - 14, 248, 16, 50, 4, "#131922", "#505a66");
  for (let y = 254; y < 297; y += 7) {
    segment(ctx, tip - 12, y, tip + 1, y, active ? "#94d8b2" : "#58616c");
  }
  hinge(ctx, 156, 125, 25);
  hinge(ctx, tip + 23, 255, 7);
  ctx.restore();
}

function drawObject(ctx, object, actualWidth, y, material) {
  const halfWidth = actualWidth * 1.35;
  const x = -halfWidth;
  const width = 2 * halfWidth;
  const height = 78;
  const fill = ctx.createLinearGradient(x, y, x + width, y + height);
  fill.addColorStop(0, object.color);
  fill.addColorStop(1, "#303544");

  ctx.save();
  ctx.shadowColor = object.color + "47";
  ctx.shadowBlur = 24;
  rounded(ctx, x, y, width, height, 8, fill, object.color);
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.roundRect(x + 4, y + 4, width - 8, height - 8, 5);
  ctx.save();
  ctx.clip();
  if (material === "foam") {
    for (let i = 0; i < 96; i++) {
      const dotX = x + ((i * 53) % 107) / 107 * width;
      const dotY = y + ((i * 37) % 73);
      ctx.beginPath();
      ctx.arc(dotX, dotY, (i % 3) * .44 + .5, 0, 2 * Math.PI);
      ctx.fillStyle = i % 2 ? "#683c3280" : "#ffe3c090";
      ctx.fill();
    }
  } else {
    for (let i = -3; i < 15; i++) {
      const step = material === "wood" ? 5 : 11;
      const lineY = y + i * step;
      const offset = material === "acrylic" ? -52 : i % 3 - 1;
      segment(ctx, x, lineY, x + width, lineY + offset, i % 3 ? "#060b1530" : "#ffffff45");
    }
  }
  ctx.restore();
  ctx.strokeStyle = "#fff4d53b";
  ctx.stroke();
  ctx.restore();
}

function renderGripper(canvas, state) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ctx = canvasContext(canvas, width, height);
  const scale = Math.min(width / 560, height / 400);
  ctx.translate(width / 2, (height - 400 * scale) / 2);
  ctx.scale(scale, scale);
  const { gap, lift, object, material, result } = state;
  const glow = ctx.createRadialGradient(0, 237, 14, 0, 228, 234);
  glow.addColorStop(0, "#60baa13a");
  glow.addColorStop(1, "#60baa100");
  ctx.fillStyle = glow;
  ctx.fillRect(-258, 20, 516, 400);

  ctx.setLineDash([5, 8]);
  segment(ctx, 0, 20, 0, 366, "#88ae9e63");
  segment(ctx, -219, 269, 219, 269, "#88ae9e3e");
  ctx.setLineDash([]);
  for (const x of [-236, 236]) {
    segment(ctx, x, 95, x, 323, "#546070");
    for (let y = 103; y <= 314; y += 13) {
      segment(ctx, x, y, x + Math.sign(-x) * (y % 2 ? 8 : 4), y, "#546070");
    }
  }
  ctx.fillStyle = "#100f14";
  ctx.beginPath();
  ctx.ellipse(0, 353, 162, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  segment(ctx, -184, 347, 184, 347, "#646375");
  segment(ctx, -108, 353, 108, 353, "#353943");

  ctx.save();
  ctx.translate(0, -lift);
  rounded(ctx, -32, -42, 64, 124, 7, metal(ctx, -20, 100), "#65707b");
  segment(ctx, -14, 5, -14, 72, "#838e99", 2);
  rounded(ctx, -204, 60, 408, 55, 12, metal(ctx, 60, 55), "#76808a");
  rounded(ctx, -187, 68, 374, 31, 5, "#151b23", "#444d57");
  rounded(ctx, -88, 70, 176, 28, 4, "#252b34", "#54575d");
  ctx.font = "12px ui-monospace, monospace";
  ctx.fillStyle = "#bceee0";
  ctx.textAlign = "center";
  ctx.fillText("DOUBLE SERVO", 0, 88);
  for (const x of [-165, 165]) hinge(ctx, x, 82, 7);
  drawFinger(ctx, -1, gap, result === "hold");
  drawFinger(ctx, 1, gap, result === "hold");
  ctx.restore();

  const slipProgress = result === "slip" ? clamp((lift - 6) / 12, 0, 1) : 0;
  const objectLift = result === "hold" ? lift : result === "slip" ? lift * (1 - slipProgress) : 0;
  const objectWidth = mix(Math.min(gap, object.width), object.width, slipProgress);
  drawObject(ctx, object, objectWidth, 269 - objectLift, material);
  ctx.font = "11px ui-monospace, monospace";
  ctx.fillStyle = "#888e9b";
  ctx.textAlign = "center";
  ctx.fillText("A", -236, 87);
  ctx.fillText("B", 236, 87);
  ctx.fillStyle = "#bedfd5";
  ctx.fillText("GAP  " + gap.toFixed(1), 0, 379);
}

function renderChart(canvas, history) {
  const { width, height } = canvas.getBoundingClientRect();
  if (width < 45 || height < 20) return;
  const ctx = canvasContext(canvas, width, height);
  const widthChart = width - 36;
  const heightChart = height - 20;
  const y = (value) => 10 + (1 - value) / 2 * heightChart;
  ctx.fillStyle = "#989ca9";
  ctx.font = "10px ui-monospace, monospace";
  for (const value of [1, 0, -1]) {
    ctx.fillText(value > 0 ? "+1" : String(value), 2, y(value) + 4);
    segment(ctx, 26, y(value), width - 6, y(value), "#303541");
  }
  for (const [key, color] of [["raw", "#7f8ca8"], ["ema", "#bceee0"]]) {
    ctx.beginPath();
    history.forEach((sample, index) => {
      const x = 26 + widthChart * index / 31;
      if (index === 0) ctx.moveTo(x, y(sample[key]));
      else ctx.lineTo(x, y(sample[key]));
    });
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}
