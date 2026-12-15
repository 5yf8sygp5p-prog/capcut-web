// Real-time Multi-Track Canvas Compositor Engine (modeled on CapCut Web vesdk/lv-components)
class CapCutCompositor {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.offscreen = document.createElement("canvas");
    this.offCtx = this.offscreen.getContext("2d");
    this.aspectRatio = "16:9";
    this.setAspectRatio("16:9");
  }

  setAspectRatio(ratio) {
    this.aspectRatio = ratio;
    const dims = {
      "16:9": { w: 1280, h: 720 },
      "9:16": { w: 720, h: 1280 },
      "1:1": { w: 960, h: 960 },
      "4:3": { w: 1200, h: 900 }
    }[ratio] || { w: 1280, h: 720 };
    this.canvas.width = dims.w;
    this.canvas.height = dims.h;
    this.offscreen.width = dims.w;
    this.offscreen.height = dims.h;
  }

  buildCssFilter(adjust = {}) {
    const b = 100 + Number(adjust.brightness || 0);
    const c = 100 + Number(adjust.contrast || 0);
    const s = Math.max(0, 100 + Number(adjust.saturation || 0));
    const sep = Math.max(0, Number(adjust.sepia || 0));
    const hue = Number(adjust.tint || 0);
    return `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${sep}%) hue-rotate(${hue}deg)`;
  }

  renderProceduralScene(ctx, w, h, clip, localTime) {
    const theme = clip.proceduralTheme || "arctic";
    const t = localTime;
    ctx.save();

    if (theme === "arctic") {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#061426");
      grad.addColorStop(0.55, "#0e3a5c");
      grad.addColorStop(1, "#071d30");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Aurora Borealis waves
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(0, h * 0.25);
        for (let x = 0; x <= w; x += 32) {
          const y =
            h * (0.18 + i * 0.06) +
            Math.sin(x * 0.006 + t * (1.2 + i * 0.3) + i) * 34;
          ctx.lineTo(x, y);
        }
        ctx.strokeStyle =
          i === 0
            ? "rgba(0, 229, 255, 0.28)"
            : i === 1
            ? "rgba(46, 204, 113, 0.22)"
            : "rgba(168, 85, 247, 0.18)";
        ctx.lineWidth = 28;
        ctx.stroke();
      }

      // Icebergs & Ice Hole
      ctx.fillStyle = "#bae6fd";
      ctx.beginPath();
      ctx.moveTo(w * 0.08, h * 0.58);
      ctx.lineTo(w * 0.22, h * 0.34);
      ctx.lineTo(w * 0.36, h * 0.58);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.moveTo(w * 0.65, h * 0.58);
      ctx.lineTo(w * 0.78, h * 0.3);
      ctx.lineTo(w * 0.92, h * 0.58);
      ctx.closePath();
      ctx.fill();

      // Frozen surface
      ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
      ctx.fillRect(0, h * 0.58, w, h * 0.42);

      // Ice fishing hole
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.76, w * 0.17, h * 0.09, 0, 0, Math.PI * 2);
      ctx.fillStyle = "#031525";
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#38bdf8";
      ctx.stroke();

      // Animated Ripples in Ice Hole
      const rippleR = ((t * 45) % (w * 0.15));
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.76, rippleR, rippleR * 0.5, 0, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (theme === "cyber") {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, "#120428");
      grad.addColorStop(0.5, "#1f093d");
      grad.addColorStop(1, "#05192d");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Neon Sun
      const sunGrad = ctx.createLinearGradient(0, h * 0.2, 0, h * 0.55);
      sunGrad.addColorStop(0, "#ff005c");
      sunGrad.addColorStop(1, "#facc15");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, Math.min(w, h) * 0.18, 0, Math.PI * 2);
      ctx.fill();

      // Perspective Synthwave Grid
      ctx.strokeStyle = "rgba(0, 229, 255, 0.4)";
      ctx.lineWidth = 1.5;
      const horizon = h * 0.56;
      for (let i = -10; i <= 10; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.5 + i * 25, horizon);
        ctx.lineTo(w * 0.5 + i * 180, h);
        ctx.stroke();
      }
      const offset = (t * 60) % 40;
      for (let y = horizon + offset; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    } else {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.7);
      grad.addColorStop(0, "#1e293b");
      grad.addColorStop(1, "#090d16");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    // Scene Label Watermark (Subtle)
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.font = "600 14px Inter, sans-serif";
    ctx.fillText(`🎬 ${clip.name} • ${localTime.toFixed(2)}s`, 24, 34);
    ctx.restore();
  }

  drawVideoOrProceduralClip(targetCtx, clip, playheadTime, activeFilterAdjust) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const localTime = Math.max(0, playheadTime - clip.start) * (clip.speed || 1) + (clip.trimStart || 0);

    // Combine clip adjustments with any active FX/Filter track adjustments
    const combinedAdjust = {
      brightness: (clip.adjust?.brightness || 0) + (activeFilterAdjust?.brightness || 0),
      contrast: (clip.adjust?.contrast || 0) + (activeFilterAdjust?.contrast || 0),
      saturation: (clip.adjust?.saturation || 0) + (activeFilterAdjust?.saturation || 0),
      temp: (clip.adjust?.temp || 0) + (activeFilterAdjust?.temp || 0),
      tint: (clip.adjust?.tint || 0) + (activeFilterAdjust?.tint || 0),
      vignette: Math.max(clip.adjust?.vignette || 0, activeFilterAdjust?.vignette || 0),
      sepia: (clip.adjust?.sepia || 0) + (activeFilterAdjust?.sepia || 0)
    };

    targetCtx.save();
    targetCtx.filter = this.buildCssFilter(combinedAdjust);
    targetCtx.globalAlpha = (clip.opacity ?? 100) / 100;

    // Apply transform (position, scale, rotation)
    const cx = w / 2 + (clip.x || 0);
    const cy = h / 2 + (clip.y || 0);
    const scale = (clip.scale ?? 100) / 100;
    const rot = ((clip.rotation || 0) * Math.PI) / 180;

    targetCtx.translate(cx, cy);
    targetCtx.rotate(rot);
    targetCtx.scale(scale, scale);

    if (clip.mediaElement && clip.mediaType === "video") {
      const vid = clip.mediaElement;
      if (vid.readyState >= 2) {
        const vw = vid.videoWidth || w;
        const vh = vid.videoHeight || h;
        const fitScale = Math.min(w / vw, h / vh);
        const dw = vw * fitScale;
        const dh = vh * fitScale;
        targetCtx.drawImage(vid, -dw / 2, -dh / 2, dw, dh);
      } else {
        targetCtx.translate(-w / 2, -h / 2);
        this.renderProceduralScene(targetCtx, w, h, clip, localTime);
      }
    } else if (clip.mediaElement && clip.mediaType === "image") {
      const img = clip.mediaElement;
      const iw = img.naturalWidth || w;
      const ih = img.naturalHeight || h;
      const fitScale = Math.min(w / iw, h / ih);
      const dw = iw * fitScale;
      const dh = ih * fitScale;
      targetCtx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    } else {
      targetCtx.translate(-w / 2, -h / 2);
      this.renderProceduralScene(targetCtx, w, h, clip, localTime);
    }

    targetCtx.restore();

    // Temperature warm/cool overlay
    if (combinedAdjust.temp && Math.abs(combinedAdjust.temp) > 1) {
      targetCtx.save();
      const tempVal = combinedAdjust.temp;
      targetCtx.fillStyle =
        tempVal > 0
          ? `rgba(255, 145, 0, ${Math.min(0.28, tempVal / 160)})`
          : `rgba(0, 160, 255, ${Math.min(0.28, Math.abs(tempVal) / 160)})`;
      targetCtx.globalCompositeOperation = "overlay";
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.restore();
    }

    // Vignette overlay (DefaultAdjustBundle/vignetting_v1)
    if (combinedAdjust.vignette > 0) {
      targetCtx.save();
      const vig = combinedAdjust.vignette / 100;
      const rad = targetCtx.createRadialGradient(
        w / 2, h / 2, Math.min(w, h) * 0.3,
        w / 2, h / 2, Math.max(w, h) * 0.72
      );
      rad.addColorStop(0, "rgba(0,0,0,0)");
      rad.addColorStop(1, `rgba(0,0,0,${Math.min(0.85, vig * 0.85)})`);
      targetCtx.fillStyle = rad;
      targetCtx.fillRect(0, 0, w, h);
      targetCtx.restore();
    }
  }

  applyVisualEffect(ctx, effectClip, playheadTime) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const t = playheadTime - effectClip.start;
    const fxId = effectClip.effectId;

    ctx.save();
    if (fxId === "glitch_rgb") {
      const shift = Math.sin(t * 28) * 10;
      ctx.globalCompositeOperation = "screen";
      ctx.fillStyle = "rgba(255, 0, 92, 0.14)";
      ctx.fillRect(shift, 0, w, h);
      ctx.fillStyle = "rgba(0, 229, 255, 0.14)";
      ctx.fillRect(-shift, 0, w, h);
      // Horizontal glitch slice
      const sliceY = ((t * 310) % h);
      ctx.drawImage(this.canvas, 0, sliceY, w, 28, shift * 1.8, sliceY, w, 28);
    } else if (fxId === "vhs_retro") {
      ctx.fillStyle = "rgba(255, 190, 90, 0.07)";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      for (let y = 0; y < h; y += 6) {
        ctx.fillRect(0, y, w, 2);
      }
      ctx.fillStyle = "#fff";
      ctx.font = "700 22px monospace";
      ctx.fillText("PLAY ▶  VHS 1998", 38, h - 42);
    } else if (fxId === "camera_shake") {
      const dx = Math.sin(t * 42) * 12;
      const dy = Math.cos(t * 36) * 9;
      this.offCtx.clearRect(0, 0, w, h);
      this.offCtx.drawImage(this.canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(this.offscreen, dx, dy, w, h);
    } else if (fxId === "zoom_pulse") {
      const pulse = 1 + Math.abs(Math.sin(t * 6)) * 0.12;
      this.offCtx.clearRect(0, 0, w, h);
      this.offCtx.drawImage(this.canvas, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.translate(w / 2, h / 2);
      ctx.scale(pulse, pulse);
      ctx.drawImage(this.offscreen, -w / 2, -h / 2);
    } else if (fxId === "dreamy_glow") {
      ctx.globalAlpha = 0.35;
      ctx.filter = "blur(12px) brightness(135%)";
      ctx.drawImage(this.canvas, 0, 0);
    } else if (fxId === "letterbox") {
      const barH = Math.round(h * 0.12);
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);
    } else if (fxId === "film_grain") {
      ctx.fillStyle = "rgba(255,255,255,0.06)";
      for (let i = 0; i < 240; i++) {
        const gx = ((i * 997 + Math.floor(t * 1000)) % w);
        const gy = ((i * 613 + Math.floor(t * 777)) % h);
        ctx.fillRect(gx, gy, 2, 2);
      }
    } else if (fxId === "neon_border") {
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 8;
      ctx.shadowColor = "#00e5ff";
      ctx.shadowBlur = 24;
      ctx.strokeRect(16, 16, w - 32, h - 32);
    }
    ctx.restore();
  }

  drawTextOrCaptionClip(ctx, clip, playheadTime, isSelected) {
    const w = this.canvas.width;
    const h = this.canvas.height;
    const rawText = String(clip.text || clip.name || "");
    if (!rawText) return;

    const elapsed = Math.max(0, playheadTime - clip.start);
    const progress = Math.min(1, elapsed / Math.max(0.1, clip.duration));
    const anim = clip.animation || "none";

    let animScale = 1;
    let animOffsetY = 0;
    let visibleText = rawText;

    if (anim === "pop" && elapsed < 0.25) {
      const p = elapsed / 0.25;
      animScale = 0.5 + 0.62 * Math.sin(p * Math.PI * 0.75);
    } else if (anim === "bounce" && elapsed < 0.4) {
      animOffsetY = -Math.abs(Math.sin(elapsed * 22)) * 24 * (1 - elapsed / 0.4);
    } else if (anim === "typewriter") {
      const charCount = Math.max(1, Math.ceil(rawText.length * Math.min(1, elapsed / Math.min(1.2, clip.duration * 0.7))));
      visibleText = rawText.slice(0, charCount);
    }

    const fontSize = Number(clip.fontSize || 40);
    const fontFamily = clip.fontFamily || "Inter, -apple-system, sans-serif";
    const fontWeight = clip.fontWeight || "800";

    const posX = w / 2 + Number(clip.x || 0);
    const defaultY = clip.type === "caption" ? h * 0.84 : h * 0.5;
    const posY = defaultY + Number(clip.y || 0) + animOffsetY;

    ctx.save();
    ctx.translate(posX, posY);
    ctx.scale(((clip.scale ?? 100) / 100) * animScale, ((clip.scale ?? 100) / 100) * animScale);
    ctx.rotate(((clip.rotation || 0) * Math.PI) / 180);
    ctx.globalAlpha = (clip.opacity ?? 100) / 100;

    ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    // Word wrap for long subtitles
    const maxLineWidth = w * 0.82;
    const words = visibleText.split(/\s+/);
    const lines = [];
    let currentLine = "";
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxLineWidth && currentLine) {
        lines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    if (currentLine) lines.push(currentLine);

    const lineHeight = fontSize * 1.28;
    const totalH = lines.length * lineHeight;
    let maxW = 0;
    for (const l of lines) {
      maxW = Math.max(maxW, ctx.measureText(l).width);
    }

    // Store bounding box on clip for canvas click/drag selection
    const padX = 22;
    const padY = 12;
    clip._bounds = {
      cx: posX,
      cy: posY,
      w: maxW + padX * 2,
      h: totalH + padY * 2
    };

    // Draw Background Pill if enabled
    if ((clip.bgOpacity ?? 0.5) > 0.02) {
      ctx.save();
      ctx.fillStyle = clip.bgColor || "#000000";
      ctx.globalAlpha *= Number(clip.bgOpacity ?? 0.5);
      const bw = maxW + padX * 2;
      const bh = totalH + padY * 2;
      ctx.beginPath();
      ctx.roundRect(-bw / 2, -bh / 2, bw, bh, 12);
      ctx.fill();
      ctx.restore();
    }

    // Draw Text Lines (with Karaoke word highlight option)
    const activeWordIndex = Math.floor(progress * words.length);
    let globalWordCounter = 0;

    lines.forEach((line, lineIdx) => {
      const ly = -totalH / 2 + lineIdx * lineHeight + lineHeight / 2;

      if (anim === "karaoke") {
        const lineWords = line.split(/\s+/);
        const fullLineW = ctx.measureText(line).width;
        let cursorX = -fullLineW / 2;
        ctx.textAlign = "left";

        lineWords.forEach((wStr) => {
          const isHighlighted = globalWordCounter <= activeWordIndex;
          globalWordCounter++;

          if ((clip.strokeWidth || 0) > 0) {
            ctx.lineWidth = clip.strokeWidth;
            ctx.strokeStyle = clip.strokeColor || "#000000";
            ctx.lineJoin = "round";
            ctx.strokeText(wStr, cursorX, ly);
          }
          ctx.fillStyle = isHighlighted ? (clip.highlightColor || "#00e5ff") : (clip.color || "#ffffff");
          ctx.fillText(wStr, cursorX, ly);
          cursorX += ctx.measureText(wStr + " ").width;
        });
        ctx.textAlign = "center";
      } else {
        if ((clip.shadowBlur || 0) > 0) {
          ctx.shadowColor = clip.shadowColor || "rgba(0,0,0,0.85)";
          ctx.shadowBlur = clip.shadowBlur;
          ctx.shadowOffsetY = 3;
        }
        if ((clip.strokeWidth || 0) > 0) {
          ctx.lineWidth = clip.strokeWidth;
          ctx.strokeStyle = clip.strokeColor || "#000000";
          ctx.lineJoin = "round";
          ctx.strokeText(line, 0, ly);
        }
        ctx.fillStyle = clip.color || "#ffffff";
        ctx.fillText(line, 0, ly);
      }
    });

    // Draw CapCut Selection Gizmo if selected
    if (isSelected) {
      const bw = maxW + padX * 2 + 8;
      const bh = totalH + padY * 2 + 8;
      ctx.strokeStyle = "#00e5ff";
      ctx.lineWidth = 2;
      ctx.strokeRect(-bw / 2, -bh / 2, bw, bh);

      const corners = [
        [-bw / 2, -bh / 2],
        [bw / 2, -bh / 2],
        [-bw / 2, bh / 2],
        [bw / 2, bh / 2]
      ];
      ctx.fillStyle = "#ffffff";
      for (const [hx, hy] of corners) {
        ctx.beginPath();
        ctx.arc(hx, hy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  renderFrame(state, playheadTime) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#08090c";
    ctx.fillRect(0, 0, w, h);

    const activeClips = state.clips.filter(
      (c) =>
        !state.hiddenTracks?.has(c.trackId) &&
        playheadTime >= c.start &&
        playheadTime <= c.start + c.duration
    );

    // Check active Filter / FX clips on FX1 track
    const activeFxClips = activeClips.filter((c) => c.trackId === "FX1");
    const combinedFilterAdjust = {
      brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0
    };
    for (const fx of activeFxClips) {
      if (fx.adjust) {
        for (const k of Object.keys(combinedFilterAdjust)) {
          combinedFilterAdjust[k] += Number(fx.adjust[k] || 0);
        }
      }
    }

    // 1. Main Video Track (V1) with Transitions
    const v1Clips = activeClips.filter((c) => c.trackId === "V1");
    for (const clip of v1Clips) {
      const elapsed = playheadTime - clip.start;
      const transDur = clip.transitionInDuration || 0;
      const transType = clip.transitionIn || "none";

      this.drawVideoOrProceduralClip(ctx, clip, playheadTime, combinedFilterAdjust);

      if (transType !== "none" && transDur > 0 && elapsed < transDur) {
        const p = elapsed / transDur;
        ctx.save();
        if (transType === "black_fade") {
          ctx.fillStyle = `rgba(0,0,0,${1 - p})`;
          ctx.fillRect(0, 0, w, h);
        } else if (transType === "white_flash") {
          ctx.fillStyle = `rgba(255,255,255,${Math.sin((1 - p) * Math.PI)})`;
          ctx.fillRect(0, 0, w, h);
        } else if (transType === "cross_dissolve") {
          ctx.fillStyle = `rgba(18,18,18,${(1 - p) * 0.65})`;
          ctx.fillRect(0, 0, w, h);
        }
        ctx.restore();
      }
    }

    // 2. PIP / Overlay Track (V2)
    const v2Clips = activeClips.filter((c) => c.trackId === "V2");
    for (const clip of v2Clips) {
      this.drawVideoOrProceduralClip(ctx, clip, playheadTime, combinedFilterAdjust);
    }

    // 3. Apply Visual Effects from FX1 Track
    for (const fxClip of activeFxClips) {
      if (fxClip.effectId) {
        this.applyVisualEffect(ctx, fxClip, playheadTime);
      }
    }

    // 4. Text & Captions Track (T1)
    const textClips = activeClips.filter((c) => c.trackId === "T1");
    for (const clip of textClips) {
      this.drawTextOrCaptionClip(
        ctx,
        clip,
        playheadTime,
        state.selectedClipId === clip.id
      );
    }
  }
}

window.CapCutCompositor = CapCutCompositor;
