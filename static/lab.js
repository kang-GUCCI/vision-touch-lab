export default function mount({ parentElement }) {
  const find = (selector) => parentElement.querySelector(selector);
  const all = (selector) => [...parentElement.querySelectorAll(selector)];
  const buttons = find("#material-buttons");
  const sliders = find("#material-sliders");
  const gripper = find("#gripper");
  const chart = find("#signal-chart");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const propertyNames = ["거칠기", "경도", "마찰"];
  const propertyHints = ["표면의 울퉁불퉁함", "물체의 단단함", "미끄러짐을 버티는 정도"];
  const modes = { fixed: "고정 각도", adaptive: "물성 기반" };
  const modeDescriptions = {
    fixed: "보고서의 고정 각도 동작을 모사합니다. 모든 물체에 같은 닫힘 위치를 명령합니다.",
    adaptive: "체험용 규칙으로 경도·마찰은 닫힘 위치를, 거칠기·경도는 닫히는 시간을 바꿉니다.",
  };
  const pageNames = ["simulator", "study", "webcam", "guide"];
  let page = "";
  let material = "foam";
  let input = [...MATERIALS[material].values];
  let filtered = [...input];
  let samples = Array.from({ length: 32 }, () => ({ raw: input[1], ema: input[1] }));
  let sampleNumber = 0;
  let gap = OPEN_GAP;
  let lift = 0;
  let stage = "open";
  let result = "";
  let animation = 0;
  let trials = [];
  const checks = [];

  const camera = find("#camera-video");
  const cameraFrame = find("#camera-frame");
  const cameraPlaceholder = find("#camera-placeholder");
  const crop = find("#crop");
  const cropContext = crop.getContext("2d", { willReadFrequently: true });
  let stream = null;
  let cameraRequest = 0;
  let cameraAnimation = 0;
  let lastSample = -Infinity;
  let cameraSignals;
  let cameraBaseline;

  function mode() {
    return find("input[name='mode']:checked").value;
  }

  function drawStage() {
    renderGripper(gripper, { gap, lift, object: MATERIALS[material], material, result });
    const [left, right] = servoAngles(gap);
    find("#left-angle").textContent = left.toFixed(1) + "°";
    find("#right-angle").textContent = right.toFixed(1) + "°";
    find("#grip-gap").firstChild.textContent = gap.toFixed(1);
  }

  function setStage(value, label) {
    stage = value;
    const state = find("#stage-state");
    state.textContent = label;
    state.dataset.state = value;
    find("#grip").disabled = value !== "open";
    find("#release").disabled = value === "open" || value === "opening";
    for (const button of buttons.children) button.disabled = value !== "open";
  }

  function showOutcome(title, text, tone = "") {
    find("#outcome-title").textContent = title;
    find("#outcome-text").textContent = text;
    find("#outcome").dataset.tone = tone;
  }

  function showPropertyValues() {
    input.forEach((value, index) => {
      checks[index].slider.value = value;
      checks[index].output.textContent = value.toFixed(2);
    });
  }

  function chooseMaterial(key) {
    material = key;
    input = [...MATERIALS[key].values];
    filtered = [...input];
    showPropertyValues();
    for (const button of buttons.children) button.setAttribute("aria-pressed", String(button.value === key));
    sample();
    drawStage();
    showOutcome(MATERIALS[key].name, MATERIALS[key].hint + "입니다. 잡고 들어 보세요.");
  }

  for (const [key, item] of Object.entries(MATERIALS)) {
    const button = document.createElement("button");
    button.type = "button";
    button.value = key;
    button.setAttribute("aria-pressed", String(material === key));
    button.setAttribute("title", item.hint);
    const swatch = document.createElement("span");
    swatch.style.setProperty("--swatch", item.color);
    swatch.className = "swatch " + key;
    swatch.setAttribute("aria-hidden", "true");
    button.append(swatch, item.name);
    button.onclick = () => chooseMaterial(key);
    buttons.append(button);
  }

  propertyNames.forEach((name, index) => {
    const row = document.createElement("div");
    row.className = "slider-row";
    const label = document.createElement("label");
    label.htmlFor = "property-" + index;
    label.textContent = name;
    const hint = document.createElement("small");
    hint.textContent = propertyHints[index];
    label.append(hint);
    const slider = document.createElement("input");
    slider.type = "range";
    slider.id = label.htmlFor;
    slider.min = "-1";
    slider.max = "1";
    slider.step = "0.01";
    const output = document.createElement("output");
    slider.oninput = () => {
      input[index] = Number(slider.value);
      output.textContent = input[index].toFixed(2);
    };
    checks.push({ slider, output });
    row.append(label, slider, output);
    sliders.append(row);
  });

  function sample() {
    const noise = find("#noise").checked;
    const alpha = Number(find("#alpha").value);
    sampleNumber++;
    const tick = input.map((value, index) => {
      const variation = noise ? 0.24 * Math.sin(sampleNumber * 1.71 + index) + 0.09 * Math.cos(sampleNumber * .43) : 0;
      return clamp(value + variation, -1, 1);
    });
    filtered = toward(filtered, tick, alpha);
    samples = [...samples.slice(-31), { raw: tick[1], ema: filtered[1] }];
    if (page === "simulator") renderChart(chart, samples);
  }

  function animate(duration, update, finish) {
    cancelAnimationFrame(animation);
    if (reducedMotion.matches) {
      update(1);
      finish();
      return;
    }
    const start = performance.now();
    function frame(now) {
      const t = clamp((now - start) / duration, 0, 1);
      update(ease(t));
      if (t < 1) animation = requestAnimationFrame(frame);
      else finish();
    }
    animation = requestAnimationFrame(frame);
  }

  function recordTrial(trial, source) {
    trials = [...trials.slice(-79), { ...trial, source, time: new Date().toISOString() }];
    find("#export").disabled = false;
    const log = find("#history-list");
    log.replaceChildren();
    for (const entry of trials.slice(-6).reverse()) {
      const item = document.createElement("li");
      item.textContent = entry.source + " · " + entry.object + " · " + modes[entry.mode] + " · " + OUTCOMES[entry.result].title;
      log.append(item);
    }
  }

  function simulate(selectedMode, frozen) {
    const object = MATERIALS[material];
    const plan = planGrip(selectedMode, frozen);
    return { ...plan, ...assessGrip(plan, object), object: object.name, frozen };
  }

  find("#grip").onclick = () => {
    const snapshot = [...filtered];
    const trial = simulate(mode(), snapshot);
    find("#snapshot-value").textContent = propertyNames.map((name, index) => name + " " + snapshot[index].toFixed(2)).join(" · ");
    result = "";
    setStage("closing", "닫는 중");
    showOutcome("잡기 시작", modes[trial.mode] + " · 목표 간격 " + trial.target.toFixed(1) + " 가상 단위");
    animate(trial.duration, (p) => {
      // The command eases toward its target, while a contacted object limits the gap.
      const commanded = mix(OPEN_GAP, trial.target, p);
      const objectWidth = MATERIALS[material].width;
      gap = commanded >= objectWidth || trial.target >= objectWidth
        ? commanded
        : mix(objectWidth, trial.gap, (objectWidth - commanded) / (objectWidth - trial.target));
      drawStage();
    }, () => {
      result = trial.result;
      const finishTrial = () => {
        setStage("done", OUTCOMES[result].title);
        const explanation = {
          miss: "목표 간격 " + trial.target.toFixed(1) + " / 물체 너비 " + MATERIALS[material].width,
          squeeze: "가상 눌림 " + trial.compression.toFixed(1) + " / 허용 한계 " + trial.limit.toFixed(1),
          slip: "가상 지지 " + trial.support.toFixed(1) + " / 필요한 지지 " + trial.demand.toFixed(1),
          hold: "가상 지지 " + trial.support.toFixed(1) + " / 필요한 지지 " + trial.demand.toFixed(1),
        };
        showOutcome(OUTCOMES[result].title, OUTCOMES[result].text + " " + explanation[result], result);
        recordTrial(trial, "그리퍼");
        drawStage();
      };
      if (result === "hold" || result === "slip") {
        setStage("lifting", "들어 올리는 중");
        animate(620, (p) => {
          lift = 34 * p;
          if (result === "slip") gap = mix(trial.gap, trial.target, p);
          drawStage();
        }, finishTrial);
      } else {
        finishTrial();
      }
    });
  };

  find("#release").onclick = () => {
    const startGap = gap;
    const startLift = lift;
    setStage("opening", "여는 중");
    animate(580, (p) => {
      lift = mix(startLift, 0, p);
      gap = mix(startGap, OPEN_GAP, p);
      drawStage();
    }, () => {
      result = "";
      drawStage();
      setStage("open", "잡기 대기");
      showOutcome("열림", "같은 물체를 다른 방식으로 다시 잡아 보세요.");
    });
  };

  for (const radio of all("input[name='mode']")) {
    radio.onchange = () => { find("#mode-help").textContent = modeDescriptions[mode()]; };
  }
  find("#alpha").oninput = (event) => {
    find("#alpha-value").textContent = Number(event.target.value).toFixed(2);
  };

  find("#compare").onclick = () => {
    const frozen = [...filtered];
    const a = simulate("fixed", frozen);
    const b = simulate("adaptive", frozen);
    const container = find("#comparison");
    const rows = [
      ["물체", a.object, b.object],
      ["목표 간격 (가상 단위)", a.target.toFixed(1), b.target.toFixed(1)],
      ["닫힘 시간 (초)", (a.duration / 1000).toFixed(2), (b.duration / 1000).toFixed(2)],
      ["모형 판정", OUTCOMES[a.result].title, OUTCOMES[b.result].title],
    ];
    const table = document.createElement("table");
    const header = table.createTHead().insertRow();
    for (const name of ["항목", modes.fixed, modes.adaptive]) {
      const cell = document.createElement("th");
      cell.scope = "col";
      cell.textContent = name;
      header.append(cell);
    }
    const body = table.createTBody();
    for (const values of rows) {
      const row = body.insertRow();
      const label = document.createElement("th");
      label.scope = "row";
      label.textContent = values[0];
      row.append(label);
      for (const value of values.slice(1)) row.insertCell().textContent = value;
    }
    container.replaceChildren(table);
    container.hidden = false;
    recordTrial(a, "비교");
    recordTrial(b, "비교");
  };

  find("#export").onclick = () => {
    const header = ["timestamp_utc", "source", "object", "mode", "roughness", "hardness", "friction", "target_gap_sim", "contact_gap_sim", "travel_seconds", "sim_result"];
    const rows = trials.map((trial) => [
      trial.time, trial.source, trial.object, trial.mode, ...trial.frozen.map((n) => n.toFixed(3)),
      trial.target.toFixed(2), trial.gap.toFixed(2), (trial.duration / 1000).toFixed(3), trial.result,
    ]);
    downloadCsv("vision-touch-trials.csv", [header, ...rows]);
  };

  function setCameraStatus(status, message, running = false) {
    find("#camera-status").textContent = status;
    find("#camera-status").dataset.state = running ? "live" : "";
    find("#camera-message").textContent = message;
  }

  function updateCameraSignals(values) {
    cameraSignals = values;
    find("#camera-baseline").disabled = !values;
    if (values && cameraBaseline) {
      const change = values.map((value, i) => {
        const amount = (value - cameraBaseline[i]) * 100;
        return (amount >= 0 ? "+" : "") + amount.toFixed(1);
      });
      find("#camera-difference").textContent = "기준 대비 (퍼센트포인트) · 밝기 " + change[0] + " · 대비 " + change[1] + " · 경계 " + change[2];
    }
    all("#image-signals > div").forEach((row, index) => {
      const fraction = values?.[index];
      row.querySelector("dd").textContent = fraction === undefined ? "—" : (fraction * 100).toFixed(1) + "%";
      row.querySelector(".bar span").style.width = fraction === undefined ? "0%" : (fraction * 100) + "%";
    });
  }

  function stopCamera(message = "카메라 영상은 내 브라우저에서만 처리됩니다.") {
    cameraRequest++;
    cancelAnimationFrame(cameraAnimation);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    camera.srcObject = null;
    cameraPlaceholder.hidden = false;
    find("#camera-start").disabled = false;
    find("#camera-stop").disabled = true;
    cameraFrame.getContext("2d").clearRect(0, 0, cameraFrame.width, cameraFrame.height);
    cropContext.clearRect(0, 0, crop.width, crop.height);
    cameraBaseline = null;
    find("#camera-difference").textContent = "기준을 고정한 다음 조명이나 물체 위치를 바꿔 보세요.";
    updateCameraSignals();
    setCameraStatus("꺼짐", message);
  }

  function renderCamera(now) {
    if (!stream) return;
    if (camera.readyState >= 2) {
      const { width, height } = cameraFrame.getBoundingClientRect();
      const vw = camera.videoWidth;
      const vh = camera.videoHeight;
      if (width && height && vw && vh) {
        const ctx = canvasContext(cameraFrame, width, height);
        const scale = Math.min(width / vw, height / vh);
        const displayWidth = vw * scale;
        const displayHeight = vh * scale;
        const x = (width - displayWidth) / 2;
        const y = (height - displayHeight) / 2;
        ctx.drawImage(camera, x, y, displayWidth, displayHeight);
        const roi = { x: x + displayWidth * .3, y: y + displayHeight * .25, w: displayWidth * .4, h: displayHeight * .5 };
        ctx.fillStyle = "#080a12a0";
        ctx.beginPath();
        ctx.rect(x, y, displayWidth, displayHeight);
        ctx.rect(roi.x, roi.y, roi.w, roi.h);
        ctx.fill("evenodd");
        ctx.strokeStyle = "#f4bd79";
        ctx.lineWidth = 2;
        ctx.strokeRect(roi.x, roi.y, roi.w, roi.h);
        if (now - lastSample >= SAMPLE_MS) {
          lastSample = now;
          cropContext.drawImage(camera, vw * .3, vh * .25, vw * .4, vh * .5, 0, 0, crop.width, crop.height);
          const image = cropContext.getImageData(0, 0, crop.width, crop.height);
          updateCameraSignals(videoSignals(image.data, crop.width));
        }
      }
    }
    cameraAnimation = requestAnimationFrame(renderCamera);
  }

  find("#camera-start").onclick = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus("연결 불가", "카메라는 HTTPS 또는 내 컴퓨터의 localhost에서 사용할 수 있습니다.");
      return;
    }
    const request = ++cameraRequest;
    find("#camera-start").disabled = true;
    find("#camera-stop").disabled = false;
    setCameraStatus("연결 중", "브라우저에서 카메라 사용을 허용해 주세요.");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 960 }, height: { ideal: 540 }, facingMode: { ideal: "environment" } },
        audio: false,
      });
      if (request !== cameraRequest) {
        media.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = media;
      camera.srcObject = stream;
      await camera.play();
      if (request !== cameraRequest) return;
      stream.getVideoTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (stream === media) stopCamera("카메라 연결이 종료되었습니다. 다시 켜 보세요.");
        });
      });
      cameraPlaceholder.hidden = true;
      setCameraStatus("켜짐", "중앙 상자 안에 물체를 놓아 보세요. 영상은 브라우저 안에서만 처리됩니다.", true);
      lastSample = -Infinity;
      cameraAnimation = requestAnimationFrame(renderCamera);
    } catch (error) {
      if (request !== cameraRequest) return;
      const messages = {
        NotAllowedError: "카메라 권한이 거부되었습니다. 주소창의 사이트 권한을 확인해 주세요.",
        NotFoundError: "연결된 카메라를 찾을 수 없습니다.",
        NotReadableError: "다른 앱이 카메라를 사용 중일 수 있습니다. 종료 후 다시 시도해 보세요.",
      };
      stopCamera();
      setCameraStatus("연결 불가", messages[error.name] || "카메라를 시작할 수 없습니다. 장치 및 브라우저 설정을 확인해 주세요.");
    }
  };
  find("#camera-stop").onclick = () => stopCamera();
  find("#camera-baseline").onclick = () => {
    if (!cameraSignals) return;
    cameraBaseline = [...cameraSignals];
    updateCameraSignals(cameraSignals);
  };

  function navigate(target, focus = false) {
    if (!pageNames.includes(target)) target = "simulator";
    if (target === page) return;
    if (page === "webcam") stopCamera();
    page = target;
    for (const name of pageNames) find("#" + name).hidden = name !== page;
    for (const link of all("nav [data-page]")) {
      if (link.dataset.page === page) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    if (focus) {
      const heading = find("#" + page + " h1");
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      find("#" + page).scrollIntoView({ block: "start" });
    }
    if (page === "simulator") {
      drawStage();
      renderChart(chart, samples);
    }
  }

  const restorePage = () => navigate(location.hash.slice(1));
  for (const link of all("[data-page]")) {
    link.onclick = (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (page === link.dataset.page) return;
      window.history.pushState(null, "", link.getAttribute("href"));
      navigate(link.dataset.page, true);
    };
  }

  find("#jump-to-lab").onclick = (event) => {
    event.preventDefault();
    const target = find("#gripper-experiment");
    target.scrollIntoView({ block: "start", behavior: reducedMotion.matches ? "instant" : "smooth" });
    target.querySelector("h2").focus({ preventScroll: true });
  };
  mountStudy(parentElement);
  showPropertyValues();
  setStage(stage, "잡기 대기");
  restorePage();
  window.addEventListener("hashchange", restorePage);
  window.addEventListener("pagehide", stopOnPageHide);
  const timer = setInterval(sample, SAMPLE_MS);
  const resize = new ResizeObserver(() => {
    if (page === "simulator") {
      drawStage();
      renderChart(chart, samples);
    }
  });
  resize.observe(gripper);
  resize.observe(chart);

  function stopOnPageHide() { stopCamera(); }
  return () => {
    clearInterval(timer);
    cancelAnimationFrame(animation);
    stopCamera();
    resize.disconnect();
    window.removeEventListener("hashchange", restorePage);
    window.removeEventListener("pagehide", stopOnPageHide);
  };
}
