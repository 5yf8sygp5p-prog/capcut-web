// SRT / VTT Parser, Exporter & Procedural Media Generator for CapCut Web Clone
window.SRTUtils = {
  parseTime(timeStr) {
    if (!timeStr) return 0;
    const cleaned = timeStr.trim().replace(",", ".");
    const parts = cleaned.split(":");
    if (parts.length === 3) {
      return (
        parseInt(parts[0], 10) * 3600 +
        parseInt(parts[1], 10) * 60 +
        parseFloat(parts[2])
      );
    }
    if (parts.length === 2) {
      return parseInt(parts[0], 10) * 60 + parseFloat(parts[1]);
    }
    return parseFloat(cleaned) || 0;
  },

  formatSrtTime(seconds) {
    const s = Math.max(0, Number(seconds) || 0);
    const hrs = Math.floor(s / 3600);
    const mins = Math.floor((s % 3600) / 60);
    const secs = Math.floor(s % 60);
    const ms = Math.round((s - Math.floor(s)) * 1000);
    const pad = (n, len = 2) => String(n).padStart(len, "0");
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)},${pad(ms, 3)}`;
  },

  formatTimecode(seconds, fps = 30) {
    const s = Math.max(0, Number(seconds) || 0);
    const mins = Math.floor(s / 60);
    const secs = Math.floor(s % 60);
    const frames = Math.floor((s - Math.floor(s)) * fps);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(mins)}:${pad(secs)}:${pad(frames)}`;
  },

  parseSRT(srtText) {
    if (!srtText || typeof srtText !== "string") return [];
    const blocks = srtText
      .replace(/\r\n/g, "\n")
      .replace(/\r/g, "\n")
      .trim()
      .split(/\n\s*\n/);
    const entries = [];
    for (const block of blocks) {
      const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) continue;
      let timeLineIdx = 0;
      if (lines[0] && !lines[0].includes("-->") && lines[1] && lines[1].includes("-->")) {
        timeLineIdx = 1;
      }
      const timeLine = lines[timeLineIdx];
      if (!timeLine || !timeLine.includes("-->")) continue;
      const [startRaw, endRaw] = timeLine.split("-->");
      const start = this.parseTime(startRaw);
      const end = Math.max(start + 0.4, this.parseTime(endRaw));
      const text = lines.slice(timeLineIdx + 1).join("\n").replace(/<[^>]+>/g, "");
      if (text) {
        entries.push({ start, end, duration: +(end - start).toFixed(2), text });
      }
    }
    return entries;
  },

  exportSRT(clips) {
    const sorted = [...clips]
      .filter((c) => c.type === "caption" || c.type === "text")
      .sort((a, b) => a.start - b.start);
    return sorted
      .map((clip, idx) => {
        const startStr = this.formatSrtTime(clip.start);
        const endStr = this.formatSrtTime(clip.start + clip.duration);
        return `${idx + 1}\n${startStr} --> ${endStr}\n${clip.text || clip.name}\n`;
      })
      .join("\n");
  },

  generateWaveform(seedStr, barCount = 48) {
    let hash = 2166136261;
    const str = String(seedStr || "capcut");
    for (let i = 0; i < str.length; i++) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const bars = [];
    for (let i = 0; i < barCount; i++) {
      hash ^= i * 2654435761;
      hash = Math.imul(hash, 1597334677);
      const norm = ((hash >>> 0) % 100) / 100;
      const wave = 0.2 + 0.75 * Math.abs(Math.sin(i * 0.45) * 0.6 + norm * 0.4);
      bars.push(+wave.toFixed(2));
    }
    return bars;
  }
};
