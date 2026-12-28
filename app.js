(() => {
  "use strict";

  const EMAIL = atob("eWFuc2hpd2VudGpAMTYzLmNvbQ==");

  // ---------- Toast & Email Copy ----------
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(EMAIL);
    } catch {
      const inp = document.createElement("input");
      inp.value = EMAIL;
      document.body.appendChild(inp);
      inp.select();
      document.execCommand("copy");
      inp.remove();
    }
    showToast("已复制联系邮箱");
  }

  document.querySelectorAll("[data-copy-email='true']").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      copyEmail();
    });
  });

  // ---------- 深浅色切换（深色默认红紫执照，浅色默认蓝白执照） ----------
  const root = document.documentElement;
  const themeBtn = document.getElementById("themeToggle");
  const eclipseToggle = document.getElementById("eclipseToggle");
  let eclipseEnabled = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function setLicenseVariant(variant) {
    const scene = document.getElementById("licenseScene");
    if (scene) scene.setAttribute("data-variant", variant);
    document.querySelectorAll(".card-modes .mode-link").forEach((b) => {
      b.classList.toggle("active", b.dataset.variant === variant);
    });
  }

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeBtn) themeBtn.textContent = theme === "dark" ? "深色" : "浅色";
    setLicenseVariant(theme === "dark" ? "special" : "classic");
    if (eclipseToggle) {
      const label = theme === "dark" ? "日蚀" : "白月";
      eclipseToggle.textContent = eclipseEnabled ? label : `${label}·关`;
    }
    if (typeof invalidateSceneCache === "function") invalidateSceneCache();
    try {
      localStorage.setItem("sven-theme", theme);
    } catch {}
  }

  try {
    const saved = localStorage.getItem("sven-theme");
    if (saved === "light" || saved === "dark") {
      applyTheme(saved);
    } else {
      setLicenseVariant("special");
    }
  } catch {
    setLicenseVariant("special");
  }

  themeBtn?.addEventListener("click", () => {
    applyTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  // ---------- 三层 Canvas：远景蚀环 + 首屏《蚀之刻》 + 前景吞噬粒子/鼠标光碎屑 ----------
  const bgCanvas = document.getElementById("bgAtmosphereCanvas");
  const heroCanvas = document.getElementById("eclipseHeroCanvas");
  const fxCanvas = document.getElementById("fxCanvas");

  let triggerDevourFX = () => {};
  let syncSlideVisuals = () => {};
  let invalidateSceneCache = () => {};
  let currentSlide = 0;

  if (bgCanvas?.getContext && heroCanvas?.getContext && fxCanvas?.getContext) {
    const bctx = bgCanvas.getContext("2d");
    const hctx = heroCanvas.getContext("2d");
    const fctx = fxCanvas.getContext("2d");

    // 离屏静态天幕缓存：把耗时的多层径向渐变、黑日/弯月本体与地平线弧预先烘焙，每帧只做极轻量 drawImage + 细微粒子，彻底根除掉帧闪烁！
    const heroCache = document.createElement("canvas");
    const heroCacheCtx = heroCache.getContext("2d");
    const bgCache = document.createElement("canvas");
    const bgCacheCtx = bgCache.getContext("2d");
    let cacheTheme = "";
    let cacheValid = false;

    let w = 0;
    let h = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    let fxDirty = false;
    let heroActiveUntil = performance.now() + 1200;
    let bgActiveUntil = 0;
    let lastBgFrame = 0;

    const pointer = { x: 0, y: 0, px: 0, py: 0, initialized: false };
    const eclipse = { x: 0, y: 0, r: 96, pulse: 0 };

    const orbitParticles = [];
    const dripEmbers = [];
    const backClouds = [];
    const frontClouds = [];
    const stageClouds = [];
    const ambientMotes = [];
    const shards = [];     // 鼠标光碎屑与点击迸发
    const devourPts = [];  // 翻页层流光丝
    const rings = [];      // 点击扩散波纹
    let stageGlowX = 0.5;

    function bakeStaticLayers(isLight) {
      if (!w || !h) return;
      heroCache.width = bgCache.width = Math.floor(w * dpr);
      heroCache.height = bgCache.height = Math.floor(h * dpr);
      heroCacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bgCacheCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // ----- 烘焙首屏静态《蚀之刻》/《半掩银牙》天体与光柱 -----
      const c = heroCacheCtx;
      const cx = w * 0.5;
      const cy = h * 0.39;
      const R = eclipse.r;
      const horizonY = h * 0.89;
      const dripTop = cy + R * 0.95;
      const dripLen = Math.max(120, horizonY - dripTop);

      c.clearRect(0, 0, w, h);

      if (!isLight) {
        const sky = c.createRadialGradient(cx, cy, R * 0.6, cx, cy, Math.max(w, h) * 0.62);
        sky.addColorStop(0, "rgba(185, 34, 24, 0.28)");
        sky.addColorStop(0.32, "rgba(96, 18, 16, 0.16)");
        sky.addColorStop(0.7, "rgba(24, 8, 10, 0.06)");
        sky.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.fillStyle = sky;
        c.fillRect(0, 0, w, h);

        const mist = c.createLinearGradient(0, horizonY - 90, 0, h);
        mist.addColorStop(0, "rgba(0, 0, 0, 0)");
        mist.addColorStop(0.58, "rgba(90, 22, 18, 0.2)");
        mist.addColorStop(1, "rgba(8, 7, 10, 0.45)");
        c.fillStyle = mist;
        c.fillRect(0, horizonY - 90, w, h - (horizonY - 90));

        c.save();
        c.globalCompositeOperation = "lighter";
        const corona = c.createRadialGradient(cx, cy, R * 0.88, cx, cy, R * 3.15);
        corona.addColorStop(0, "rgba(255, 244, 212, 0.72)");
        corona.addColorStop(0.08, "rgba(255, 168, 78, 0.56)");
        corona.addColorStop(0.22, "rgba(218, 44, 30, 0.34)");
        corona.addColorStop(0.52, "rgba(128, 16, 18, 0.11)");
        corona.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.fillStyle = corona;
        c.beginPath();
        c.arc(cx, cy, R * 3.15, 0, Math.PI * 2);
        c.fill();

        const tearGrad = c.createRadialGradient(cx, dripTop + 14, 2, cx, dripTop + 26, R * 0.68);
        tearGrad.addColorStop(0, "rgba(255, 248, 224, 0.88)");
        tearGrad.addColorStop(0.32, "rgba(255, 146, 58, 0.52)");
        tearGrad.addColorStop(1, "rgba(200, 28, 24, 0)");
        c.fillStyle = tearGrad;
        c.beginPath();
        c.moveTo(cx - R * 0.46, dripTop - 4);
        c.quadraticCurveTo(cx - 10, dripTop + 34, cx - 3, dripTop + 76);
        c.lineTo(cx + 3, dripTop + 76);
        c.quadraticCurveTo(cx + 10, dripTop + 34, cx + R * 0.46, dripTop - 4);
        c.closePath();
        c.fill();

        const beamOuter = c.createLinearGradient(cx, dripTop, cx, horizonY);
        beamOuter.addColorStop(0, "rgba(255, 170, 82, 0.54)");
        beamOuter.addColorStop(0.6, "rgba(218, 48, 30, 0.28)");
        beamOuter.addColorStop(1, "rgba(160, 22, 18, 0)");
        c.fillStyle = beamOuter;
        c.fillRect(cx - 16, dripTop, 32, dripLen);

        const beamCore = c.createLinearGradient(cx, dripTop, cx, horizonY);
        beamCore.addColorStop(0, "rgba(255, 250, 232, 0.95)");
        beamCore.addColorStop(0.55, "rgba(255, 198, 128, 0.72)");
        beamCore.addColorStop(0.92, "rgba(255, 118, 52, 0.32)");
        beamCore.addColorStop(1, "rgba(255, 90, 40, 0)");
        c.fillStyle = beamCore;
        c.fillRect(cx - 2.4, dripTop, 4.8, dripLen);

        const impact = c.createRadialGradient(0, 0, 2, 0, 0, 165);
        impact.addColorStop(0, "rgba(255, 204, 128, 0.34)");
        impact.addColorStop(0.28, "rgba(210, 48, 28, 0.16)");
        impact.addColorStop(0.62, "rgba(120, 18, 18, 0.04)");
        impact.addColorStop(1, "rgba(0, 0, 0, 0)");
        c.save();
        c.translate(cx, horizonY - 2);
        c.scale(1.65, 0.32);
        c.fillStyle = impact;
        c.beginPath();
        c.arc(0, 0, 165, 0, Math.PI * 2);
        c.fill();
        c.restore();
        c.restore();

        // 纯黑蚀日球体 + 双层光边
        c.save();
        c.beginPath();
        c.arc(cx, cy, R, 0, Math.PI * 2);
        const moonShade = c.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
        moonShade.addColorStop(0, "#141418");
        moonShade.addColorStop(0.68, "#08080b");
        moonShade.addColorStop(1, "#040406");
        c.fillStyle = moonShade;
        c.fill();
        c.lineWidth = 7;
        c.strokeStyle = "rgba(255, 92, 38, 0.28)";
        c.stroke();
        c.lineWidth = 2.4;
        c.strokeStyle = "rgba(255, 232, 186, 0.94)";
        c.stroke();
        c.restore();

        // 标志性斜掠暗云带
        drawCloudPuff(c, cx + w * 0.12, cy - h * 0.02, 240, 26, -0.22, "rgba(12, 8, 9, 0.8)");
        drawCloudPuff(c, cx + w * 0.12 - 12, cy - h * 0.02 + 8, 175, 13, -0.22, "rgba(120, 28, 18, 0.22)");
        drawCloudPuff(c, cx - w * 0.15, cy + h * 0.07, 185, 20, -0.06, "rgba(12, 8, 9, 0.72)");
      } else {
        const moonBackdrop = c.createRadialGradient(cx, cy, R * 0.4, cx, cy, Math.max(w, h) * 0.58);
        moonBackdrop.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        moonBackdrop.addColorStop(0.24, "rgba(196, 220, 244, 0.48)");
        moonBackdrop.addColorStop(0.56, "rgba(150, 182, 214, 0.2)");
        moonBackdrop.addColorStop(1, "rgba(237, 242, 247, 0)");
        c.fillStyle = moonBackdrop;
        c.fillRect(0, 0, w, h);

        const lakeMist = c.createLinearGradient(0, horizonY - 80, 0, h);
        lakeMist.addColorStop(0, "rgba(237, 242, 247, 0)");
        lakeMist.addColorStop(0.55, "rgba(152, 184, 216, 0.24)");
        lakeMist.addColorStop(1, "rgba(196, 214, 232, 0.38)");
        c.fillStyle = lakeMist;
        c.fillRect(0, horizonY - 80, w, h - (horizonY - 80));

        c.save();
        c.strokeStyle = "rgba(42, 93, 138, 0.14)";
        c.lineWidth = 0.85;
        c.beginPath();
        c.arc(cx, cy, R * 1.46, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([3, 7]);
        c.beginPath();
        c.arc(cx, cy, R * 1.9, 0, Math.PI * 2);
        c.stroke();
        c.restore();

        const corona = c.createRadialGradient(cx, cy, R * 0.88, cx, cy, R * 3.15);
        corona.addColorStop(0, "rgba(255, 255, 255, 0.96)");
        corona.addColorStop(0.14, "rgba(176, 212, 244, 0.56)");
        corona.addColorStop(0.38, "rgba(104, 152, 198, 0.18)");
        corona.addColorStop(1, "rgba(104, 152, 198, 0)");
        c.fillStyle = corona;
        c.beginPath();
        c.arc(cx, cy, R * 3.15, 0, Math.PI * 2);
        c.fill();

        const tearGrad = c.createRadialGradient(cx, dripTop + 14, 2, cx, dripTop + 26, R * 0.68);
        tearGrad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
        tearGrad.addColorStop(0.45, "rgba(124, 174, 220, 0.45)");
        tearGrad.addColorStop(1, "rgba(124, 174, 220, 0)");
        c.fillStyle = tearGrad;
        c.beginPath();
        c.moveTo(cx - R * 0.46, dripTop - 4);
        c.quadraticCurveTo(cx - 10, dripTop + 34, cx - 3, dripTop + 76);
        c.lineTo(cx + 3, dripTop + 76);
        c.quadraticCurveTo(cx + 10, dripTop + 34, cx + R * 0.46, dripTop - 4);
        c.closePath();
        c.fill();

        const beamOuter = c.createLinearGradient(cx, dripTop, cx, horizonY);
        beamOuter.addColorStop(0, "rgba(120, 170, 216, 0.42)");
        beamOuter.addColorStop(0.65, "rgba(90, 144, 196, 0.22)");
        beamOuter.addColorStop(1, "rgba(90, 144, 196, 0)");
        c.fillStyle = beamOuter;
        c.fillRect(cx - 16, dripTop, 32, dripLen);

        const beamCore = c.createLinearGradient(cx, dripTop, cx, horizonY);
        beamCore.addColorStop(0, "rgba(255, 255, 255, 0.98)");
        beamCore.addColorStop(0.62, "rgba(230, 244, 255, 0.82)");
        beamCore.addColorStop(0.92, "rgba(128, 174, 218, 0.35)");
        beamCore.addColorStop(1, "rgba(128, 174, 218, 0)");
        c.fillStyle = beamCore;
        c.fillRect(cx - 2.4, dripTop, 4.8, dripLen);

        const impact = c.createRadialGradient(0, 0, 2, 0, 0, 165);
        impact.addColorStop(0, "rgba(255, 255, 255, 0.88)");
        impact.addColorStop(0.32, "rgba(116, 168, 216, 0.32)");
        impact.addColorStop(0.65, "rgba(74, 124, 172, 0.1)");
        impact.addColorStop(1, "rgba(74, 124, 172, 0)");
        c.save();
        c.translate(cx, horizonY - 2);
        c.scale(1.65, 0.32);
        c.fillStyle = impact;
        c.beginPath();
        c.arc(0, 0, 165, 0, Math.PI * 2);
        c.fill();
        c.restore();

        c.save();
        c.strokeStyle = "rgba(66, 116, 164, 0.22)";
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(cx, horizonY - 2, 76, 11, 0, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = "rgba(255, 255, 255, 0.72)";
        c.beginPath();
        c.ellipse(cx, horizonY - 2, 42, 6, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();

        // 「半掩银牙」月轮本体
        c.save();
        c.beginPath();
        c.arc(cx, cy, R, 0, Math.PI * 2);
        c.clip();
        const litMoon = c.createRadialGradient(cx + R * 0.4, cy + R * 0.4, R * 0.08, cx, cy, R * 1.15);
        litMoon.addColorStop(0, "#ffffff");
        litMoon.addColorStop(0.65, "#f7fbff");
        litMoon.addColorStop(1, "#e6f0fa");
        c.fillStyle = litMoon;
        c.fillRect(cx - R - 2, cy - R - 2, R * 2 + 4, R * 2 + 4);

        const shX = cx - R * 0.34;
        const shY = cy - R * 0.28;
        const shR = R * 0.94;
        const earthshine = c.createRadialGradient(shX - R * 0.15, shY - R * 0.15, R * 0.1, shX, shY, shR * 1.05);
        earthshine.addColorStop(0, "rgba(138, 168, 198, 0.84)");
        earthshine.addColorStop(0.76, "rgba(154, 182, 210, 0.78)");
        earthshine.addColorStop(0.92, "rgba(176, 202, 226, 0.42)");
        earthshine.addColorStop(1, "rgba(255, 255, 255, 0)");
        c.fillStyle = earthshine;
        c.beginPath();
        c.arc(shX, shY, shR * 1.05, 0, Math.PI * 2);
        c.fill();
        drawCloudPuff(c, cx - R * 0.28, cy - R * 0.18, R * 0.42, R * 0.28, -0.35, "rgba(88, 122, 158, 0.16)");
        drawCloudPuff(c, cx - R * 0.05, cy - R * 0.38, R * 0.32, R * 0.2, 0.2, "rgba(96, 130, 164, 0.12)");
        c.restore();

        c.beginPath();
        c.arc(cx, cy, R, 0, Math.PI * 2);
        c.lineWidth = 1.1;
        c.strokeStyle = "rgba(74, 118, 164, 0.32)";
        c.stroke();

        c.beginPath();
        c.arc(cx, cy, R, -0.28 * Math.PI, 0.78 * Math.PI);
        c.lineWidth = 7;
        c.lineCap = "round";
        c.strokeStyle = "rgba(116, 174, 228, 0.28)";
        c.stroke();

        c.beginPath();
        c.arc(cx, cy, R, -0.28 * Math.PI, 0.78 * Math.PI);
        c.lineWidth = 2.6;
        c.lineCap = "round";
        c.strokeStyle = "rgba(255, 255, 255, 0.98)";
        c.stroke();

        // 轻云蔽月
        drawCloudPuff(c, cx + w * 0.12, cy - h * 0.02, 240, 26, -0.22, "rgba(154, 184, 214, 0.32)");
        drawCloudPuff(c, cx + w * 0.12 - 10, cy - h * 0.02 + 6, 180, 12, -0.22, "rgba(255, 255, 255, 0.46)");
        drawCloudPuff(c, cx - w * 0.15, cy + h * 0.07, 185, 20, -0.06, "rgba(154, 184, 214, 0.26)");
      }

      // ----- 烘焙后续页静态远景地平线蚀环 / 月弧 -----
      const b = bgCacheCtx;
      b.clearRect(0, 0, w, h);
      const gx = w * 0.5;
      const arcR = Math.max(w * 0.78, 920);
      const arcCx = w * 0.5;
      const arcCy = h + arcR - Math.max(44, h * 0.065);

      if (!isLight) {
        const skyBg = b.createRadialGradient(gx, h * 1.05, 40, gx, h * 0.82, Math.max(w, h) * 0.92);
        skyBg.addColorStop(0, "rgba(186, 36, 26, 0.3)");
        skyBg.addColorStop(0.28, "rgba(104, 18, 20, 0.18)");
        skyBg.addColorStop(0.62, "rgba(32, 9, 13, 0.1)");
        skyBg.addColorStop(1, "rgba(7, 7, 9, 0)");
        b.fillStyle = skyBg;
        b.fillRect(0, 0, w, h);

        b.save();
        b.globalCompositeOperation = "lighter";
        const rimBloom = b.createRadialGradient(arcCx, arcCy - arcR, 8, arcCx, arcCy - arcR, w * 0.46);
        rimBloom.addColorStop(0, "rgba(255, 196, 118, 0.26)");
        rimBloom.addColorStop(0.24, "rgba(218, 42, 30, 0.2)");
        rimBloom.addColorStop(0.6, "rgba(120, 14, 20, 0.06)");
        rimBloom.addColorStop(1, "rgba(0, 0, 0, 0)");
        b.fillStyle = rimBloom;
        b.fillRect(0, h * 0.45, w, h * 0.55);

        const axisGrad = b.createLinearGradient(arcCx, h * 0.15, arcCx, h);
        axisGrad.addColorStop(0, "rgba(255, 170, 96, 0)");
        axisGrad.addColorStop(0.65, "rgba(218, 44, 34, 0.08)");
        axisGrad.addColorStop(1, "rgba(255, 196, 120, 0.22)");
        b.fillStyle = axisGrad;
        b.fillRect(arcCx - 1, h * 0.15, 2, h * 0.85);
        b.restore();

        b.beginPath();
        b.arc(arcCx, arcCy, arcR, Math.PI * 1.15, Math.PI * 1.85);
        b.lineTo(w, h);
        b.lineTo(0, h);
        b.closePath();
        b.fillStyle = "#050507";
        b.fill();

        b.beginPath();
        b.arc(arcCx, arcCy, arcR, Math.PI * 1.24, Math.PI * 1.76);
        b.lineWidth = 2;
        const rimStroke = b.createLinearGradient(arcCx - w * 0.36, 0, arcCx + w * 0.36, 0);
        rimStroke.addColorStop(0, "rgba(200, 32, 36, 0)");
        rimStroke.addColorStop(0.32, "rgba(225, 64, 38, 0.62)");
        rimStroke.addColorStop(0.5, "rgba(255, 232, 184, 0.95)");
        rimStroke.addColorStop(0.68, "rgba(225, 64, 38, 0.62)");
        rimStroke.addColorStop(1, "rgba(200, 32, 36, 0)");
        b.strokeStyle = rimStroke;
        b.stroke();
      } else {
        const moonSky = b.createRadialGradient(gx, h * 1.04, 30, gx, h * 0.82, Math.max(w, h) * 0.86);
        moonSky.addColorStop(0, "rgba(255, 255, 255, 0.92)");
        moonSky.addColorStop(0.28, "rgba(182, 210, 236, 0.36)");
        moonSky.addColorStop(0.65, "rgba(148, 178, 210, 0.14)");
        moonSky.addColorStop(1, "rgba(237, 242, 247, 0)");
        b.fillStyle = moonSky;
        b.fillRect(0, 0, w, h);

        const axisGrad = b.createLinearGradient(arcCx, h * 0.18, arcCx, h);
        axisGrad.addColorStop(0, "rgba(255, 255, 255, 0)");
        axisGrad.addColorStop(0.6, "rgba(62, 114, 162, 0.12)");
        axisGrad.addColorStop(1, "rgba(255, 255, 255, 0.85)");
        b.fillStyle = axisGrad;
        b.fillRect(arcCx - 1, h * 0.18, 2, h * 0.82);

        b.beginPath();
        b.arc(arcCx, arcCy, arcR, Math.PI * 1.15, Math.PI * 1.85);
        b.lineTo(w, h);
        b.lineTo(0, h);
        b.closePath();
        const moonArcFill = b.createLinearGradient(0, h - 70, 0, h);
        moonArcFill.addColorStop(0, "#ffffff");
        moonArcFill.addColorStop(1, "#dbe6f2");
        b.fillStyle = moonArcFill;
        b.fill();

        b.beginPath();
        b.arc(arcCx, arcCy, arcR, Math.PI * 1.24, Math.PI * 1.76);
        b.lineWidth = 2;
        const moonRim = b.createLinearGradient(arcCx - w * 0.36, 0, arcCx + w * 0.36, 0);
        moonRim.addColorStop(0, "rgba(66, 116, 164, 0)");
        moonRim.addColorStop(0.32, "rgba(66, 116, 164, 0.42)");
        moonRim.addColorStop(0.5, "rgba(255, 255, 255, 0.98)");
        moonRim.addColorStop(0.68, "rgba(66, 116, 164, 0.42)");
        moonRim.addColorStop(1, "rgba(66, 116, 164, 0)");
        b.strokeStyle = moonRim;
        b.stroke();
      }

      cacheTheme = isLight ? "light" : "dark";
      cacheValid = true;
    }

    invalidateSceneCache = () => {
      cacheValid = false;
      const isLight = root.getAttribute("data-theme") === "light";
      bakeStaticLayers(isLight);
      drawBgAtmosphere(performance.now(), isLight);
      drawHeroEclipse(performance.now(), isLight);
    };

    function resize() {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      if (Math.abs(nw - w) < 2 && Math.abs(nh - h) < 2 && cacheValid) return;
      w = nw;
      h = nh;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      [bgCanvas, heroCanvas, fxCanvas].forEach((c) => {
        c.width = Math.floor(w * dpr);
        c.height = Math.floor(h * dpr);
      });
      [bctx, hctx, fctx].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0));
      eclipse.r = Math.max(72, Math.min(114, Math.min(w, h) * 0.12));
      eclipse.x = w * 0.5;
      eclipse.y = h * 0.39;
      initScene();
      const isLight = root.getAttribute("data-theme") === "light";
      bakeStaticLayers(isLight);
      drawBgAtmosphere(performance.now(), isLight);
      drawHeroEclipse(performance.now(), isLight);
      fxDirty = true;
    }

    function initScene() {
      orbitParticles.length = 0;
      for (let i = 0; i < 210; i++) {
        const t = Math.pow(Math.random(), 2.1);
        const dist = eclipse.r + 2 + t * Math.max(w, h) * 0.32;
        const hot = dist < eclipse.r + 24;
        orbitParticles.push({
          angle: Math.random() * Math.PI * 2,
          baseDist: dist,
          speed: (0.0012 + 0.075 / (dist - eclipse.r + 14)) * (Math.random() * 0.5 + 0.75),
          size: hot ? Math.random() * 1.9 + 0.8 : Math.random() * 1.4 + 0.4,
          alpha: hot ? Math.random() * 0.68 + 0.28 : Math.random() * 0.36 + 0.08,
          hue: hot ? 24 + Math.random() * 22 : 352 + Math.random() * 16,
          ecc: 0.94 + Math.random() * 0.12
        });
      }

      dripEmbers.length = 0;
      for (let i = 0; i < 40; i++) {
        dripEmbers.push({
          offsetY: Math.random(),
          offsetX: (Math.random() - 0.5) * 24,
          speed: 0.0018 + Math.random() * 0.0032,
          size: Math.random() * 1.8 + 0.7,
          phase: Math.random() * Math.PI * 2
        });
      }

      backClouds.length = 0;
      for (let i = 0; i < 8; i++) {
        backClouds.push({
          x: Math.random() * w,
          y: h * (0.14 + Math.random() * 0.5),
          rx: 180 + Math.random() * 260,
          ry: 28 + Math.random() * 52,
          vx: (0.08 + Math.random() * 0.15) * (i % 2 === 0 ? 1 : -0.7),
          alpha: 0.28 + Math.random() * 0.22
        });
      }

      frontClouds.length = 0;
      frontClouds.push(
        { offsetX: 0.12, offsetY: -0.02, rx: 240, ry: 26, tilt: -0.22, driftPhase: 0, driftSpeed: 0.00045 },
        { offsetX: -0.15, offsetY: 0.07, rx: 185, ry: 20, tilt: -0.06, driftPhase: 2.1, driftSpeed: 0.00038 }
      );

      stageClouds.length = 0;
      for (let i = 0; i < 6; i++) {
        stageClouds.push({
          x: (i / 6) * w + Math.random() * 160,
          y: h * (0.2 + (i % 3) * 0.28),
          rx: 260 + Math.random() * 280,
          ry: 55 + Math.random() * 75,
          vx: (0.06 + Math.random() * 0.12) * (i % 2 === 0 ? 1 : -0.8),
          alpha: 0.14 + Math.random() * 0.12
        });
      }

      ambientMotes.length = 0;
      for (let i = 0; i < 60; i++) {
        const hot = i < 20;
        ambientMotes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vy: hot ? -0.22 - Math.random() * 0.36 : -0.08 - Math.random() * 0.2,
          vx: (Math.random() - 0.5) * 0.18,
          size: hot ? Math.random() * 1.9 + 0.8 : Math.random() * 1.3 + 0.4,
          alpha: hot ? Math.random() * 0.55 + 0.22 : Math.random() * 0.3 + 0.08,
          hue: hot ? 22 + Math.random() * 20 : 352 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    function spawnShard(x, y, vx, vy, burst) {
      if (shards.length > 260) shards.shift();
      const hotCore = Math.random() < (burst ? 0.58 : 0.45);
      const isDiamond = Math.random() < 0.42;
      shards.push({
        x,
        y,
        vx,
        vy,
        size: burst ? Math.random() * 2.9 + 1.1 : Math.random() * 2.1 + 0.8,
        life: 1,
        decay: burst ? 0.014 + Math.random() * 0.015 : 0.018 + Math.random() * 0.022,
        hue: hotCore ? 30 + Math.random() * 20 : 355 + Math.random() * 16,
        light: hotCore ? 78 : 58,
        drag: burst ? 0.952 : 0.965,
        angle: Math.atan2(vy, vx),
        twinkle: Math.random() * Math.PI * 2,
        isDiamond
      });
    }

    // 翻页流淌光流：克制柔和的 ~46 缕细碎熔金光丝，顺着翻页方向如水般静静流淌消散（不炸屏、不挡字）
    triggerDevourFX = (leavingSlideEl, dir) => {
      if (!eclipseEnabled || !leavingSlideEl) return;
      eclipse.pulse = 0.45;

      const total = 46;
      for (let i = 0; i < total; i++) {
        if (devourPts.length > 90) devourPts.shift();
        const px = w * (0.08 + Math.random() * 0.84);
        const py = dir > 0
          ? h * (0.38 + Math.random() * 0.52)
          : h * (0.1 + Math.random() * 0.52);
        const warmGold = Math.random() < 0.52;
        devourPts.push({
          x: px,
          y: py,
          px,
          py,
          vy: (dir > 0 ? -1 : 1) * (2.4 + Math.random() * 3.4),
          driftPhase: Math.random() * Math.PI * 2,
          driftAmp: 0.45 + Math.random() * 0.7,
          life: 1,
          decay: 0.015 + Math.random() * 0.012,
          size: warmGold ? Math.random() * 1.5 + 0.7 : Math.random() * 1.2 + 0.5,
          hue: warmGold ? 28 + Math.random() * 18 : 354 + Math.random() * 14,
          light: warmGold ? 74 : 56
        });
      }
    };

    syncSlideVisuals = (idx) => {
      const onHero = idx === 0;
      const nowMs = performance.now();
      if (onHero) {
        heroActiveUntil = Infinity;
        bgActiveUntil = nowMs + 900;
      } else {
        heroActiveUntil = nowMs + 900;
        bgActiveUntil = Infinity;
      }
      heroCanvas.classList.toggle("is-departed", !onHero || !eclipseEnabled);
      bgCanvas.classList.toggle("is-visible", !onHero && eclipseEnabled);
    };

    let resizeDebounce = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeDebounce);
      resizeDebounce = setTimeout(resize, 90);
    });

    window.addEventListener("mousemove", (e) => {
      if (!pointer.initialized) {
        pointer.x = pointer.px = e.clientX;
        pointer.y = pointer.py = e.clientY;
        pointer.initialized = true;
        return;
      }
      const dx = e.clientX - pointer.x;
      const dy = e.clientY - pointer.y;
      const speed = Math.hypot(dx, dy);
      pointer.px = pointer.x;
      pointer.py = pointer.y;
      pointer.x = e.clientX;
      pointer.y = e.clientY;

      if (!eclipseEnabled || speed < 1.2) return;
      const count = Math.min(6, Math.max(1, Math.floor(speed / 7)));
      for (let i = 0; i < count; i++) {
        const frac = i / count;
        const sx = pointer.px + dx * frac + (Math.random() - 0.5) * 8;
        const sy = pointer.py + dy * frac + (Math.random() - 0.5) * 8;
        const spreadAngle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.35;
        const push = Math.min(2.6, speed * 0.045) * (0.4 + Math.random() * 0.8);
        spawnShard(
          sx,
          sy,
          Math.cos(spreadAngle) * push + (Math.random() - 0.5) * 0.45,
          Math.sin(spreadAngle) * push - 0.25 - Math.random() * 0.45,
          false
        );
      }
    });

    window.addEventListener("click", (e) => {
      if (!eclipseEnabled) return;
      // 点击按钮、切换标签、执照或演示卡片时不触发天体闪动
      if (e.target.closest('a, button, input, [role="tab"], [role="button"], .license-scene, .work-demo')) return;
      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.22;
        const spd = 1.5 + Math.random() * 3.8;
        spawnShard(e.clientX, e.clientY, Math.cos(ang) * spd, Math.sin(ang) * spd, true);
      }
      rings.push({ x: e.clientX, y: e.clientY, r: 4, maxR: 68, life: 1 });
    });

    function drawCloudPuff(ctx, x, y, rx, ry, tilt, fillStyle) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(tilt);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      grad.addColorStop(0, fillStyle);
      grad.addColorStop(0.55, fillStyle.replace(/[\d.]+\)$/, (m) => `${(parseFloat(m) * 0.45).toFixed(3)})`));
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    function drawBgAtmosphere(now, isLight) {
      if (currentSlide === 0 && now > bgActiveUntil) return;
      if (!cacheValid || cacheTheme !== (isLight ? "light" : "dark")) bakeStaticLayers(isLight);

      bctx.clearRect(0, 0, w, h);
      // 直接贴烘焙好的静态远景蚀环/月弧（零径向渐变开销）
      bctx.drawImage(bgCache, 0, 0, w, h);

      const tSec = now * 0.001;
      bctx.save();
      bctx.globalCompositeOperation = isLight ? "source-over" : "lighter";
      for (let i = 0; i < ambientMotes.length; i++) {
        const m = ambientMotes[i];
        m.x += m.vx + Math.sin(tSec * 0.6 + m.phase) * 0.1;
        m.y += m.vy;
        if (m.y < -8) { m.y = h + 6; m.x = Math.random() * w; }
        if (m.x < -8) m.x = w + 6;
        if (m.x > w + 8) m.x = -6;
        bctx.fillStyle = isLight
          ? (i % 2 === 0
              ? `rgba(255, 255, 255, ${(m.alpha * 0.9).toFixed(3)})`
              : `rgba(54, 104, 152, ${(m.alpha * 0.48).toFixed(3)})`)
          : `hsla(${m.hue}, 95%, 64%, ${(m.alpha * 0.85).toFixed(3)})`;
        bctx.beginPath();
        bctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        bctx.fill();
      }
      bctx.restore();
    }

    function drawHeroEclipse(now, isLight) {
      if (currentSlide > 0 && now > heroActiveUntil) return;
      if (!cacheValid || cacheTheme !== (isLight ? "light" : "dark")) bakeStaticLayers(isLight);

      hctx.clearRect(0, 0, w, h);
      // 1 次 drawImage 贴完所有复杂渐变与天体（性能提升 ~20 倍，彻底杜绝掉帧与屏幕闪烁）
      hctx.drawImage(heroCache, 0, 0, w, h);

      const tSec = now * 0.001;
      const cx = w * 0.5;
      const cy = h * 0.39;
      const R = eclipse.r;
      const horizonY = h * 0.89;
      const dripTop = cy + R * 0.95;
      const dripLen = Math.max(120, horizonY - dripTop);

      hctx.save();
      hctx.globalCompositeOperation = isLight ? "source-over" : "lighter";

      for (let i = 0; i < dripEmbers.length; i++) {
        const e = dripEmbers[i];
        e.offsetY += e.speed;
        if (e.offsetY > 1) {
          e.offsetY = 0;
          e.offsetX = (Math.random() - 0.5) * 24;
        }
        const ex = cx + e.offsetX * (0.25 + e.offsetY * 0.9) + Math.sin(tSec * 1.5 + e.phase) * 2.5;
        const ey = dripTop + e.offsetY * dripLen;
        const ea = (1 - e.offsetY) * 0.72;
        hctx.fillStyle = isLight
          ? (i % 2 === 0 ? `rgba(255, 255, 255, ${ea.toFixed(3)})` : `rgba(58, 112, 164, ${(ea * 0.6).toFixed(3)})`)
          : `rgba(255, 210, 140, ${ea.toFixed(3)})`;
        hctx.beginPath();
        hctx.arc(ex, ey, e.size * (1 - e.offsetY * 0.45), 0, Math.PI * 2);
        hctx.fill();
      }

      for (let i = 0; i < orbitParticles.length; i++) {
        const p = orbitParticles[i];
        p.angle += p.speed;
        const rNow = p.baseDist + Math.sin(p.angle * 3 + i) * 2;
        const px = cx + Math.cos(p.angle) * rNow;
        const py = cy + Math.sin(p.angle) * rNow * p.ecc;
        if (px < -10 || px > w + 10 || py < -10 || py > h + 10) continue;
        hctx.fillStyle = isLight
          ? (i % 2 === 0
              ? `rgba(255, 255, 255, ${(p.alpha * 0.92).toFixed(3)})`
              : `rgba(52, 102, 152, ${(p.alpha * 0.5).toFixed(3)})`)
          : `hsla(${p.hue}, 92%, 64%, ${p.alpha.toFixed(3)})`;
        hctx.beginPath();
        hctx.arc(px, py, p.size, 0, Math.PI * 2);
        hctx.fill();
      }
      hctx.restore();
    }

    function drawForegroundFX(isLight) {
      const hasFX = devourPts.length > 0 || shards.length > 0 || rings.length > 0;
      if (!hasFX) {
        if (fxDirty) {
          fctx.clearRect(0, 0, w, h);
          fxDirty = false;
        }
        return;
      }
      fxDirty = true;
      fctx.clearRect(0, 0, w, h);
      fctx.save();
      fctx.globalCompositeOperation = isLight ? "source-over" : "lighter";

      // 1. 翻页时的静谧层流光丝（顺着翻页方向如水般缓缓流淌，无凌乱炸裂感）
      for (let i = devourPts.length - 1; i >= 0; i--) {
        const d = devourPts[i];
        d.px = d.x;
        d.py = d.y;
        d.driftPhase += 0.045;
        d.x += Math.sin(d.driftPhase) * d.driftAmp;
        d.y += d.vy;
        d.vy *= 0.985;
        d.life -= d.decay;

        if (d.life <= 0) {
          devourPts.splice(i, 1);
          continue;
        }

        // 平滑的钟形显隐曲线：柔和浮现再悄然融化
        const fade = Math.sin(d.life * Math.PI);
        const alpha = Math.max(0, fade * 0.55);
        fctx.strokeStyle = isLight
          ? `rgba(62, 114, 166, ${(alpha * 0.58).toFixed(3)})`
          : `hsla(${d.hue}, 92%, ${d.light}%, ${alpha.toFixed(3)})`;
        fctx.lineWidth = Math.max(0.5, d.size * fade);
        fctx.lineCap = "round";
        fctx.beginPath();
        fctx.moveTo(d.px, d.py);
        fctx.lineTo(d.x, d.y + d.vy * 2.2);
        fctx.stroke();
      }

      // 2. 鼠标光碎屑（深色炽金赤红；浅色碎月银青）
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.vx *= s.drag;
        s.vy = s.vy * s.drag - 0.015;
        s.x += s.vx;
        s.y += s.vy;
        s.life -= s.decay;
        s.twinkle += 0.25;
        if (s.life <= 0) {
          shards.splice(i, 1);
          continue;
        }
        const alpha = Math.max(0, s.life * (0.72 + Math.sin(s.twinkle) * 0.28));
        const radius = Math.max(0.4, s.size * s.life);

        fctx.save();
        fctx.translate(s.x, s.y);
        if (s.isDiamond) {
          fctx.rotate(s.angle);
          fctx.fillStyle = isLight
            ? `rgba(46, 98, 148, ${(alpha * 0.72).toFixed(3)})`
            : `hsla(${s.hue}, 98%, ${s.light}%, ${alpha.toFixed(3)})`;
          fctx.beginPath();
          fctx.moveTo(radius * 2.3, 0);
          fctx.lineTo(0, radius * 0.65);
          fctx.lineTo(-radius * 2.3, 0);
          fctx.lineTo(0, -radius * 0.65);
          fctx.closePath();
          fctx.fill();
        } else {
          fctx.fillStyle = isLight
            ? `rgba(110, 162, 212, ${(alpha * 0.78).toFixed(3)})`
            : `hsla(${s.hue}, 96%, ${s.light}%, ${alpha.toFixed(3)})`;
          fctx.beginPath();
          fctx.arc(0, 0, radius, 0, Math.PI * 2);
          fctx.fill();
        }
        fctx.restore();
      }

      // 3. 点击波纹（深色炽金；浅色月影水波）
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.r += (rg.maxR - rg.r) * 0.14;
        rg.life -= 0.04;
        if (rg.life <= 0) {
          rings.splice(i, 1);
          continue;
        }
        fctx.strokeStyle = isLight
          ? `rgba(54, 106, 156, ${(rg.life * 0.52).toFixed(3)})`
          : `rgba(255, 198, 122, ${(rg.life * 0.66).toFixed(3)})`;
        fctx.lineWidth = 1.4 * rg.life;
        fctx.beginPath();
        fctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        fctx.stroke();
      }
      fctx.restore();
    }

    function loop(now) {
      requestAnimationFrame(loop);
      if (!eclipseEnabled) {
        bctx.clearRect(0, 0, w, h);
        hctx.clearRect(0, 0, w, h);
        fctx.clearRect(0, 0, w, h);
        return;
      }
      const isLight = root.getAttribute("data-theme") === "light";
      // 背景微尘限频 ~32fps（极低 GPU 负载，完全无闪烁）；前景鼠标碎屑保持 60fps 丝滑跟手
      if (now - lastBgFrame >= 30) {
        lastBgFrame = now;
        drawBgAtmosphere(now, isLight);
        drawHeroEclipse(now, isLight);
      }
      drawForegroundFX(isLight);
    }

    function updateEclipseBtn() {
      const label = root.getAttribute("data-theme") === "light" ? "白月" : "日蚀";
      if (eclipseToggle) eclipseToggle.textContent = eclipseEnabled ? label : `${label}·关`;
      syncSlideVisuals(currentSlide);
    }

    eclipseToggle?.addEventListener("click", () => {
      eclipseEnabled = !eclipseEnabled;
      updateEclipseBtn();
    });

    resize();
    updateEclipseBtn();
    requestAnimationFrame(loop);
  }

  // ---------- 抖音式阻尼全屏翻页引擎（滚轮惯性防抖 + 橡胶阻尼拖拽 + 日蚀吞噬衔接） ----------
  const deck = document.getElementById("deck");
  const deckTrack = document.getElementById("deckTrack");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const railItems = Array.from(document.querySelectorAll(".rail-item"));

  let isAnimating = false;
  let wheelAccum = 0;
  let wheelResetTimer = null;
  let lockTimer = null;

  function isDesktopDeckMode() {
    return window.innerWidth > 960 && window.innerHeight > 560;
  }

  function applyTrackOffset(extraPx = 0, immediate = false) {
    if (!deckTrack || !isDesktopDeckMode()) return;
    deckTrack.classList.toggle("is-dragging", immediate);
    const baseY = -currentSlide * window.innerHeight;
    deckTrack.style.transform = `translate3d(0, ${(baseY + extraPx).toFixed(1)}px, 0)`;
  }

  function goToSlide(targetIndex) {
    const clamped = Math.max(0, Math.min(slides.length - 1, targetIndex));
    if (!isDesktopDeckMode()) {
      slides[clamped]?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (clamped === currentSlide) {
      applyTrackOffset(0, false);
      return;
    }

    const prevIndex = currentSlide;
    const dir = clamped > prevIndex ? 1 : -1;
    const leavingEl = slides[prevIndex];
    const enteringEl = slides[clamped];

    // 1. 触发离场页被日蚀吞噬并消散成粒子！
    triggerDevourFX(leavingEl, dir);

    slides.forEach((s) => s.classList.remove("is-devour-up", "is-devour-down", "is-from-top"));
    leavingEl.classList.remove("is-active");
    leavingEl.classList.add(dir > 0 ? "is-devour-up" : "is-devour-down");

    if (dir < 0) enteringEl.classList.add("is-from-top");

    // 2. 更新索引并执行抖音式阻尼位移
    currentSlide = clamped;
    isAnimating = true;
    wheelAccum = 0;
    railItems.forEach((r, i) => r.classList.toggle("active", i === currentSlide));
    syncSlideVisuals(currentSlide);

    requestAnimationFrame(() => {
      applyTrackOffset(0, false);
      requestAnimationFrame(() => {
        enteringEl.classList.remove("is-from-top");
        enteringEl.classList.add("is-active");
      });
    });

    clearTimeout(lockTimer);
    lockTimer = setTimeout(() => {
      leavingEl.classList.remove("is-devour-up", "is-devour-down");
      isAnimating = false;
    }, 860);
  }

  // 滚轮事件：去掉微动抖动，静默累积到达阈值后如水流般一整页丝滑流淌切换
  window.addEventListener(
    "wheel",
    (e) => {
      if (!isDesktopDeckMode()) return;
      e.preventDefault();
      if (isAnimating) return;

      wheelAccum += e.deltaY;
      clearTimeout(wheelResetTimer);

      const atEdge =
        (currentSlide === 0 && wheelAccum < 0) ||
        (currentSlide === slides.length - 1 && wheelAccum > 0);

      if (!atEdge && Math.abs(wheelAccum) >= 42) {
        goToSlide(currentSlide + (wheelAccum > 0 ? 1 : -1));
        return;
      }

      wheelResetTimer = setTimeout(() => {
        wheelAccum = 0;
      }, 120);
    },
    { passive: false }
  );

  // 触摸滑动（同样具备抖音跟手拖拽 + 阻尼回弹）
  let touchStartY = 0;
  let touchStartTime = 0;
  let isTouching = false;

  deck?.addEventListener(
    "touchstart",
    (e) => {
      if (!isDesktopDeckMode() || e.target.closest("input[type='range']")) return;
      isTouching = true;
      touchStartY = e.touches[0].clientY;
      touchStartTime = performance.now();
    },
    { passive: true }
  );

  deck?.addEventListener(
    "touchmove",
    (e) => {
      if (!isTouching || isAnimating) return;
      const dy = e.touches[0].clientY - touchStartY;
      const atEdge = (currentSlide === 0 && dy > 0) || (currentSlide === slides.length - 1 && dy < 0);
      applyTrackOffset(dy * (atEdge ? 0.24 : 0.62), true);
    },
    { passive: true }
  );

  deck?.addEventListener("touchend", (e) => {
    if (!isTouching) return;
    isTouching = false;
    if (isAnimating) return;
    const dy = e.changedTouches[0].clientY - touchStartY;
    const dt = Math.max(1, performance.now() - touchStartTime);
    const velocity = Math.abs(dy) / dt;
    if (Math.abs(dy) > 64 || velocity > 0.42) {
      goToSlide(currentSlide + (dy < 0 ? 1 : -1));
    } else {
      applyTrackOffset(0, false);
    }
  });

  window.addEventListener("resize", () => applyTrackOffset(0, true));

  document.querySelectorAll("[data-goto]").forEach((btn) => {
    btn.addEventListener("click", () => goToSlide(Number(btn.dataset.goto)));
  });

  document.querySelectorAll('a[href^="#slide-"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      const id = link.getAttribute("href").slice(1);
      const idx = slides.findIndex((s) => s.id === id);
      if (idx >= 0) {
        e.preventDefault();
        goToSlide(idx);
      }
    });
  });

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || isAnimating) return;
    if (e.key === "ArrowDown" || e.key === "PageDown") {
      e.preventDefault();
      goToSlide(currentSlide + 1);
    } else if (e.key === "ArrowUp" || e.key === "PageUp") {
      e.preventDefault();
      goToSlide(currentSlide - 1);
    }
  });

  // ---------- 1:1 竖版 3D 猎人执照（正反两面均支持 3D 悬停倾斜与全息光泽） ----------
  const licenseScene = document.getElementById("licenseScene");
  const licenseCard = document.getElementById("licenseCard");
  const foilGlare = document.getElementById("foilGlare");
  const foilGlareBack = document.getElementById("foilGlareBack");
  const flipToggleBtn = document.getElementById("flipToggleBtn");

  let isFlipped = false;
  let isFlipping = false;
  let flipEndTimer = null;

  function setFlipped(next) {
    isFlipped = next;
    isFlipping = true;
    if (!licenseCard) return;
    licenseCard.classList.toggle("is-flipped", isFlipped);
    licenseCard.setAttribute("aria-pressed", String(isFlipped));
    licenseCard.style.transition = "transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)";
    licenseCard.style.transform = isFlipped ? "rotateY(180deg)" : "";
    flipToggleBtn?.classList.toggle("is-flipped", isFlipped);
    clearTimeout(flipEndTimer);
    flipEndTimer = setTimeout(() => {
      isFlipping = false;
    }, 560);
  }

  licenseCard?.addEventListener("click", (e) => {
    if (e.target.closest("[data-stop-flip='true']")) return;
    setFlipped(!isFlipped);
  });

  licenseCard?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setFlipped(!isFlipped);
    }
  });

  flipToggleBtn?.addEventListener("click", () => setFlipped(!isFlipped));

  licenseScene?.addEventListener("mousemove", (e) => {
    if (!licenseCard || isFlipping) return;
    const rect = licenseScene.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotY = (px - 0.5) * 18;
    const rotX = (0.5 - py) * 14;
    const baseY = isFlipped ? 180 : 0;
    // 跟随鼠标时直接取消 CSS 过渡，避免每帧重启 transition 造成 3D 卡片闪烁
    licenseCard.style.transition = "none";
    licenseCard.style.transform = `rotateX(${rotX.toFixed(2)}deg) rotateY(${(baseY + rotY).toFixed(2)}deg)`;
    if (foilGlare) {
      foilGlare.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      foilGlare.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    }
    if (foilGlareBack) {
      foilGlareBack.style.setProperty("--mx", `${(100 - px * 100).toFixed(1)}%`);
      foilGlareBack.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    }
  });

  licenseScene?.addEventListener("mouseleave", () => {
    if (!licenseCard) return;
    licenseCard.style.transition = "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)";
    licenseCard.style.transform = isFlipped ? "rotateY(180deg)" : "";
  });

  document.querySelectorAll(".card-modes .mode-link").forEach((btn) => {
    btn.addEventListener("click", () => {
      setLicenseVariant(btn.dataset.variant);
    });
  });

  // ---------- 01 招采阶段切换 ----------
  const pivotCopy = {
    v0: "一键生成整本标书被甲方否决：无法核对原文，改一段易串坏整章。",
    v1: "拆成六环节人机协同：原文对照、选区改写、候选稿采纳，AI 起草、业务拍板。",
    v2: "按试用反馈优先修解析（错字 17.66% → 0.28%）与三级目录生成。"
  };
  const pivotReadout = document.getElementById("pivotReadout");

  document.querySelectorAll(".seg-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stage = btn.dataset.stage;
      if (!pivotCopy[stage] || !pivotReadout) return;
      document.querySelectorAll(".seg-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", String(active));
      });
      pivotReadout.textContent = pivotCopy[stage];
    });
  });

  // ---------- 02 织机防剧透滑块 ----------
  const zhijiSlider = document.getElementById("zhijiSlider");
  const zhijiBadge = document.getElementById("zhijiChapterBadge");
  const spCard1 = document.getElementById("spCard1");
  const spPill1 = document.getElementById("spPill1");
  const spDesc1 = document.getElementById("spDesc1");
  const spCard2 = document.getElementById("spCard2");
  const spPill2 = document.getElementById("spPill2");
  const spDesc2 = document.getElementById("spDesc2");
  const spCard3 = document.getElementById("spCard3");
  const spPill3 = document.getElementById("spPill3");
  const spDesc3 = document.getElementById("spDesc3");

  function updateZhiji(ch) {
    if (zhijiBadge) zhijiBadge.textContent = `第 ${ch} 章 / 84`;
    if (ch < 38) {
      spPill1.textContent = "潜伏中";
      spDesc1.textContent = "第 1 章出场，未暴露身份";
      spCard1.classList.remove("is-unlocked");
    } else {
      spPill1.textContent = "第 38 章已暴露";
      spDesc1.textContent = "雨夜交手受重伤，后续不可再当无名小卒写";
      spCard1.classList.add("is-unlocked");
    }

    if (ch < 18) {
      spPill2.textContent = "第 18 章前屏蔽";
      spDesc2.textContent = "尚未出场，当前上下文对 AI 隐藏";
      spCard2.classList.add("is-locked");
      spCard2.classList.remove("is-unlocked");
    } else if (ch < 52) {
      spPill2.textContent = "已埋下";
      spDesc2.textContent = "第 18 章埋线，第 52 章回收";
      spCard2.classList.remove("is-locked", "is-unlocked");
    } else {
      spPill2.textContent = "第 52 章已回收";
      spDesc2.textContent = "编号来源已揭晓，正文可直接引用";
      spCard2.classList.remove("is-locked");
      spCard2.classList.add("is-unlocked");
    }

    if (ch < 55) {
      spPill3.textContent = "第 55 章前屏蔽";
      spDesc3.textContent = "对 AI 隐藏，防提前剧透";
      spCard3.classList.add("is-locked");
      spCard3.classList.remove("is-unlocked");
    } else {
      spPill3.textContent = "已解锁 · 可引用";
      spDesc3.textContent = "第 55 章真相大白，AI 可推进终局";
      spCard3.classList.remove("is-locked");
      spCard3.classList.add("is-unlocked");
    }
  }

  zhijiSlider?.addEventListener("input", () => updateZhiji(Number(zhijiSlider.value)));
  updateZhiji(24);

  // ---------- 03 响一声迷你手机 ----------
  const contacts = [
    { avatar: "女", name: "闺女 · 小琳", note: "昨天晚上" },
    { avatar: "儿", name: "儿子 · 阿明", note: "3 天前" },
    { avatar: "伴", name: "老伴", note: "今天上午" }
  ];
  let contactIdx = 0;
  let ringTimer = null;

  const mpAvatar = document.getElementById("mpAvatar");
  const mpName = document.getElementById("mpName");
  const mpNote = document.getElementById("mpNote");
  const mpPager = document.getElementById("mpPager");
  const mpCallBtn = document.getElementById("mpCallBtn");
  const mpCallText = document.getElementById("mpCallText");

  function renderContact() {
    const c = contacts[contactIdx];
    mpAvatar.textContent = c.avatar;
    mpName.textContent = c.name;
    mpNote.textContent = c.note;
    mpPager.textContent = `${contactIdx + 1} / ${contacts.length}`;
  }

  document.getElementById("mpPrev")?.addEventListener("click", () => {
    contactIdx = (contactIdx - 1 + contacts.length) % contacts.length;
    renderContact();
  });

  document.getElementById("mpNext")?.addEventListener("click", () => {
    contactIdx = (contactIdx + 1) % contacts.length;
    renderContact();
  });

  mpCallBtn?.addEventListener("click", () => {
    const c = contacts[contactIdx];
    mpCallBtn.classList.add("is-ringing");
    mpCallText.textContent = `正在呼叫 ${c.name}…`;
    clearTimeout(ringTimer);
    ringTimer = setTimeout(() => {
      mpCallBtn.classList.remove("is-ringing");
      mpCallText.textContent = "拨打电话";
    }, 1800);
  });

  // ---------- 04 火灾监控部署切换 ----------
  const fireModelTitle = document.getElementById("fireModelTitle");
  const fireModelSub = document.getElementById("fireModelSub");

  document.querySelectorAll("[data-fire-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.dataset.fireMode;
      document.querySelectorAll("[data-fire-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      if (mode === "edge") {
        fireModelTitle.textContent = "本地 4B 复核";
        fireModelSub.textContent = "12GB · 视频不出小区";
      } else {
        fireModelTitle.textContent = "云端模型复核";
        fireModelSub.textContent = "统一接口预留 · 平滑切换";
      }
    });
  });

  // ---------- 05 能力六边形 ----------
  const axes = [
    {
      idx: "01 / 06",
      title: "需求界定",
      proofs: [
        { proj: "01 招采", fact: "V0 一键成稿被否后重构为六环节工作台", slide: 1 },
        { proj: "04 火灾", fact: "收敛为隐私、12G 显存与 25s 响应边界", slide: 4 },
        { proj: "03 响一声", fact: "不跟微信拼视频，退回真实电话", slide: 3 }
      ]
    },
    {
      idx: "02 / 06",
      title: "Agent 成本",
      proofs: [
        { proj: "01 招采", fact: "主动取证贵 6.5×，仅高风险章节启用", slide: 1 },
        { proj: "02 织机", fact: "15+ 条规则检查全走 0-LLM", slide: 2 },
        { proj: "04 火灾", fact: "视觉初筛 + 本地 4B，12G 扛 8 路并发", slide: 4 }
      ]
    },
    {
      idx: "03 / 06",
      title: "交互原型",
      proofs: [
        { proj: "03 响一声", fact: "老人端两步操作 + WCAG 2.2 原型", slide: 3 },
        { proj: "02 织机", fact: "截至第 N 章防剧透滑块与划词百科", slide: 2 },
        { proj: "01 招采", fact: "原文同屏对照、选区改写与采纳", slide: 1 }
      ]
    },
    {
      idx: "04 / 06",
      title: "评测调优",
      proofs: [
        { proj: "01 招采", fact: "错字 17.66% → 0.28%，响应 86.5% → 94.6%", slide: 1 },
        { proj: "04 火灾", fact: "1,920 条错例微调，误报 13.33% → 3.33%", slide: 4 },
        { proj: "02 织机", fact: "84 章长篇连续回归压测", slide: 2 }
      ]
    },
    {
      idx: "05 / 06",
      title: "工程落地",
      proofs: [
        { proj: "02 织机", fact: "TypeScript + Vue 3 + SQLite 独立开源", slide: 2 },
        { proj: "03 响一声", fact: "黑客松双端线上 Demo 与设计规范页", slide: 3 },
        { proj: "01 招采", fact: "首版代码落地并部署至甲方内网试用", slide: 1 }
      ]
    },
    {
      idx: "06 / 06",
      title: "跨方推进",
      proofs: [
        { proj: "04 火灾", fact: "对齐外部平台团队，定死推送与补传协议", slide: 4 },
        { proj: "01 招采", fact: "按业务试用反馈重排解析与目录优先级", slide: 1 },
        { proj: "05 地铁", fact: "模拟故障过车实测 95.8% 检出交付", slide: 4 }
      ]
    }
  ];

  const ndIdx = document.getElementById("ndIdx");
  const ndTitle = document.getElementById("ndTitle");
  const ndProofs = document.getElementById("ndProofs");
  const nenNodes = document.querySelectorAll(".nen-node");

  function renderNen(index) {
    const item = axes[index];
    if (!item) return;
    nenNodes.forEach((n, i) => n.classList.toggle("active", i === index));
    ndIdx.textContent = item.idx;
    ndTitle.textContent = item.title;
    ndProofs.innerHTML = item.proofs
      .map(
        (p) => `
        <li>
          <a href="#slide-${p.slide}" data-jump-slide="${p.slide}">
            <span class="pl-body">
              <span class="pl-proj">${p.proj}</span>
              <span class="pl-fact">${p.fact}</span>
            </span>
            <span class="pl-arrow">→</span>
          </a>
        </li>`
      )
      .join("");

    ndProofs.querySelectorAll("[data-jump-slide]").forEach((a) => {
      a.addEventListener("click", (e) => {
        e.preventDefault();
        goToSlide(Number(a.dataset.jumpSlide));
      });
    });
  }

  nenNodes.forEach((node) => {
    const idx = Number(node.dataset.axis);
    node.addEventListener("click", () => renderNen(idx));
    node.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        renderNen(idx);
      }
    });
  });

  renderNen(0);
})();
