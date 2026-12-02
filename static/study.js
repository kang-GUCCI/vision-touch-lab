const STUDY_PRESETS = {
  balance: { material: "foam", width: 0, load: 100, error: 0 },
  narrow: { material: "rubber", width: -3, load: 100, error: 0 },
  slippery: { material: "acrylic", width: 1, load: 130, error: 20 },
};

function testPolicies(material, offset, loadPercent, errorPercent) {
  const base = MATERIALS[material];
  const perturbations = [[-.9, .8, -.5], [.7, -.4, .9], [.3, .6, -.75], [-.2, -.7, .4]];
  const cases = [];
  for (let delta = -8; delta <= 8; delta += 2) {
    const width = base.width + offset + delta;
    for (const perturbation of perturbations) {
      const reading = base.values.map((value, i) => clamp(value + errorPercent / 100 * perturbation[i], -1, 1));
      const object = { ...base, width, load: base.load * loadPercent / 100 };
      const fixed = assessGrip(planGrip("fixed", reading), object).result;
      const adaptive = assessGrip(planGrip("adaptive", reading), object).result;
      cases.push({ width, load: object.load, reading, fixed, adaptive });
    }
  }
  return cases;
}

function mountStudy(root) {
  const find = (selector) => root.querySelector(selector);
  const controls = ["width", "load", "error"].map((name) => find("#study-" + name));
  const material = find("#study-material");
  const switchers = [...root.querySelectorAll("[data-study]")];
  const track = find("#study-width-plot");
  const readouts = find("#study-results");
  const caseTable = find("#study-matrix");
  const summary = find("#study-summary");
  const failure = find("#study-units");
  const names = { fixed: "고정 각도", adaptive: "물성 기반" };
  let cases = [];

  for (const [key, value] of Object.entries(MATERIALS)) material.add(new Option(value.name, key));
  function summarize(key) {
    const totals = { hold: 0, slip: 0, squeeze: 0, miss: 0 };
    for (const sample of cases) totals[sample[key]]++;
    return totals;
  }

  function drawResults() {
    const [offset, load, error] = controls.map((control) => Number(control.value));
    for (const [i, units] of ["", "%", "%"].entries()) {
      controls[i].nextElementSibling.textContent = controls[i].value + units;
    }
    cases = testPolicies(material.value, offset, load, error);
    const fixed = summarize("fixed");
    const adaptive = summarize("adaptive");
    const adaptiveOnly = cases.filter((sample) => sample.adaptive === "hold" && sample.fixed !== "hold").length;
    const fixedOnly = cases.filter((sample) => sample.fixed === "hold" && sample.adaptive !== "hold").length;
    summary.textContent = adaptiveOnly === fixedOnly
      ? "이 조건에서는 두 방식의 유지 횟수가 같아요. 폭별 그래프에서 성공한 구간을 비교해 보세요."
      : (adaptiveOnly > fixedOnly ? names.adaptive : names.fixed) + " 방식이 이 조건에서 " + Math.abs(adaptiveOnly - fixedOnly) + "회 더 유지했어요.";
    failure.textContent = "물성 기반만 유지 " + adaptiveOnly + "회 · 고정 각도만 유지 " + fixedOnly + "회";
    for (const [key, results] of [["fixed", fixed], ["adaptive", adaptive]]) {
      const card = readouts.querySelector("[data-results='" + key + "']");
      card.querySelector("strong").textContent = Math.round(results.hold * 100 / cases.length) + "%";
      card.querySelector(".trial-count").textContent = "36건 중 " + results.hold + "건 유지";
      for (const [status, count] of Object.entries(results)) {
        const label = card.querySelector('[data-result="' + status + '"]');
        label.textContent = count + "회";
      }
    }

    track.replaceChildren();
    caseTable.replaceChildren();
    for (let i = 0; i < cases.length; i += 4) {
      const sample = cases.slice(i, i + 4);
      const counts = Object.keys(names).map((name) => sample.filter((entry) => entry[name] === "hold").length);
      const col = document.createElement("div");
      col.className = "width-col";
      col.title = "너비 " + sample[0].width + " · 고정 " + counts[0] + "/4 · 물성 " + counts[1] + "/4";
      const bars = document.createElement("div");
      bars.className = "width-bars";
      for (const count of counts) {
        const bar = document.createElement("span");
        bar.style.setProperty("--height", count * 25 + "%");
        bars.append(bar);
      }
      const label = document.createElement("span");
      label.textContent = sample[0].width;
      col.append(bars, label);
      track.append(col);

      const row = caseTable.insertRow();
      for (const value of [sample[0].width, counts[0] + "/4", counts[1] + "/4"]) {
        row.insertCell().textContent = value;
      }
    }
  }

  function usePreset(key) {
    const preset = STUDY_PRESETS[key];
    material.value = preset.material;
    [controls[0].value, controls[1].value, controls[2].value] = [preset.width, preset.load, preset.error];
    for (const button of switchers) button.setAttribute("aria-pressed", String(button.dataset.study === key));
    drawResults();
  }

  for (const button of switchers) button.onclick = () => usePreset(button.dataset.study);
  function handleInput() {
    for (const button of switchers) button.setAttribute("aria-pressed", "false");
    drawResults();
  }
  for (const control of controls) control.oninput = handleInput;
  material.onchange = handleInput;
  find("#study-export").onclick = () => {
    const header = ["material", "width_sim", "load_sim", "roughness_input", "hardness_input", "friction_input", "fixed", "adaptive"];
    const rows = cases.map(({ width, load, reading, fixed, adaptive }) => [
      material.value, width, load.toFixed(3), ...reading.map((value) => value.toFixed(3)), fixed, adaptive,
    ]);
    downloadCsv("vision-touch-comparison.csv", [header, ...rows]);
  };
  usePreset("balance");
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

if (typeof module !== "undefined") {
  module.exports.testPolicies = testPolicies;
}
