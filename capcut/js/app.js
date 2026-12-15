// Main CapCut Web 2.0 Application Controller (Vietnamese Localization + Multi-Theme Pastel Bento UI)
(function () {
  const TRACKS = [
    { id: "T1", nameVi: "Chữ & Phụ đề", nameEn: "Text / Sub", badge: "T1", color: "#e06d62" },
    { id: "FX1", nameVi: "Hiệu ứng & Màu", nameEn: "Effects / LUT", badge: "FX", color: "#db2777" },
    { id: "V2", nameVi: "Lớp phủ PIP", nameEn: "Overlay PIP", badge: "PIP", color: "#8b5cf6" },
    { id: "V1", nameVi: "Video chính", nameEn: "Main Video", badge: "V1", color: "#6c5ce7" },
    { id: "A1", nameVi: "Âm thanh / Dub", nameEn: "Audio / Dub", badge: "A1", color: "#557149" }
  ];

  const I18N = {
    vi: {
      nav_media: "Đa phương tiện",
      nav_captions: "Phụ đề",
      nav_text: "Văn bản",
      nav_aidub: "Lồng tiếng AI",
      nav_audio: "Âm thanh",
      nav_effects: "Hiệu ứng",
      nav_transitions: "Chuyển cảnh",
      nav_filters: "Bộ lọc màu",
      tab_basic: "Cơ bản",
      tab_adjust: "Chỉnh màu",
      tab_text: "Chữ & Phụ đề",
      tab_audio: "Âm thanh",
      btn_split: "Cắt đôi (B)",
      btn_duplicate: "Nhân bản",
      btn_delete: "Xóa",
      btn_marker: "Đánh dấu",
      btn_export: "Xuất Video",
      tracks_header: "KÊNH DỰNG (5)",
      zoom_label: "Thu phóng",
      ratio_label: "Khung hình:",
      preview_title: "Khung xem trước (Preview)",
      preview_hint: "(Kéo thả trực tiếp phụ đề / lớp phủ trên màn hình)",
      autosaved: "Đã lưu tự động"
    },
    en: {
      nav_media: "Media",
      nav_captions: "Captions",
      nav_text: "Text",
      nav_aidub: "AI Dub",
      nav_audio: "Audio",
      nav_effects: "Effects",
      nav_transitions: "Transitions",
      nav_filters: "Filters",
      tab_basic: "Basic",
      tab_adjust: "Adjust / LUT",
      tab_text: "Text / Sub",
      tab_audio: "Audio",
      btn_split: "Split (B)",
      btn_duplicate: "Duplicate",
      btn_delete: "Delete",
      btn_marker: "Marker",
      btn_export: "Export Video",
      tracks_header: "TRACKS (5)",
      zoom_label: "Zoom",
      ratio_label: "Ratio:",
      preview_title: "Player Preview",
      preview_hint: "(Drag captions / PIP directly on canvas)",
      autosaved: "Auto-saved"
    }
  };

  const PROJECTS_STORAGE_KEY = "capcut_studio_projects_v2";
  const TRASH_STORAGE_KEY = "capcut_studio_trash_v2";

  const state = {
    view: "home",
    homeTab: "projects",
    homeSearch: "",
    currentProjectId: null,
    lang: localStorage.getItem("capcut_lang") || "vi",
    projectTitle: "Dự án chưa đặt tên",
    aspectRatio: "16:9",
    isPlaying: false,
    playhead: 0,
    pxPerSec: 42,
    snapEnabled: true,
    activeNav: "media",
    activeInspectorTab: "basic",
    selectedClipId: null,
    mutedTracks: new Set(),
    hiddenTracks: new Set(),
    lockedTracks: new Set(),
    markers: [],
    mediaLibrary: [],
    clips: [],
    history: [],
    historyIndex: -1
  };

  function loadStoredList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {}
  }

  function serializeClips(clips) {
    return clips.map((c) => {
      const copy = { ...c };
      delete copy.mediaElement;
      delete copy._bounds;
      return copy;
    });
  }

  function formatProjectDate(ts) {
    const d = new Date(ts || Date.now());
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function saveCurrentProject() {
    if (!state.currentProjectId) return;
    const list = loadStoredList(PROJECTS_STORAGE_KEY);
    const totalDur = state.clips.reduce((m, c) => Math.max(m, (c.start || 0) + (c.duration || 0)), 0);
    const record = {
      id: state.currentProjectId,
      title: state.projectTitle || "Dự án chưa đặt tên",
      aspectRatio: state.aspectRatio || "16:9",
      duration: +totalDur.toFixed(1),
      clipCount: state.clips.length,
      updatedAt: Date.now(),
      markers: state.markers,
      clips: serializeClips(state.clips)
    };
    const idx = list.findIndex((p) => p.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    saveStoredList(PROJECTS_STORAGE_KEY, list);
  }

  function showHomeScreen() {
    togglePlay(false);
    saveCurrentProject();
    state.view = "home";
    document.getElementById("editor-screen")?.classList.add("hidden");
    document.getElementById("home-screen")?.classList.remove("hidden");
    renderHomeProjects();
  }

  function openEditorScreen() {
    state.view = "editor";
    document.getElementById("home-screen")?.classList.add("hidden");
    document.getElementById("editor-screen")?.classList.remove("hidden");
    const titleInput = document.getElementById("project-title-input");
    if (titleInput) titleInput.value = state.projectTitle;
    const ratioSel = document.getElementById("select-aspect-ratio");
    if (ratioSel) ratioSel.value = state.aspectRatio;
    compositor?.setAspectRatio(state.aspectRatio);
    document.querySelectorAll(".sider-menu-item").forEach((b) =>
      b.classList.toggle("active", b.dataset.nav === state.activeNav)
    );
    renderDrawer();
    renderTimeline();
    renderInspector();
    renderViewport();
  }

  function createNewProject(opts = {}) {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const defaultName = `Dự án ${pad(now.getDate())}${pad(now.getMonth() + 1)}_${pad(now.getHours())}${pad(now.getMinutes())}`;

    state.currentProjectId = uid("proj");
    state.projectTitle = opts.title || defaultName;
    state.aspectRatio = opts.aspectRatio || "16:9";
    state.activeNav = opts.openNav || "media";
    state.activeInspectorTab = "basic";
    state.playhead = 0;
    state.selectedClipId = null;
    state.markers = [];
    state.mediaLibrary = [];
    state.clips = [];
    state.history = [];
    state.historyIndex = -1;
    state.mutedTracks.clear();
    state.hiddenTracks.clear();
    state.lockedTracks.clear();

    saveHistory();
    saveCurrentProject();
    openEditorScreen();

    if (opts.initialFiles && opts.initialFiles.length) {
      handleUploadedFiles(opts.initialFiles);
    } else {
      showToast("✨ Đã tạo dự án mới trống — sẵn sàng dựng phim!");
    }
  }

  function openExistingProject(projectId) {
    const list = loadStoredList(PROJECTS_STORAGE_KEY);
    const proj = list.find((p) => p.id === projectId);
    if (!proj) return;

    state.currentProjectId = proj.id;
    state.projectTitle = proj.title || "Dự án chưa đặt tên";
    state.aspectRatio = proj.aspectRatio || "16:9";
    state.activeNav = "media";
    state.activeInspectorTab = "basic";
    state.playhead = 0;
    state.selectedClipId = null;
    state.markers = Array.isArray(proj.markers) ? proj.markers : [];
    state.mediaLibrary = [];
    state.clips = Array.isArray(proj.clips) ? proj.clips : [];
    state.history = [];
    state.historyIndex = -1;

    saveHistory();
    openEditorScreen();
    showToast(`📂 Đã mở dự án "${state.projectTitle}"`);
  }

  function moveProjectToTrash(projectId) {
    const list = loadStoredList(PROJECTS_STORAGE_KEY);
    const idx = list.findIndex((p) => p.id === projectId);
    if (idx < 0) return;
    const [removed] = list.splice(idx, 1);
    saveStoredList(PROJECTS_STORAGE_KEY, list);
    const trash = loadStoredList(TRASH_STORAGE_KEY);
    trash.unshift({ ...removed, deletedAt: Date.now() });
    saveStoredList(TRASH_STORAGE_KEY, trash);
    renderHomeProjects();
    showToast(`🗑️ Đã chuyển "${removed.title}" vào Thùng rác`);
  }

  function restoreFromTrash(projectId) {
    const trash = loadStoredList(TRASH_STORAGE_KEY);
    const idx = trash.findIndex((p) => p.id === projectId);
    if (idx < 0) return;
    const [restored] = trash.splice(idx, 1);
    delete restored.deletedAt;
    saveStoredList(TRASH_STORAGE_KEY, trash);
    const list = loadStoredList(PROJECTS_STORAGE_KEY);
    list.unshift(restored);
    saveStoredList(PROJECTS_STORAGE_KEY, list);
    renderHomeProjects();
    showToast(`♻️ Đã khôi phục "${restored.title}"`);
  }

  function purgeFromTrash(projectId) {
    const trash = loadStoredList(TRASH_STORAGE_KEY).filter((p) => p.id !== projectId);
    saveStoredList(TRASH_STORAGE_KEY, trash);
    renderHomeProjects();
    showToast("🗑️ Đã xóa vĩnh viễn dự án");
  }

  function renderHomeProjects() {
    const projects = loadStoredList(PROJECTS_STORAGE_KEY);
    const trash = loadStoredList(TRASH_STORAGE_KEY);

    const countBadge = document.getElementById("home-count-badge");
    const trashBadge = document.getElementById("home-trash-badge");
    if (countBadge) countBadge.textContent = String(projects.length);
    if (trashBadge) trashBadge.textContent = String(trash.length);

    document.querySelectorAll("[data-home-tab]").forEach((btn) =>
      btn.classList.toggle("active", btn.dataset.homeTab === state.homeTab)
    );

    const isTrash = state.homeTab === "trash";
    const sourceList = isTrash ? trash : projects;
    const q = (state.homeSearch || "").trim().toLowerCase();
    const filtered = q
      ? sourceList.filter((p) => (p.title || "").toLowerCase().includes(q))
      : sourceList;

    const heading = document.getElementById("home-projects-heading");
    if (heading) {
      heading.textContent = isTrash
        ? `Thùng rác (${filtered.length})`
        : `Dự án (${filtered.length})`;
    }

    const clearBtn = document.getElementById("btn-home-clear-all");
    if (clearBtn) {
      clearBtn.classList.toggle("hidden", sourceList.length === 0);
      clearBtn.textContent = isTrash ? "🗑️ Dọn thùng rác" : "🗑️ Xóa tất cả";
    }

    const container = document.getElementById("home-projects-container");
    if (!container) return;

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="home-empty-state">
          <div class="home-empty-icon">${isTrash ? "🗑️" : "🎬"}</div>
          <div style="font-size:15px;font-weight:800;color:var(--ConstTextInverse);">
            ${isTrash ? "Thùng rác đang trống" : "Chưa có dự án nào"}
          </div>
          <div style="font-size:12px;color:var(--ConstTextInverse3);max-width:340px;line-height:1.5;">
            ${
              isTrash
                ? "Các dự án bạn xóa sẽ nằm ở đây để có thể khôi phục khi cần."
                : "Nhấn nút <strong>+ Tạo dự án</strong> ở trên hoặc kéo thả video vào đây để bắt đầu dựng phim mới."
            }
          </div>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="home-projects-grid">
        ${filtered
          .map(
            (p) => `
          <div class="home-project-card" data-open-project="${p.id}">
            <div class="home-project-thumb">
              <span>🎬</span>
              <span class="home-project-ratio">${escapeHtml(p.aspectRatio || "16:9")}</span>
              ${
                isTrash
                  ? `<button class="home-project-del-btn" data-restore-project="${p.id}" style="right:40px;color:#7c5dfa;" title="Khôi phục">↩</button>
                     <button class="home-project-del-btn" data-purge-project="${p.id}" title="Xóa vĩnh viễn">✕</button>`
                  : `<button class="home-project-del-btn" data-delete-project="${p.id}" title="Xóa dự án">🗑️</button>`
              }
            </div>
            <div class="home-project-info">
              <div class="home-project-name">${escapeHtml(p.title)}</div>
              <div class="home-project-meta">${p.clipCount || 0} đoạn • ${p.duration || 0}s • ${formatProjectDate(p.updatedAt)}</div>
            </div>
          </div>
        `
          )
          .join("")}
      </div>
    `;
  }

  let compositor = null;
  let rafId = null;
  let lastTick = 0;

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || I18N.vi[key] || key;
  }

  function uid(prefix = "clip") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  function getTotalDuration() {
    if (state.clips.length === 0) return 0;
    let maxEnd = 0;
    for (const c of state.clips) {
      maxEnd = Math.max(maxEnd, c.start + c.duration);
    }
    return Math.ceil(maxEnd + 2);
  }

  function applyLanguage(lang, silent = false) {
    state.lang = lang === "en" ? "en" : "vi";
    try {
      localStorage.setItem("capcut_lang", state.lang);
    } catch (_) {}

    const langBtn = document.getElementById("btn-toggle-lang");
    if (langBtn) {
      langBtn.innerHTML = state.lang === "vi" ? "🇻🇳 Tiếng Việt" : "🇬🇧 English";
    }

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) el.textContent = t(key);
    });

    renderDrawer();
    renderTimeline();
    renderInspector();
    if (!silent) {
      showToast(state.lang === "vi" ? "🇻🇳 Đã chuyển sang Tiếng Việt" : "🇬🇧 Switched to English");
    }
  }

  function saveHistory() {
    const snapshot = JSON.stringify(serializeClips(state.clips));
    state.history = state.history.slice(0, state.historyIndex + 1);
    state.history.push(snapshot);
    if (state.history.length > 40) state.history.shift();
    state.historyIndex = state.history.length - 1;
    updateUndoRedoButtons();
    saveCurrentProject();
  }

  function restoreSnapshot(jsonStr) {
    try {
      const parsed = JSON.parse(jsonStr);
      const oldMediaMap = new Map();
      for (const c of state.clips) {
        if (c.mediaElement) oldMediaMap.set(c.id, c.mediaElement);
      }
      state.clips = parsed.map((c) => ({
        ...c,
        mediaElement: oldMediaMap.get(c.id) || null
      }));
      renderTimeline();
      renderInspector();
      renderViewport();
      updateUndoRedoButtons();
    } catch (e) {
      console.error("Failed to restore history:", e);
    }
  }

  function updateUndoRedoButtons() {
    const btnUndo = document.getElementById("btn-undo");
    const btnRedo = document.getElementById("btn-redo");
    if (btnUndo) btnUndo.disabled = state.historyIndex <= 0;
    if (btnRedo) btnRedo.disabled = state.historyIndex >= state.history.length - 1;
  }

  // (Old demo project & workspace dub loader removed — projects start clean)

  function syncMediaElements(forceSeek = false) {
    for (const clip of state.clips) {
      if (!clip.mediaElement) continue;
      const inRange =
        state.playhead >= clip.start &&
        state.playhead <= clip.start + clip.duration &&
        !state.mutedTracks.has(clip.trackId);

      const targetTime =
        (state.playhead - clip.start) * (clip.speed || 1) + (clip.trimStart || 0);

      if (clip.mediaType === "video") {
        if (
          forceSeek ||
          Math.abs((clip.mediaElement.currentTime || 0) - targetTime) > 0.25
        ) {
          try {
            clip.mediaElement.currentTime = Math.max(0, targetTime);
          } catch (_) {}
        }
        if (state.isPlaying && inRange) {
          clip.mediaElement.playbackRate = clip.speed || 1;
          clip.mediaElement.play().catch(() => {});
        } else {
          clip.mediaElement.pause();
        }
      } else if (clip.mediaType === "audio") {
        clip.mediaElement.volume = Math.min(1, Math.max(0, (clip.volume ?? 100) / 100));
        if (
          forceSeek ||
          Math.abs((clip.mediaElement.currentTime || 0) - targetTime) > 0.3
        ) {
          try {
            clip.mediaElement.currentTime = Math.max(0, targetTime);
          } catch (_) {}
        }
        if (state.isPlaying && inRange) {
          clip.mediaElement.playbackRate = clip.speed || 1;
          clip.mediaElement.play().catch(() => {});
        } else {
          clip.mediaElement.pause();
        }
      }
    }
  }

  function renderViewport() {
    if (!compositor) return;
    compositor.renderFrame(state, state.playhead);

    const emptyOverlay = document.getElementById("preview-empty-overlay");
    if (emptyOverlay) {
      emptyOverlay.classList.toggle("hidden", state.clips.length > 0);
    }

    const curEl = document.getElementById("timecode-current");
    const totEl = document.getElementById("timecode-total");
    const totalDur = getTotalDuration();
    if (curEl) curEl.textContent = window.SRTUtils.formatTimecode(state.playhead);
    if (totEl) totEl.textContent = window.SRTUtils.formatTimecode(totalDur);

    const playheadEl = document.getElementById("timeline-playhead");
    if (playheadEl) {
      playheadEl.style.left = `${state.playhead * state.pxPerSec}px`;
    }
  }

  function tick(now) {
    if (!state.isPlaying) return;
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;
    const totalDur = getTotalDuration();
    state.playhead += dt;
    if (state.playhead >= totalDur) {
      state.playhead = 0;
      togglePlay(false);
    }
    syncMediaElements(false);
    renderViewport();
    rafId = requestAnimationFrame(tick);
  }

  function togglePlay(forceState) {
    state.isPlaying =
      typeof forceState === "boolean" ? forceState : !state.isPlaying;
    const btnPlay = document.getElementById("btn-play-toggle");
    if (btnPlay) {
      btnPlay.innerHTML = state.isPlaying ? "⏸" : "▶";
    }
    syncMediaElements(true);
    if (state.isPlaying) {
      lastTick = performance.now();
      rafId = requestAnimationFrame(tick);
    } else if (rafId) {
      cancelAnimationFrame(rafId);
    }
  }

  // ================= TIME RULER & MULTI-TRACK TIMELINE =================
  function renderRuler() {
    const canvas = document.getElementById("zoom-axis-canvas");
    if (!canvas) return;
    const totalDur = getTotalDuration();
    const width = Math.max(1200, Math.ceil(totalDur * state.pxPerSec) + 200);
    canvas.width = width;
    canvas.height = 28;

    const styles = getComputedStyle(document.documentElement);
    const rulerBg = styles.getPropertyValue("--ruler-bg").trim() || "#efeaf8";
    const rulerText = styles.getPropertyValue("--ruler-text").trim() || "#575267";
    const rulerTick = styles.getPropertyValue("--ruler-tick").trim() || "rgba(31,29,36,0.22)";

    const ctx = canvas.getContext("2d");
    ctx.fillStyle = rulerBg;
    ctx.fillRect(0, 0, width, 28);

    const stepSec = state.pxPerSec >= 60 ? 1 : state.pxPerSec >= 25 ? 2 : 5;
    ctx.fillStyle = rulerText;
    ctx.strokeStyle = rulerTick;
    ctx.font = "600 10px 'Plus Jakarta Sans', 'SF Mono', sans-serif";

    for (let s = 0; s <= totalDur; s++) {
      const x = Math.round(s * state.pxPerSec) + 0.5;
      const isMajor = s % stepSec === 0;
      ctx.beginPath();
      ctx.moveTo(x, isMajor ? 14 : 20);
      ctx.lineTo(x, 28);
      ctx.stroke();

      if (isMajor) {
        const mins = String(Math.floor(s / 60)).padStart(2, "0");
        const secs = String(s % 60).padStart(2, "0");
        ctx.fillText(`${mins}:${secs}`, x + 4, 12);
      }
    }

    for (const m of state.markers) {
      const mx = Math.round(m.time * state.pxPerSec);
      ctx.fillStyle = "#e06d62";
      ctx.beginPath();
      ctx.arc(mx, 8, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(`🚩 ${m.label}`, mx + 6, 11);
    }
  }

  function renderTimeline() {
    renderRuler();

    const headersContainer = document.getElementById("timeline-track-headers-list");
    const lanesContainer = document.getElementById("timeline-tracks-lanes");
    const stageInner = document.getElementById("timeline-stage-inner");
    if (!headersContainer || !lanesContainer || !stageInner) return;

    const totalDur = getTotalDuration();
    const totalWidth = Math.max(1200, Math.ceil(totalDur * state.pxPerSec) + 200);
    stageInner.style.width = `${totalWidth}px`;

    headersContainer.innerHTML = TRACKS.map((tObj) => {
      const isMuted = state.mutedTracks.has(tObj.id);
      const isHidden = state.hiddenTracks.has(tObj.id);
      const isLocked = state.lockedTracks.has(tObj.id);
      const trackName = state.lang === "vi" ? tObj.nameVi : tObj.nameEn;
      return `
        <div class="track-header-item">
          <div class="track-header-label">
            <span class="track-icon-pill" style="background:${tObj.color}22; color:${tObj.color}; border:1px solid ${tObj.color}55">${tObj.badge}</span>
            <span>${trackName}</span>
          </div>
          <div class="track-controls">
            <button class="track-ctrl-btn ${isMuted ? "active" : ""}" data-track-action="mute" data-track="${tObj.id}" title="Tắt/Bật tiếng">${isMuted ? "🔇" : "🔊"}</button>
            <button class="track-ctrl-btn ${isHidden ? "active" : ""}" data-track-action="hide" data-track="${tObj.id}" title="Ẩn/Hiện kênh">${isHidden ? "🙈" : "👁"}</button>
            <button class="track-ctrl-btn ${isLocked ? "active" : ""}" data-track-action="lock" data-track="${tObj.id}" title="Khóa kênh">${isLocked ? "🔒" : "🔓"}</button>
          </div>
        </div>
      `;
    }).join("");

    lanesContainer.innerHTML = TRACKS.map((tObj) => {
      const trackClips = state.clips.filter((c) => c.trackId === tObj.id);
      const clipsHtml = trackClips
        .map((c) => {
          const left = Math.round(c.start * state.pxPerSec);
          const width = Math.max(24, Math.round(c.duration * state.pxPerSec));
          const isSelected = state.selectedClipId === c.id;
          const typeClass =
            c.type === "caption"
              ? "type-caption"
              : c.type === "text"
              ? "type-text"
              : c.type === "fx"
              ? "type-fx"
              : c.type === "audio"
              ? "type-audio"
              : c.trackId === "V2"
              ? "type-pip"
              : "type-video";

          let waveformHtml = "";
          if (c.type === "audio" && Array.isArray(c.waveform)) {
            const bars = c.waveform
              .slice(0, Math.min(60, Math.floor(width / 5)))
              .map(
                (v) =>
                  `<span style="display:inline-block;width:2px;height:${Math.round(
                    v * 20
                  )}px;background:currentColor;opacity:0.35;margin-right:2px;vertical-align:middle;border-radius:2px;"></span>`
              )
              .join("");
            waveformHtml = `<div style="position:absolute;inset:0;display:flex;align-items:center;padding:0 8px;pointer-events:none;overflow:hidden;">${bars}</div>`;
          }

          const transBadge =
            c.trackId === "V1"
              ? `<div class="clip-transition-badge" data-transition-clip="${c.id}" title="Chuyển cảnh: ${c.transitionIn || "none"} (Nhấn để đổi)">⇄</div>`
              : "";

          return `
            <div class="timeline-clip ${typeClass} ${isSelected ? "selected" : ""}"
                 data-clip-id="${c.id}"
                 style="left:${left}px; width:${width}px;">
              <div class="clip-trim-handle left" data-trim="left" data-clip-id="${c.id}"></div>
              ${waveformHtml}
              <span class="clip-label">${escapeHtml(c.text || c.name)}</span>
              <div class="clip-trim-handle right" data-trim="right" data-clip-id="${c.id}"></div>
              ${transBadge}
            </div>
          `;
        })
        .join("");

      return `<div class="timeline-lane" data-track-id="${tObj.id}">${clipsHtml}</div>`;
    }).join("");
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ================= LEFT RESOURCE DRAWER (PASTEL BENTO STYLE) =================
  function renderDrawer() {
    const titleEl = document.getElementById("drawer-title");
    const bodyEl = document.getElementById("drawer-body");
    if (!titleEl || !bodyEl) return;

    const nav = state.activeNav;
    const titlesVi = {
      media: "Kho Đa Phương Tiện",
      captions: "Phụ Đề Tự Động (.SRT)",
      text: "Mẫu Chữ & Tiêu Đề",
      aidub: "Phòng Thu Lồng Tiếng AI",
      audio: "Âm Nhạc & Hiệu Ứng Âm",
      effects: "Hiệu Ứng Hình Ảnh (FX)",
      transitions: "Hiệu Ứng Chuyển Cảnh",
      filters: "Bộ Lọc Màu & Giao Diện"
    };
    const titlesEn = {
      media: "Media & Project Assets",
      captions: "Auto Captions (.SRT)",
      text: "Text & Title Templates",
      aidub: "AI Dubbing Studio",
      audio: "Audio & Soundtracks",
      effects: "Visual Effects (FX)",
      transitions: "Scene Transitions",
      filters: "Color LUTs & Themes"
    };
    titleEl.textContent =
      (state.lang === "vi" ? titlesVi[nav] : titlesEn[nav]) || "Tài nguyên";

    const vCount = state.clips.filter((c) => c.trackId === "V1" || c.trackId === "V2").length;
    const subCount = state.clips.filter((c) => c.trackId === "T1").length;

    if (nav === "media") {
      bodyEl.innerHTML = `
        <div class="capcut-dropzone" id="media-dropzone">
          <div class="dropzone-plus">+</div>
          <div class="dropzone-title">Tải lên hoặc Kéo thả Tệp của bạn</div>
          <div class="dropzone-sub">Hỗ trợ MP4, MOV, WebM, MP3, WAV, PNG, JPG, .SRT</div>
          <input type="file" id="file-upload-input" multiple accept="video/*,audio/*,image/*,.srt,.vtt" style="display:none;" />
        </div>

        <div class="resource-section-title">
          <span>Tư liệu của bạn (${state.mediaLibrary.length})</span>
          <span style="font-size:10.5px;color:var(--ConstTextInverse4);">Nhấn + để chèn</span>
        </div>
        ${
          state.mediaLibrary.length === 0
            ? `<div class="prop-group" style="text-align:center;padding:24px 14px;color:var(--ConstTextInverse3);">
                 <div style="font-size:26px;margin-bottom:6px;">📂</div>
                 <div style="font-weight:700;color:var(--ConstTextInverse);margin-bottom:4px;">Kho tư liệu đang trống</div>
                 <div style="font-size:11.5px;line-height:1.5;">Kéo thả video, ảnh hoặc nhạc từ máy vào khung trên để bắt đầu dựng ngay.</div>
               </div>`
            : `<div class="resource-grid">
                ${state.mediaLibrary
                  .map(
                    (item, idx) => `
                  <div class="resource-card" data-add-media="${item.id}">
                    <div class="resource-thumb" style="background:${
                      idx % 2 === 0 ? "var(--BGPastelPrimary)" : "var(--BGPastelSecondary)"
                    };color:var(--TextOnPastel);">
                      <span style="font-size:28px;">${
                        item.type === "audio" ? "🎵" : item.type === "image" ? "🖼️" : "🎬"
                      }</span>
                      <span class="resource-badge">${item.badge || `${item.duration}s`}</span>
                      <button class="resource-add-btn" title="Thêm vào Timeline">+</button>
                    </div>
                    <div class="resource-meta">${escapeHtml(item.name)}</div>
                  </div>
                `
                  )
                  .join("")}
              </div>`
        }
      `;
    } else if (nav === "captions") {
      const captions = state.clips
        .filter((c) => c.trackId === "T1")
        .sort((a, b) => a.start - b.start);

      bodyEl.innerHTML = `
        <div style="display:flex;gap:8px;">
          <button class="lv-btn" id="btn-import-srt" style="flex:1;">📂 Nhập .SRT</button>
          <button class="lv-btn" id="btn-export-srt" style="flex:1;">💾 Xuất .SRT</button>
          <input type="file" id="srt-file-input" accept=".srt,.vtt,.txt" style="display:none;" />
        </div>
        <button class="export-video-btn" id="btn-add-caption-line" style="width:100%;justify-content:center;">
          + Thêm câu phụ đề tại Playhead
        </button>

        <div class="resource-section-title">
          <span>Kiểu Phụ Đề Hàng Loạt</span>
          <span style="font-size:10px;color:var(--ConstTextInverse4);">Áp dụng tất cả</span>
        </div>
        <div class="resource-grid">
          ${window.CAPCUT_PRESETS.textStyles
            .map(
              (st) => `
            <div class="resource-card" data-batch-caption-style="${st.id}">
              <div class="resource-thumb" style="height:54px;background:${st.previewBg};">
                <span style="font-weight:900;font-size:12px;color:${st.previewColor};padding:4px 8px;border-radius:8px;text-align:center;">${escapeHtml(
                  st.name
                )}</span>
              </div>
            </div>
          `
            )
            .join("")}
        </div>

        <div class="resource-section-title">
          <span>Danh sách Phụ đề (${captions.length} câu)</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${
            captions.length === 0
              ? `<div class="prop-group" style="text-align:center;padding:18px 12px;color:var(--ConstTextInverse3);font-size:11.5px;">
                   Chưa có phụ đề nào. Bấm <strong>+ Thêm câu phụ đề</strong> hoặc nhập tệp <strong>.SRT</strong>.
                 </div>`
              : captions
                  .map(
                    (c, idx) => `
                <div class="prop-group" data-select-caption="${c.id}" style="padding:10px 12px;cursor:pointer;background:${
                  state.selectedClipId === c.id ? "var(--BGPastelPrimary)" : "var(--BGPanelSolid)"
                };color:${state.selectedClipId === c.id ? "var(--TextOnPastel)" : "var(--ConstTextInverse)"};">
                  <div style="display:flex;justify-content:space-between;font-size:10.5px;font-weight:700;opacity:0.75;font-family:monospace;">
                    <span>Câu #${idx + 1} • ${window.SRTUtils.formatTimecode(c.start)} → ${window.SRTUtils.formatTimecode(
                      c.start + c.duration
                    )}</span>
                    <span>${c.duration.toFixed(1)}s</span>
                  </div>
                  <div style="font-size:12.5px;font-weight:700;margin-top:3px;">${escapeHtml(c.text)}</div>
                </div>
              `
                  )
                  .join("")
          }
        </div>
      `;
    } else if (nav === "text") {
      bodyEl.innerHTML = `
        <div class="resource-section-title">
          <span>Mẫu Chữ Nghệ Thuật</span>
          <span style="font-size:10.5px;color:var(--ConstTextInverse4);">Nhấn để chèn</span>
        </div>
        <div class="resource-grid">
          ${window.CAPCUT_PRESETS.textStyles
            .map(
              (st) => `
            <div class="resource-card" data-add-text-style="${st.id}">
              <div class="resource-thumb" style="background:var(--BGCard);">
                <span style="background:${st.previewBg};color:${st.previewColor};padding:6px 12px;border-radius:999px;font-weight:900;font-size:12.5px;">Aa</span>
                <button class="resource-add-btn">+</button>
              </div>
              <div class="resource-meta">${escapeHtml(st.name)}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (nav === "filters") {
      bodyEl.innerHTML = `
        <div class="resource-section-title">
          <span>Bộ Lọc Màu Video (LUTs)</span>
          <span style="font-size:10.5px;color:var(--ConstTextInverse4);">Nhấn để áp dụng</span>
        </div>
        <div class="resource-grid">
          ${window.CAPCUT_PRESETS.filters
            .map(
              (f) => `
            <div class="resource-card" data-apply-filter="${f.id}">
              <div class="resource-thumb" style="background:${f.gradient};">
                <span style="font-weight:800;font-size:12px;color:#fff;text-shadow:0 1px 4px rgba(0,0,0,0.65);padding:0 6px;text-align:center;">${escapeHtml(
                  f.name
                )}</span>
                <span class="resource-badge">${f.category}</span>
                <button class="resource-add-btn">+</button>
              </div>
              <div class="resource-meta">${escapeHtml(f.name)}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (nav === "effects") {
      bodyEl.innerHTML = `
        <div class="resource-section-title">
          <span>Hiệu Ứng Hình Ảnh (Kênh FX1)</span>
        </div>
        <div class="resource-grid">
          ${window.CAPCUT_PRESETS.effects
            .map(
              (fx) => `
            <div class="resource-card" data-add-effect="${fx.id}">
              <div class="resource-thumb" style="background:${fx.color};color:#1f1d24;">
                <span style="font-size:28px;">${fx.icon}</span>
                <button class="resource-add-btn">+</button>
              </div>
              <div class="resource-meta" title="${escapeHtml(fx.desc)}">${escapeHtml(fx.name)}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (nav === "transitions") {
      bodyEl.innerHTML = `
        <div class="resource-section-title">
          <span>Chuyển Cảnh Giữa Các Video (Kênh V1)</span>
        </div>
        <div class="resource-grid">
          ${window.CAPCUT_PRESETS.transitions
            .map(
              (tr, idx) => `
            <div class="resource-card" data-apply-transition="${tr.id}">
              <div class="resource-thumb" style="background:${
                idx % 2 === 0 ? "var(--BGPastelPrimary)" : "var(--BGPastelSecondary)"
              };">
                <span style="font-size:26px;">${tr.icon}</span>
                <span class="resource-badge">${tr.duration}s</span>
                <button class="resource-add-btn">⇄</button>
              </div>
              <div class="resource-meta">${escapeHtml(tr.name)}</div>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (nav === "aidub") {
      bodyEl.innerHTML = `
        <!-- Meditation / Voice Session Card (Directly inspired by Reference Image 2 right screen) -->
        <div class="bento-hero-card" style="align-items:center;text-align:center;padding:18px 14px;">
          <div style="font-size:10.5px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;opacity:0.75;">PHÒNG THU AI • SESSION 21</div>
          <div style="font-size:15px;font-weight:800;">Lồng Tiếng Việt Tự Động</div>
          <!-- Vertical Waveform Bars like Image 1 & 2 -->
          <div style="display:flex;align-items:center;justify-content:center;gap:3px;height:32px;margin:4px 0;">
            ${[12, 24, 16, 28, 10, 22, 30, 18, 14, 26, 20, 12, 28, 22, 14, 25, 18, 10, 20, 15]
              .map(
                (h, i) =>
                  `<span style="width:2.5px;height:${h}px;border-radius:2px;background:${
                    i < 9 ? "var(--pill-dark-bg)" : "rgba(31,29,36,0.3)"
                  };"></span>`
              )
              .join("")}
          </div>
          <button class="export-video-btn" id="btn-speak-current-sub" style="width:100%;justify-content:center;">
            ▶ Đọc câu phụ đề tại vị trí Playhead
          </button>
        </div>

        <div class="prop-group">
          <div class="prop-group-title">🎙️ Tạo Giọng Đọc AI Mới (Text-to-Speech)</div>
          <textarea id="ai-tts-input" class="prop-textarea" placeholder="Nhập câu thoại tiếng Việt để tạo giọng đọc AI và tự động chèn vào Timeline...">Xin chào! Đây là trình dựng phim CapCut giao diện Pastel tiếng Việt cực kỳ dễ nhìn!</textarea>
          <div class="prop-row">
            <span class="prop-label">Giọng đọc</span>
            <select id="ai-tts-lang" class="lv-select" style="flex:1;">
              <option value="vi-VN">🇻🇳 Tiếng Việt (vi-VN AI Voice)</option>
              <option value="en-US">🇬🇧 Tiếng Anh (en-US Studio)</option>
            </select>
          </div>
          <div class="prop-row">
            <span class="prop-label">Tốc độ đọc</span>
            <input type="range" id="ai-tts-rate" class="prop-slider" min="0.7" max="1.6" step="0.1" value="1.1" />
            <span class="prop-val" id="ai-tts-rate-val">1.1x</span>
          </div>
          <button class="export-video-btn" id="btn-generate-tts-clip" style="width:100%;justify-content:center;margin-top:4px;">
            🔊 Phát thử & Chèn vào Kênh A1 + T1
          </button>
        </div>
      `;
    } else if (nav === "audio") {
      bodyEl.innerHTML = `
        <div class="capcut-dropzone" id="media-dropzone" style="padding:16px 12px;">
          <div class="dropzone-plus" style="width:36px;height:36px;font-size:18px;">🎵</div>
          <div class="dropzone-title">Tải nhạc hoặc giọng đọc từ máy</div>
          <div class="dropzone-sub">Hỗ trợ MP3, WAV, M4A, OGG</div>
          <input type="file" id="file-upload-input" multiple accept="audio/*" style="display:none;" />
        </div>

        <div class="resource-section-title">
          <span>Hiệu ứng Âm thanh Nhanh</span>
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;">
          <div class="session-audio-card" data-add-audio-preset="cinematic_bass" style="background:var(--BGPastelPrimary);">
            <div>
              <div style="font-weight:800;font-size:12.5px;">🎵 Nhịp Trống Điện Ảnh (Bass Drop)</div>
              <div style="font-size:11px;opacity:0.75;">Hiệu ứng âm thanh chuyển cảnh • 00:08</div>
            </div>
            <span class="session-play-circle">+</span>
          </div>

          <div class="session-audio-card" data-add-audio-preset="ambient_calm" style="background:var(--BGPastelSecondary);">
            <div>
              <div style="font-weight:800;font-size:12.5px;">✨ Nhạc Nền Nhẹ Nhàng (Lo-Fi)</div>
              <div style="font-size:11px;opacity:0.75;">Âm thanh nền thư giãn • 00:20</div>
            </div>
            <span class="session-play-circle">+</span>
          </div>
        </div>
      `;
    }
  }

  // ================= RIGHT ATTRIBUTE INSPECTOR =================
  function renderInspector() {
    const bodyEl = document.getElementById("inspector-body");
    if (!bodyEl) return;

    const clip = state.clips.find((c) => c.id === state.selectedClipId);
    if (!clip) {
      bodyEl.innerHTML = `
        <div class="prop-group" style="text-align:center;padding:28px 14px;color:var(--ConstTextInverse3);">
          <div style="font-size:28px;margin-bottom:8px;">🎞️</div>
          <div style="font-weight:700;color:var(--ConstTextInverse);margin-bottom:4px;">Chưa chọn đoạn Clip nào</div>
          <div>Hãy nhấp vào một Clip trên Timeline bên dưới hoặc trên màn hình Preview để tùy chỉnh màu sắc, cỡ chữ, vị trí và âm lượng.</div>
        </div>
      `;
      return;
    }

    const tab = state.activeInspectorTab;

    if (tab === "basic") {
      bodyEl.innerHTML = `
        <div class="prop-group">
          <div class="prop-group-title">
            <span>Đoạn: ${escapeHtml(clip.name.slice(0, 22))}</span>
            <span class="code-pill">${clip.trackId}</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Bắt đầu (giây)</span>
            <input type="number" step="0.1" min="0" class="prop-input" data-prop="start" value="${clip.start.toFixed(2)}" style="width:92px;" />
          </div>
          <div class="prop-row">
            <span class="prop-label">Thời lượng (s)</span>
            <input type="number" step="0.1" min="0.3" class="prop-input" data-prop="duration" value="${clip.duration.toFixed(2)}" style="width:92px;" />
          </div>
          <div class="prop-row">
            <span class="prop-label">Tốc độ phát</span>
            <input type="range" min="0.25" max="3" step="0.25" class="prop-slider" data-prop="speed" value="${clip.speed || 1}" />
            <span class="prop-val">${(clip.speed || 1).toFixed(2)}x</span>
          </div>
        </div>

        <div class="prop-group">
          <div class="prop-group-title">Biến đổi Khung hình & Độ mờ</div>
          <div class="prop-row">
            <span class="prop-label">Phóng to</span>
            <input type="range" min="20" max="250" step="1" class="prop-slider" data-prop="scale" value="${clip.scale ?? 100}" />
            <span class="prop-val">${clip.scale ?? 100}%</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Vị trí ngang X</span>
            <input type="range" min="-500" max="500" step="1" class="prop-slider" data-prop="x" value="${clip.x || 0}" />
            <span class="prop-val">${Math.round(clip.x || 0)}</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Vị trí dọc Y</span>
            <input type="range" min="-500" max="500" step="1" class="prop-slider" data-prop="y" value="${clip.y || 0}" />
            <span class="prop-val">${Math.round(clip.y || 0)}</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Góc xoay</span>
            <input type="range" min="-180" max="180" step="1" class="prop-slider" data-prop="rotation" value="${clip.rotation || 0}" />
            <span class="prop-val">${clip.rotation || 0}°</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Độ rõ (Opacity)</span>
            <input type="range" min="0" max="100" step="1" class="prop-slider" data-prop="opacity" value="${clip.opacity ?? 100}" />
            <span class="prop-val">${clip.opacity ?? 100}%</span>
          </div>
        </div>
      `;
    } else if (tab === "adjust") {
      const adj = clip.adjust || {
        brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0
      };
      bodyEl.innerHTML = `
        <div class="prop-group">
          <div class="prop-group-title">
            <span>Chỉnh màu (DefaultAdjustBundle)</span>
            <button class="lv-btn" id="btn-reset-adjust" style="height:24px;padding:0 10px;font-size:10.5px;">Đặt lại</button>
          </div>
          ${[
            ["brightness", "Độ sáng", -60, 60],
            ["contrast", "Tương phản", -60, 60],
            ["saturation", "Độ bão hòa", -100, 100],
            ["temp", "Nhiệt độ màu", -60, 60],
            ["tint", "Tông màu (Tint)", -90, 90],
            ["vignette", "Tối góc (Vignette)", 0, 100],
            ["sepia", "Màu hoài cổ", 0, 100]
          ]
            .map(
              ([key, label, min, max]) => `
            <div class="prop-row">
              <span class="prop-label">${label}</span>
              <input type="range" min="${min}" max="${max}" step="1" class="prop-slider" data-adjust="${key}" value="${adj[key] || 0}" />
              <span class="prop-val">${adj[key] || 0}</span>
            </div>
          `
            )
            .join("")}
        </div>
      `;
    } else if (tab === "text") {
      bodyEl.innerHTML = `
        <div class="prop-group">
          <div class="prop-group-title">Nội dung Chữ & Phụ đề</div>
          <textarea class="prop-textarea" data-prop="text" placeholder="Nhập nội dung chữ tiếng Việt...">${escapeHtml(
            clip.text || clip.name
          )}</textarea>
          <div class="prop-row">
            <span class="prop-label">Cỡ chữ</span>
            <input type="range" min="18" max="96" step="1" class="prop-slider" data-prop="fontSize" value="${clip.fontSize || 40}" />
            <span class="prop-val">${clip.fontSize || 40}px</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Màu chữ</span>
            <input type="color" data-prop="color" value="${clip.color || "#ffffff"}" style="background:none;border:none;width:36px;height:26px;cursor:pointer;" />
            <span class="prop-label">Màu Karaoke</span>
            <input type="color" data-prop="highlightColor" value="${clip.highlightColor || "#00e5ff"}" style="background:none;border:none;width:36px;height:26px;cursor:pointer;" />
          </div>
          <div class="prop-row">
            <span class="prop-label">Độ dày viền</span>
            <input type="range" min="0" max="14" step="1" class="prop-slider" data-prop="strokeWidth" value="${clip.strokeWidth ?? 5}" />
            <span class="prop-val">${clip.strokeWidth ?? 5}px</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Độ đậm nền</span>
            <input type="range" min="0" max="1" step="0.05" class="prop-slider" data-prop="bgOpacity" value="${clip.bgOpacity ?? 0.45}" />
            <span class="prop-val">${Math.round((clip.bgOpacity ?? 0.45) * 100)}%</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Màu hộp nền</span>
            <input type="color" data-prop="bgColor" value="${clip.bgColor || "#000000"}" style="background:none;border:none;width:36px;height:26px;cursor:pointer;" />
          </div>
          <div class="prop-row">
            <span class="prop-label">Hiệu ứng chữ</span>
            <select class="lv-select" data-prop="animation" style="flex:1;">
              ${[
                ["karaoke", "Karaoke từng chữ"],
                ["pop", "Bật nảy (Pop)"],
                ["bounce", "Nhún nhảy (Bounce)"],
                ["typewriter", "Gõ máy chữ"],
                ["none", "Tĩnh (Không hiệu ứng)"]
              ]
                .map(
                  ([val, label]) =>
                    `<option value="${val}" ${(clip.animation || "none") === val ? "selected" : ""}>${label}</option>`
                )
                .join("")}
            </select>
          </div>
        </div>
      `;
    } else if (tab === "audio") {
      bodyEl.innerHTML = `
        <div class="prop-group">
          <div class="prop-group-title">Điều chỉnh Âm lượng & Giọng đọc</div>
          <div class="prop-row">
            <span class="prop-label">Âm lượng</span>
            <input type="range" min="0" max="200" step="1" class="prop-slider" data-prop="volume" value="${clip.volume ?? 100}" />
            <span class="prop-val">${clip.volume ?? 100}%</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Rõ dần (Fade In)</span>
            <input type="range" min="0" max="5" step="0.1" class="prop-slider" data-prop="fadeIn" value="${clip.fadeIn || 0}" />
            <span class="prop-val">${(clip.fadeIn || 0).toFixed(1)}s</span>
          </div>
          <div class="prop-row">
            <span class="prop-label">Nhạt dần (Out)</span>
            <input type="range" min="0" max="5" step="0.1" class="prop-slider" data-prop="fadeOut" value="${clip.fadeOut || 0}" />
            <span class="prop-val">${(clip.fadeOut || 0).toFixed(1)}s</span>
          </div>
        </div>
      `;
    }
  }

  // ================= EDITING ACTIONS (SPLIT, DELETE, DUPLICATE, ADD) =================
  function splitSelectedClipAtPlayhead() {
    const clip = state.clips.find((c) => c.id === state.selectedClipId);
    if (!clip) {
      showToast("Hãy chọn một Clip trên Timeline để cắt đôi (Split)!");
      return;
    }
    const rel = state.playhead - clip.start;
    if (rel <= 0.2 || rel >= clip.duration - 0.2) {
      showToast("Hãy di chuyển thanh Playhead vào giữa Clip đang chọn để cắt đôi!");
      return;
    }
    const origDur = clip.duration;
    clip.duration = +rel.toFixed(2);

    const secondPart = {
      ...clip,
      id: uid(clip.type),
      start: +state.playhead.toFixed(2),
      duration: +(origDur - rel).toFixed(2),
      trimStart: +((clip.trimStart || 0) + rel).toFixed(2),
      adjust: clip.adjust ? { ...clip.adjust } : undefined
    };
    state.clips.push(secondPart);
    state.selectedClipId = secondPart.id;
    saveHistory();
    renderTimeline();
    renderInspector();
    renderViewport();
    showToast("✂️ Đã cắt đôi (Split) Clip tại vị trí Playhead!");
  }

  function deleteSelectedClip() {
    if (!state.selectedClipId) return;
    state.clips = state.clips.filter((c) => c.id !== state.selectedClipId);
    state.selectedClipId = state.clips[0]?.id || null;
    saveHistory();
    renderTimeline();
    renderInspector();
    renderDrawer();
    renderViewport();
    showToast("🗑️ Đã xóa Clip khỏi Timeline");
  }

  function duplicateSelectedClip() {
    const clip = state.clips.find((c) => c.id === state.selectedClipId);
    if (!clip) return;
    const copy = {
      ...clip,
      id: uid(clip.type),
      start: +(clip.start + clip.duration + 0.2).toFixed(2),
      adjust: clip.adjust ? { ...clip.adjust } : undefined
    };
    state.clips.push(copy);
    state.selectedClipId = copy.id;
    saveHistory();
    renderTimeline();
    renderInspector();
    renderViewport();
    showToast("📋 Đã nhân bản (Duplicate) Clip");
  }

  function handleUploadedFiles(files) {
    for (const file of files) {
      const ext = file.name.split(".").pop().toLowerCase();
      if (ext === "srt" || ext === "vtt") {
        const reader = new FileReader();
        reader.onload = () => {
          const parsed = window.SRTUtils.parseSRT(String(reader.result || ""));
          if (parsed.length > 0) {
            const preset = window.CAPCUT_PRESETS.textStyles[1];
            for (const sub of parsed) {
              state.clips.push({
                id: uid("sub"),
                trackId: "T1",
                type: "caption",
                name: sub.text,
                text: sub.text,
                start: sub.start,
                duration: sub.duration,
                scale: 100,
                x: 0,
                y: 0,
                rotation: 0,
                opacity: 100,
                fontFamily: preset.fontFamily,
                fontSize: preset.fontSize,
                fontWeight: preset.fontWeight,
                color: preset.color,
                highlightColor: preset.highlightColor,
                strokeColor: preset.strokeColor,
                strokeWidth: preset.strokeWidth,
                bgColor: preset.bgColor,
                bgOpacity: preset.bgOpacity,
                shadowBlur: preset.shadowBlur,
                animation: "karaoke"
              });
            }
            saveHistory();
            renderTimeline();
            renderDrawer();
            renderViewport();
            showToast(`✅ Đã nạp ${parsed.length} câu phụ đề từ ${file.name}!`);
          }
        };
        reader.readAsText(file);
        continue;
      }

      const url = URL.createObjectURL(file);
      if (file.type.startsWith("video/") || ["mp4", "mov", "webm", "mkv"].includes(ext)) {
        const vid = document.createElement("video");
        vid.src = url;
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = "auto";
        vid.onloadedmetadata = () => {
          const dur = Math.max(2, +(vid.duration || 10).toFixed(2));
          const libItem = {
            id: uid("lib"),
            name: file.name,
            type: "video",
            src: url,
            duration: dur,
            badge: `${dur.toFixed(1)}s`,
            mediaElement: vid
          };
          state.mediaLibrary.unshift(libItem);
          const newClip = {
            id: uid("vid"),
            trackId: "V1",
            type: "video",
            name: file.name,
            mediaType: "video",
            mediaElement: vid,
            start: state.playhead,
            duration: dur,
            trimStart: 0,
            scale: 100,
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 100,
            speed: 1,
            transitionIn: "none",
            transitionInDuration: 0,
            adjust: { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0 }
          };
          state.clips.push(newClip);
          state.selectedClipId = newClip.id;
          saveHistory();
          renderDrawer();
          renderTimeline();
          renderInspector();
          renderViewport();
          showToast(`🎬 Đã thêm video ${file.name} vào Kênh V1!`);
        };
      } else if (file.type.startsWith("audio/") || ["mp3", "wav", "m4a", "ogg"].includes(ext)) {
        const aud = document.createElement("audio");
        aud.src = url;
        aud.preload = "auto";
        aud.onloadedmetadata = () => {
          const dur = Math.max(2, +(aud.duration || 15).toFixed(2));
          const newClip = {
            id: uid("aud"),
            trackId: "A1",
            type: "audio",
            name: file.name,
            mediaType: "audio",
            mediaElement: aud,
            start: state.playhead,
            duration: dur,
            volume: 100,
            fadeIn: 0,
            fadeOut: 0,
            speed: 1,
            waveform: window.SRTUtils.generateWaveform(file.name, 60)
          };
          state.clips.push(newClip);
          state.selectedClipId = newClip.id;
          saveHistory();
          renderTimeline();
          renderInspector();
          showToast(`🎵 Đã thêm âm thanh ${file.name} vào Kênh A1!`);
        };
      } else if (file.type.startsWith("image/")) {
        const img = new Image();
        img.src = url;
        img.onload = () => {
          const newClip = {
            id: uid("img"),
            trackId: "V2",
            type: "video",
            name: file.name,
            mediaType: "image",
            mediaElement: img,
            start: state.playhead,
            duration: 5,
            scale: 60,
            x: 0,
            y: 0,
            rotation: 0,
            opacity: 100,
            speed: 1,
            adjust: { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0 }
          };
          state.clips.push(newClip);
          state.selectedClipId = newClip.id;
          saveHistory();
          renderTimeline();
          renderInspector();
          renderViewport();
          showToast(`🖼️ Đã thêm ảnh ${file.name} vào Kênh Lớp Phủ PIP (V2)!`);
        };
      }
    }
  }

  // ================= EXPORT / RENDER ENGINE =================
  function startVideoExport() {
    const statusEl = document.getElementById("export-progress-status");
    const barEl = document.getElementById("export-progress-bar");
    const btnStart = document.getElementById("btn-confirm-export");
    if (!compositor || !statusEl || !barEl) return;

    const exportDuration = Math.min(12, getTotalDuration());
    statusEl.textContent = `Đang kết xuất video (${exportDuration}s @ 30fps)...`;
    if (btnStart) btnStart.disabled = true;

    const stream = compositor.canvas.captureStream(30);
    const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 6_000_000
    });
    const chunks = [];
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${state.projectTitle || "CapCut_Export"}.webm`;
      a.click();
      statusEl.textContent = "✅ Đã kết xuất video thành công và tải xuống máy!";
      barEl.style.width = "100%";
      if (btnStart) btnStart.disabled = false;
      showToast("✅ Đã xuất video thành công!");
    };

    recorder.start(100);
    let simTime = 0;
    const step = 1 / 30;
    const timer = setInterval(() => {
      simTime += step;
      state.playhead = simTime;
      compositor.renderFrame(state, simTime);
      const pct = Math.min(100, Math.round((simTime / exportDuration) * 100));
      barEl.style.width = `${pct}%`;
      statusEl.textContent = `Đang kết xuất khung hình: ${pct}% (${simTime.toFixed(1)}s / ${exportDuration}s)`;
      if (simTime >= exportDuration) {
        clearInterval(timer);
        recorder.stop();
      }
    }, 25);
  }

  function showToast(msg) {
    const toast = document.getElementById("capcut-toast");
    if (!toast) return;
    toast.textContent = msg;
    toast.style.opacity = "1";
    toast.style.transform = "translate(-50%, 0)";
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translate(-50%, 10px)";
    }, 2800);
  }

  // ================= EVENT WIRING =================
  function bindEvents() {
    // ---- HOME LAUNCHER EVENTS ----
    document.getElementById("btn-home-create")?.addEventListener("click", () => {
      createNewProject();
    });

    document.getElementById("btn-home-ai")?.addEventListener("click", () => {
      createNewProject({ openNav: "aidub" });
    });

    document.getElementById("btn-quick-import")?.addEventListener("click", () => {
      document.getElementById("home-quick-file-input")?.click();
    });

    document.getElementById("home-quick-file-input")?.addEventListener("change", (e) => {
      if (e.target.files?.length) {
        createNewProject({ initialFiles: Array.from(e.target.files) });
        e.target.value = "";
      }
    });

    document.getElementById("btn-quick-captions")?.addEventListener("click", () => {
      createNewProject({ openNav: "captions" });
    });

    document.getElementById("btn-quick-vertical")?.addEventListener("click", () => {
      createNewProject({ aspectRatio: "9:16" });
    });

    document.querySelectorAll("[data-home-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.homeTab = btn.dataset.homeTab;
        renderHomeProjects();
      });
    });

    document.getElementById("home-search-input")?.addEventListener("input", (e) => {
      state.homeSearch = e.target.value || "";
      renderHomeProjects();
    });

    document.getElementById("btn-home-clear-all")?.addEventListener("click", () => {
      if (state.homeTab === "trash") {
        saveStoredList(TRASH_STORAGE_KEY, []);
        showToast("🗑️ Đã dọn sạch thùng rác");
      } else {
        const list = loadStoredList(PROJECTS_STORAGE_KEY);
        const trash = loadStoredList(TRASH_STORAGE_KEY);
        saveStoredList(TRASH_STORAGE_KEY, [...list.map((p) => ({ ...p, deletedAt: Date.now() })), ...trash]);
        saveStoredList(PROJECTS_STORAGE_KEY, []);
        showToast("🗑️ Đã xóa tất cả dự án");
      }
      renderHomeProjects();
    });

    document.getElementById("home-projects-container")?.addEventListener("click", (e) => {
      const delBtn = e.target.closest("[data-delete-project]");
      if (delBtn) {
        e.stopPropagation();
        moveProjectToTrash(delBtn.dataset.deleteProject);
        return;
      }
      const restoreBtn = e.target.closest("[data-restore-project]");
      if (restoreBtn) {
        e.stopPropagation();
        restoreFromTrash(restoreBtn.dataset.restoreProject);
        return;
      }
      const purgeBtn = e.target.closest("[data-purge-project]");
      if (purgeBtn) {
        e.stopPropagation();
        purgeFromTrash(purgeBtn.dataset.purgeProject);
        return;
      }
      const card = e.target.closest("[data-open-project]");
      if (card && state.homeTab === "projects") {
        openExistingProject(card.dataset.openProject);
      }
    });

    // Drag & Drop directly onto Home Screen to create a project with files
    const homeScreen = document.getElementById("home-screen");
    homeScreen?.addEventListener("dragover", (e) => e.preventDefault());
    homeScreen?.addEventListener("drop", (e) => {
      e.preventDefault();
      if (e.dataTransfer?.files?.length) {
        createNewProject({ initialFiles: Array.from(e.dataTransfer.files) });
      }
    });

    // Back to Home from Editor
    document.getElementById("btn-back-home")?.addEventListener("click", showHomeScreen);
    document.getElementById("editor-brand-home")?.addEventListener("click", showHomeScreen);

    // Preview Empty Overlay Upload + Drag & Drop
    document.getElementById("btn-preview-upload")?.addEventListener("click", () => {
      state.activeNav = "media";
      document.querySelectorAll(".sider-menu-item").forEach((b) =>
        b.classList.toggle("active", b.dataset.nav === "media")
      );
      renderDrawer();
      document.getElementById("file-upload-input")?.click();
    });

    const stageWrap = document.getElementById("canvas-stage-wrap");
    stageWrap?.addEventListener("dragover", (e) => e.preventDefault());
    stageWrap?.addEventListener("drop", (e) => {
      e.preventDefault();
      if (e.dataTransfer?.files?.length) {
        handleUploadedFiles(e.dataTransfer.files);
      }
    });

    // Language Toggle Button
    document.getElementById("btn-toggle-lang")?.addEventListener("click", () => {
      applyLanguage(state.lang === "vi" ? "en" : "vi");
    });

    // Project Title Input
    document.getElementById("project-title-input")?.addEventListener("input", (e) => {
      state.projectTitle = e.target.value.trim() || "Dự án chưa đặt tên";
      saveCurrentProject();
    });

    // Left Navigation Rail
    document.querySelectorAll(".sider-menu-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".sider-menu-item").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        state.activeNav = btn.dataset.nav;
        renderDrawer();
      });
    });

    // Right Inspector Tabs
    document.querySelectorAll(".inspector-tab").forEach((tabBtn) => {
      tabBtn.addEventListener("click", () => {
        document.querySelectorAll(".inspector-tab").forEach((b) => b.classList.remove("active"));
        tabBtn.classList.add("active");
        state.activeInspectorTab = tabBtn.dataset.tab;
        renderInspector();
      });
    });

    // Inspector Input Changes
    const inspectorBody = document.getElementById("inspector-body");
    inspectorBody.addEventListener("input", (e) => {
      const target = e.target;
      const clip = state.clips.find((c) => c.id === state.selectedClipId);
      if (!clip) return;

      if (target.dataset.prop) {
        const key = target.dataset.prop;
        const val =
          target.type === "range" || target.type === "number"
            ? parseFloat(target.value)
            : target.value;
        clip[key] = val;
        if (key === "text") clip.name = val;
        const valSpan = target.parentElement?.querySelector(".prop-val");
        if (valSpan) {
          if (key === "scale" || key === "opacity" || key === "volume") valSpan.textContent = `${val}%`;
          else if (key === "rotation") valSpan.textContent = `${val}°`;
          else if (key === "speed") valSpan.textContent = `${val.toFixed(2)}x`;
          else if (key === "bgOpacity") valSpan.textContent = `${Math.round(val * 100)}%`;
          else if (key === "fontSize" || key === "strokeWidth") valSpan.textContent = `${val}px`;
          else if (key === "fadeIn" || key === "fadeOut") valSpan.textContent = `${val.toFixed(1)}s`;
          else valSpan.textContent = `${Math.round(val)}`;
        }
        renderTimeline();
        renderViewport();
      } else if (target.dataset.adjust) {
        const aKey = target.dataset.adjust;
        if (!clip.adjust) clip.adjust = {};
        clip.adjust[aKey] = parseFloat(target.value);
        const valSpan = target.parentElement?.querySelector(".prop-val");
        if (valSpan) valSpan.textContent = `${clip.adjust[aKey]}`;
        renderViewport();
      }
    });

    inspectorBody.addEventListener("change", () => saveHistory());

    inspectorBody.addEventListener("click", (e) => {
      if (e.target.id === "btn-reset-adjust") {
        const clip = state.clips.find((c) => c.id === state.selectedClipId);
        if (clip) {
          clip.adjust = { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0 };
          saveHistory();
          renderInspector();
          renderViewport();
          showToast("🔄 Đã đặt lại thông số chỉnh màu về mặc định");
        }
      }
    });

    // Drawer Delegated Clicks & Drag-Drop
    const drawerBody = document.getElementById("drawer-body");
    drawerBody.addEventListener("dragover", (e) => {
      if (e.target.closest("#media-dropzone")) {
        e.preventDefault();
        e.target.closest("#media-dropzone").classList.add("dragover");
      }
    });
    drawerBody.addEventListener("dragleave", (e) => {
      const dz = e.target.closest("#media-dropzone");
      if (dz) dz.classList.remove("dragover");
    });
    drawerBody.addEventListener("drop", (e) => {
      const dz = e.target.closest("#media-dropzone");
      if (dz) {
        e.preventDefault();
        dz.classList.remove("dragover");
        if (e.dataTransfer?.files?.length) handleUploadedFiles(e.dataTransfer.files);
      }
    });

    drawerBody.addEventListener("click", (e) => {
      const dropzone = e.target.closest("#media-dropzone");
      if (dropzone) {
        document.getElementById("file-upload-input")?.click();
        return;
      }

      if (e.target.closest("#btn-import-srt")) {
        document.getElementById("srt-file-input")?.click();
        return;
      }

      if (e.target.closest("#btn-export-srt")) {
        const srtContent = window.SRTUtils.exportSRT(state.clips);
        const blob = new Blob([srtContent], { type: "text/plain;charset=utf-8" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${state.projectTitle}_subtitles.srt`;
        a.click();
        showToast("💾 Đã xuất tệp phụ đề .SRT!");
        return;
      }

      if (e.target.closest("#btn-add-caption-line")) {
        const preset = window.CAPCUT_PRESETS.textStyles[1];
        const newSub = {
          id: uid("sub"),
          trackId: "T1",
          type: "caption",
          name: "Câu phụ đề mới tại Playhead",
          text: "Câu phụ đề mới tại Playhead",
          start: +state.playhead.toFixed(2),
          duration: 3.5,
          scale: 100,
          x: 0,
          y: 0,
          rotation: 0,
          opacity: 100,
          ...preset
        };
        state.clips.push(newSub);
        state.selectedClipId = newSub.id;
        saveHistory();
        renderTimeline();
        renderDrawer();
        renderInspector();
        renderViewport();
        return;
      }

      const selectCap = e.target.closest("[data-select-caption]");
      if (selectCap) {
        const cid = selectCap.dataset.selectCaption;
        const c = state.clips.find((x) => x.id === cid);
        if (c) {
          state.selectedClipId = cid;
          state.playhead = c.start + 0.1;
          state.activeInspectorTab = "text";
          document.querySelectorAll(".inspector-tab").forEach((b) =>
            b.classList.toggle("active", b.dataset.tab === "text")
          );
          renderTimeline();
          renderDrawer();
          renderInspector();
          renderViewport();
        }
        return;
      }

      const batchStyleCard = e.target.closest("[data-batch-caption-style]");
      if (batchStyleCard) {
        const stId = batchStyleCard.dataset.batchCaptionStyle;
        const st = window.CAPCUT_PRESETS.textStyles.find((s) => s.id === stId);
        if (st) {
          state.clips
            .filter((c) => c.trackId === "T1")
            .forEach((c) => {
              Object.assign(c, {
                fontFamily: st.fontFamily,
                fontSize: st.fontSize,
                fontWeight: st.fontWeight,
                color: st.color,
                highlightColor: st.highlightColor || "#00e5ff",
                strokeColor: st.strokeColor,
                strokeWidth: st.strokeWidth,
                bgColor: st.bgColor,
                bgOpacity: st.bgOpacity,
                shadowBlur: st.shadowBlur,
                animation: st.animation
              });
            });
          saveHistory();
          renderInspector();
          renderViewport();
          showToast(`✨ Đã áp dụng kiểu chữ "${st.name}" cho toàn bộ phụ đề!`);
        }
        return;
      }

      const addMediaCard = e.target.closest("[data-add-media]");
      if (addMediaCard) {
        const item = state.mediaLibrary.find((m) => m.id === addMediaCard.dataset.addMedia);
        if (!item) return;
        const v1End = state.clips
          .filter((c) => c.trackId === "V1")
          .reduce((m, c) => Math.max(m, c.start + c.duration), 0);
        const newClip = {
          id: uid("vid"),
          trackId: item.type === "audio" ? "A1" : "V1",
          type: item.type === "audio" ? "audio" : "video",
          name: item.name,
          mediaType: item.type,
          mediaElement: item.mediaElement || null,
          start: v1End,
          duration: item.duration || 10,
          trimStart: 0,
          scale: 100,
          x: 0,
          y: 0,
          rotation: 0,
          opacity: 100,
          speed: 1,
          transitionIn: "none",
          transitionInDuration: 0,
          adjust: { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0 }
        };
        state.clips.push(newClip);
        state.selectedClipId = newClip.id;
        saveHistory();
        renderTimeline();
        renderInspector();
        renderViewport();
        showToast(`🎬 Đã thêm "${item.name}" vào Timeline!`);
        return;
      }

      const addAudioPreset = e.target.closest("[data-add-audio-preset]");
      if (addAudioPreset) {
        const presetId = addAudioPreset.dataset.addAudioPreset;
        const names = {
          cinematic_bass: "Nhịp Trống Điện Ảnh (Bass Drop)",
          ambient_calm: "Nhạc Nền Nhẹ Nhàng (Lo-Fi)"
        };
        const durs = { cinematic_bass: 8, ambient_calm: 20 };
        const audClip = {
          id: uid("aud"),
          trackId: "A1",
          type: "audio",
          name: names[presetId] || "Hiệu ứng Âm thanh",
          start: +state.playhead.toFixed(2),
          duration: durs[presetId] || 10,
          volume: 90,
          fadeIn: 0.3,
          fadeOut: 0.5,
          speed: 1,
          waveform: window.SRTUtils.generateWaveform(presetId, 48)
        };
        state.clips.push(audClip);
        state.selectedClipId = audClip.id;
        saveHistory();
        renderTimeline();
        renderInspector();
        showToast(`🎵 Đã chèn "${audClip.name}" vào Kênh Âm thanh A1!`);
        return;
      }

      const addTextCard = e.target.closest("[data-add-text-style]");
      if (addTextCard) {
        const st = window.CAPCUT_PRESETS.textStyles.find(
          (s) => s.id === addTextCard.dataset.addTextStyle
        );
        if (!st) return;
        const newClip = {
          id: uid("txt"),
          trackId: "T1",
          type: "text",
          name: st.name,
          text: st.name.toUpperCase(),
          start: +state.playhead.toFixed(2),
          duration: 4.0,
          scale: 100,
          x: 0,
          y: -120,
          rotation: 0,
          opacity: 100,
          ...st
        };
        state.clips.push(newClip);
        state.selectedClipId = newClip.id;
        state.activeInspectorTab = "text";
        document.querySelectorAll(".inspector-tab").forEach((b) =>
          b.classList.toggle("active", b.dataset.tab === "text")
        );
        saveHistory();
        renderTimeline();
        renderInspector();
        renderViewport();
        showToast(`🔤 Đã chèn mẫu chữ "${st.name}"!`);
        return;
      }

      const applyFilterCard = e.target.closest("[data-apply-filter]");
      if (applyFilterCard) {
        const f = window.CAPCUT_PRESETS.filters.find(
          (x) => x.id === applyFilterCard.dataset.applyFilter
        );
        if (!f) return;
        const sel = state.clips.find((c) => c.id === state.selectedClipId);
        if (sel && (sel.trackId === "V1" || sel.trackId === "V2" || sel.trackId === "FX1")) {
          sel.adjust = { ...f.adjust };
          showToast(`🎨 Đã áp dụng bộ lọc "${f.name}" cho ${sel.name}!`);
        } else {
          const fxClip = {
            id: uid("lut"),
            trackId: "FX1",
            type: "fx",
            name: `Màu LUT: ${f.name}`,
            start: +state.playhead.toFixed(2),
            duration: 8.0,
            adjust: { ...f.adjust }
          };
          state.clips.push(fxClip);
          state.selectedClipId = fxClip.id;
          showToast(`🎨 Đã thêm lớp màu LUT "${f.name}" vào Kênh FX1!`);
        }
        saveHistory();
        renderTimeline();
        renderInspector();
        renderViewport();
        return;
      }

      const addEffectCard = e.target.closest("[data-add-effect]");
      if (addEffectCard) {
        const fx = window.CAPCUT_PRESETS.effects.find(
          (x) => x.id === addEffectCard.dataset.addEffect
        );
        if (!fx) return;
        const fxClip = {
          id: uid("fx"),
          trackId: "FX1",
          type: "fx",
          name: `FX: ${fx.name}`,
          effectId: fx.id,
          start: +state.playhead.toFixed(2),
          duration: 6.0,
          adjust: { brightness: 0, contrast: 0, saturation: 0, temp: 0, tint: 0, vignette: 0, sepia: 0 }
        };
        state.clips.push(fxClip);
        state.selectedClipId = fxClip.id;
        saveHistory();
        renderTimeline();
        renderInspector();
        renderViewport();
        showToast(`⚡ Đã thêm hiệu ứng "${fx.name}" vào Kênh FX1!`);
        return;
      }

      const applyTransCard = e.target.closest("[data-apply-transition]");
      if (applyTransCard) {
        const tr = window.CAPCUT_PRESETS.transitions.find(
          (x) => x.id === applyTransCard.dataset.applyTransition
        );
        if (!tr) return;
        const v1Clips = state.clips.filter((c) => c.trackId === "V1");
        for (const c of v1Clips) {
          c.transitionIn = tr.id;
          c.transitionInDuration = tr.duration;
        }
        saveHistory();
        renderTimeline();
        renderViewport();
        showToast(`⇄ Đã áp dụng chuyển cảnh "${tr.name}" cho các Video V1!`);
        return;
      }

      if (e.target.closest("#btn-generate-tts-clip")) {
        const txt = document.getElementById("ai-tts-input")?.value?.trim();
        const lang = document.getElementById("ai-tts-lang")?.value || "vi-VN";
        const rate = parseFloat(document.getElementById("ai-tts-rate")?.value || "1.1");
        if (!txt) return;
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(txt);
          u.lang = lang;
          u.rate = rate;
          window.speechSynthesis.speak(u);
        }
        const dur = Math.max(2.5, +(txt.split(/\s+/).length * 0.42).toFixed(1));
        const preset = window.CAPCUT_PRESETS.textStyles[1];
        const subClip = {
          id: uid("sub"),
          trackId: "T1",
          type: "caption",
          name: txt,
          text: txt,
          start: +state.playhead.toFixed(2),
          duration: dur,
          scale: 100,
          x: 0,
          y: 0,
          rotation: 0,
          opacity: 100,
          ...preset
        };
        const audClip = {
          id: uid("tts"),
          trackId: "A1",
          type: "audio",
          name: `Giọng AI: ${txt.slice(0, 20)}...`,
          start: +state.playhead.toFixed(2),
          duration: dur,
          volume: 100,
          fadeIn: 0.1,
          fadeOut: 0.2,
          speed: rate,
          waveform: window.SRTUtils.generateWaveform(txt, 40)
        };
        state.clips.push(subClip, audClip);
        state.selectedClipId = subClip.id;
        saveHistory();
        renderTimeline();
        renderInspector();
        renderViewport();
        showToast("🎙️ Đã tạo giọng đọc AI & chèn phụ đề đồng bộ vào Timeline!");
        return;
      }

      if (e.target.closest("#btn-speak-current-sub")) {
        const activeSub = state.clips.find(
          (c) =>
            c.trackId === "T1" &&
            state.playhead >= c.start &&
            state.playhead <= c.start + c.duration
        );
        const textToSpeak = activeSub?.text || "Chưa có câu phụ đề tại vị trí Playhead hiện tại.";
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const u = new SpeechSynthesisUtterance(textToSpeak);
          u.lang = "vi-VN";
          u.rate = 1.1;
          window.speechSynthesis.speak(u);
        }
        showToast(`🔊 Đang đọc: "${textToSpeak.slice(0, 42)}..."`);
      }
    });

    drawerBody.addEventListener("change", (e) => {
      if (e.target.id === "file-upload-input" || e.target.id === "srt-file-input") {
        if (e.target.files?.length) handleUploadedFiles(e.target.files);
      }
    });

    // Timeline Ruler Scrubbing
    const rulerCanvas = document.getElementById("zoom-axis-canvas");
    let isScrubbing = false;
    const scrubFromEvent = (clientX) => {
      const rect = rulerCanvas.getBoundingClientRect();
      const x = Math.max(0, clientX - rect.left);
      state.playhead = Math.max(0, +(x / state.pxPerSec).toFixed(3));
      syncMediaElements(true);
      renderViewport();
    };
    rulerCanvas.addEventListener("mousedown", (e) => {
      isScrubbing = true;
      togglePlay(false);
      scrubFromEvent(e.clientX);
    });
    window.addEventListener("mousemove", (e) => {
      if (isScrubbing) scrubFromEvent(e.clientX);
    });
    window.addEventListener("mouseup", () => {
      isScrubbing = false;
    });

    const playheadCap = document.querySelector(".playhead-cap");
    if (playheadCap) {
      playheadCap.addEventListener("mousedown", (e) => {
        e.stopPropagation();
        isScrubbing = true;
        togglePlay(false);
      });
    }

    // Track Header Mute / Hide / Lock
    document.getElementById("timeline-track-headers-list").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-track-action]");
      if (!btn) return;
      const action = btn.dataset.trackAction;
      const trackId = btn.dataset.track;
      const setMap = {
        mute: state.mutedTracks,
        hide: state.hiddenTracks,
        lock: state.lockedTracks
      }[action];
      if (!setMap) return;
      if (setMap.has(trackId)) setMap.delete(trackId);
      else setMap.add(trackId);
      syncMediaElements(false);
      renderTimeline();
      renderViewport();
    });

    // Timeline Clip Selection, Dragging & Trimming
    const lanesContainer = document.getElementById("timeline-tracks-lanes");
    let dragClipState = null;

    lanesContainer.addEventListener("mousedown", (e) => {
      const transBadge = e.target.closest("[data-transition-clip]");
      if (transBadge) {
        e.stopPropagation();
        const cid = transBadge.dataset.transitionClip;
        const clip = state.clips.find((c) => c.id === cid);
        if (clip) {
          const list = window.CAPCUT_PRESETS.transitions;
          const idx = list.findIndex((tItem) => tItem.id === (clip.transitionIn || "none"));
          const next = list[(idx + 1) % list.length];
          clip.transitionIn = next.id;
          clip.transitionInDuration = next.duration;
          saveHistory();
          renderTimeline();
          renderViewport();
          showToast(`⇄ Chuyển cảnh "${clip.name}": ${next.name}`);
        }
        return;
      }

      const clipEl = e.target.closest(".timeline-clip");
      if (!clipEl) return;
      const clipId = clipEl.dataset.clipId;
      const clip = state.clips.find((c) => c.id === clipId);
      if (!clip) return;

      state.selectedClipId = clipId;
      if (clip.trackId === "T1") state.activeInspectorTab = "text";
      else if (clip.trackId === "A1") state.activeInspectorTab = "audio";
      else if (clip.trackId === "FX1") state.activeInspectorTab = "adjust";
      document.querySelectorAll(".inspector-tab").forEach((b) =>
        b.classList.toggle("active", b.dataset.tab === state.activeInspectorTab)
      );

      renderTimeline();
      renderInspector();
      renderViewport();

      if (state.lockedTracks.has(clip.trackId)) {
        showToast(`🔒 Kênh ${clip.trackId} đang khóa!`);
        return;
      }

      const trimHandle = e.target.closest("[data-trim]");
      dragClipState = {
        clip,
        mode: trimHandle ? trimHandle.dataset.trim : "move",
        startX: e.clientX,
        origStart: clip.start,
        origDur: clip.duration,
        moved: false
      };
    });

    window.addEventListener("mousemove", (e) => {
      if (!dragClipState) return;
      const dx = e.clientX - dragClipState.startX;
      if (Math.abs(dx) > 2) dragClipState.moved = true;
      const dt = dx / state.pxPerSec;
      const c = dragClipState.clip;

      if (dragClipState.mode === "move") {
        let nextStart = Math.max(0, dragClipState.origStart + dt);
        if (state.snapEnabled) {
          if (Math.abs(nextStart - state.playhead) < 0.25) nextStart = state.playhead;
          else nextStart = Math.round(nextStart * 4) / 4;
        }
        c.start = +nextStart.toFixed(2);
      } else if (dragClipState.mode === "left") {
        const maxDelta = dragClipState.origDur - 0.4;
        const delta = Math.min(maxDelta, Math.max(-dragClipState.origStart, dt));
        c.start = +(dragClipState.origStart + delta).toFixed(2);
        c.duration = +(dragClipState.origDur - delta).toFixed(2);
      } else if (dragClipState.mode === "right") {
        c.duration = Math.max(0.4, +(dragClipState.origDur + dt).toFixed(2));
      }

      renderTimeline();
      renderViewport();
    });

    window.addEventListener("mouseup", () => {
      if (dragClipState && dragClipState.moved) {
        saveHistory();
        renderInspector();
      }
      dragClipState = null;
    });

    // Interactive Canvas Drag for Text / Overlay Positioning
    const previewCanvas = document.getElementById("preview-canvas");
    let canvasDrag = null;
    previewCanvas.addEventListener("mousedown", (e) => {
      const rect = previewCanvas.getBoundingClientRect();
      const scaleX = previewCanvas.width / rect.width;
      const scaleY = previewCanvas.height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;

      const activeTextClips = state.clips
        .filter(
          (c) =>
            c.trackId === "T1" &&
            state.playhead >= c.start &&
            state.playhead <= c.start + c.duration &&
            c._bounds
        )
        .reverse();

      for (const tc of activeTextClips) {
        const b = tc._bounds;
        if (
          cx >= b.cx - b.w / 2 &&
          cx <= b.cx + b.w / 2 &&
          cy >= b.cy - b.h / 2 &&
          cy <= b.cy + b.h / 2
        ) {
          state.selectedClipId = tc.id;
          state.activeInspectorTab = "text";
          document.querySelectorAll(".inspector-tab").forEach((btn) =>
            btn.classList.toggle("active", btn.dataset.tab === "text")
          );
          canvasDrag = {
            clip: tc,
            startX: cx,
            startY: cy,
            origX: tc.x || 0,
            origY: tc.y || 0
          };
          renderTimeline();
          renderInspector();
          renderViewport();
          return;
        }
      }
    });

    window.addEventListener("mousemove", (e) => {
      if (!canvasDrag) return;
      const rect = previewCanvas.getBoundingClientRect();
      const scaleX = previewCanvas.width / rect.width;
      const scaleY = previewCanvas.height / rect.height;
      const cx = (e.clientX - rect.left) * scaleX;
      const cy = (e.clientY - rect.top) * scaleY;
      canvasDrag.clip.x = Math.round(canvasDrag.origX + (cx - canvasDrag.startX));
      canvasDrag.clip.y = Math.round(canvasDrag.origY + (cy - canvasDrag.startY));
      renderViewport();
    });

    window.addEventListener("mouseup", () => {
      if (canvasDrag) {
        saveHistory();
        renderInspector();
        canvasDrag = null;
      }
    });

    // Toolbar & Playback Controls
    document.getElementById("btn-play-toggle")?.addEventListener("click", () => togglePlay());
    document.getElementById("btn-step-back")?.addEventListener("click", () => {
      togglePlay(false);
      state.playhead = Math.max(0, +(state.playhead - 1 / 30).toFixed(3));
      syncMediaElements(true);
      renderViewport();
    });
    document.getElementById("btn-step-fwd")?.addEventListener("click", () => {
      togglePlay(false);
      state.playhead = Math.min(getTotalDuration(), +(state.playhead + 1 / 30).toFixed(3));
      syncMediaElements(true);
      renderViewport();
    });
    document.getElementById("btn-skip-start")?.addEventListener("click", () => {
      togglePlay(false);
      state.playhead = 0;
      syncMediaElements(true);
      renderViewport();
    });

    document.getElementById("btn-split")?.addEventListener("click", splitSelectedClipAtPlayhead);
    document.getElementById("btn-delete")?.addEventListener("click", deleteSelectedClip);
    document.getElementById("btn-duplicate")?.addEventListener("click", duplicateSelectedClip);
    document.getElementById("btn-add-marker")?.addEventListener("click", () => {
      state.markers.push({
        time: +state.playhead.toFixed(2),
        label: `Mốc ${state.markers.length + 1}`
      });
      renderRuler();
      showToast(`🚩 Đã đánh dấu Mốc tại ${state.playhead.toFixed(2)}s`);
    });

    document.getElementById("btn-undo")?.addEventListener("click", () => {
      if (state.historyIndex > 0) {
        state.historyIndex--;
        restoreSnapshot(state.history[state.historyIndex]);
      }
    });
    document.getElementById("btn-redo")?.addEventListener("click", () => {
      if (state.historyIndex < state.history.length - 1) {
        state.historyIndex++;
        restoreSnapshot(state.history[state.historyIndex]);
      }
    });

    // Zoom Controls
    const zoomSlider = document.getElementById("timeline-zoom-slider");
    zoomSlider?.addEventListener("input", (e) => {
      state.pxPerSec = parseInt(e.target.value, 10) || 42;
      renderTimeline();
      renderViewport();
    });
    document.getElementById("btn-zoom-in")?.addEventListener("click", () => {
      state.pxPerSec = Math.min(120, state.pxPerSec + 12);
      if (zoomSlider) zoomSlider.value = String(state.pxPerSec);
      renderTimeline();
      renderViewport();
    });
    document.getElementById("btn-zoom-out")?.addEventListener("click", () => {
      state.pxPerSec = Math.max(15, state.pxPerSec - 12);
      if (zoomSlider) zoomSlider.value = String(state.pxPerSec);
      renderTimeline();
      renderViewport();
    });

    // Aspect Ratio Selector
    document.getElementById("select-aspect-ratio")?.addEventListener("change", (e) => {
      state.aspectRatio = e.target.value;
      compositor.setAspectRatio(state.aspectRatio);
      saveCurrentProject();
      renderViewport();
      showToast(`📐 Đã đổi tỉ lệ khung hình sang ${state.aspectRatio}`);
    });

    // Export Modal
    document.getElementById("btn-open-export-modal")?.addEventListener("click", () => {
      togglePlay(false);
      document.getElementById("export-modal")?.classList.remove("hidden");
    });
    document.getElementById("btn-close-export-modal")?.addEventListener("click", () => {
      document.getElementById("export-modal")?.classList.add("hidden");
    });
    document.getElementById("btn-confirm-export")?.addEventListener("click", startVideoExport);

    // Keyboard Shortcuts (only active inside Editor view)
    window.addEventListener("keydown", (e) => {
      if (state.view !== "editor") return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        splitSelectedClipAtPlayhead();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        deleteSelectedClip();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (state.historyIndex > 0) {
          state.historyIndex--;
          restoreSnapshot(state.history[state.historyIndex]);
        }
      }
    });
  }

  window.addEventListener("DOMContentLoaded", () => {
    const canvas = document.getElementById("preview-canvas");
    compositor = new window.CapCutCompositor(canvas);
    bindEvents();
    applyLanguage(state.lang, true);
    showHomeScreen();
  });
})();
