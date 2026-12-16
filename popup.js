const DEFAULT_SETTINGS = {
    blockVideo: true,
    blockBanner: true,
    blockOverlay: true,
    blockAntiAdblock: true,
    blockShopping: true,
    muteAds: true,
    fastSkip: true,
    blockManifest: true,
    blockSpotify: true,
    backgroundPlay: true,
    pipButton: true,
    hideUpsell: true,
    videoQuality: "auto",
    sponsorBlock: true,
    jumpAhead: true,
    smartResume: true,
    swipeControls: true,
    volumeBoost: true,
    ambientGlow: true,
    customLogo: true,
    uiTheme: "system",
    uiFontScale: "1",
    showActionBar: true,
    chipOrder: ["jump", "autopip", "pip", "speed", "boost", "audio", "sleep", "snap", "loop", "hd", "share"],
};

let dailyGoal = 50;

const $ = (id) => document.getElementById(id);

const enableToggle = $("enableToggle");
const headerStatus = $("headerStatus");
const tabStatus = $("tabStatus");
const adsBlockedCount = $("adsBlockedCount");
const sessionCount = $("sessionCount");
const timeSavedCount = $("timeSavedCount");
const progressFill = $("progressFill");
const progressLabel = $("progressLabel");
const statVideo = $("statVideo");
const statBanner = $("statBanner");
const statOverlay = $("statOverlay");
const statAnti = $("statAnti");
const statShopping = $("statShopping");
const statSpotify = $("statSpotify");
const refreshTabBtn = $("refreshTabBtn");
const openYoutubeBtn = $("openYoutubeBtn");
const openOptionsBtn = $("openOptionsBtn");
const openStatsBtn = $("openStatsBtn");
const resetStatsBtn = $("resetStatsBtn");
const resetModal = $("resetModal");
const cancelResetBtn = $("cancelResetBtn");
const confirmResetBtn = $("confirmResetBtn");
const toast = $("toast");
const versionBadge = $("versionBadge");

const settingInputs = {
    blockVideo: $("blockVideo"),
    blockBanner: $("blockBanner"),
    blockOverlay: $("blockOverlay"),
    blockAntiAdblock: $("blockAntiAdblock"),
    blockShopping: $("blockShopping"),
    muteAds: $("muteAds"),
    fastSkip: $("fastSkip"),
    blockManifest: $("blockManifest"),
    blockSpotify: $("blockSpotify"),
    backgroundPlay: $("backgroundPlay"),
    pipButton: $("pipButton"),
    hideUpsell: $("hideUpsell"),
    videoQuality: $("videoQuality"),
    jumpAhead: $("jumpAhead"),
    sponsorBlock: $("sponsorBlock"),
    smartResume: $("smartResume"),
    swipeControls: $("swipeControls"),
    volumeBoost: $("volumeBoost"),
    ambientGlow: $("ambientGlow"),
    customLogo: $("customLogo"),
    uiTheme: $("uiTheme"),
    uiFontScale: $("uiFontScale"),
    showActionBar: $("showActionBar"),
};

function isCheckbox(input) {
    return input && input.type === "checkbox";
}

// ---------- Năng lực nền tảng (app iOS) ----------
// App native inject window.__FG_IOS_PLATFORM__ để biết tính năng nào dùng được thật trên máy.
// Trên extension desktop, cờ này không có → mọi tính năng đều hiện.
function platformFlags() {
    const p = (typeof window !== "undefined") ? window.__FG_IOS_PLATFORM__ : null;
    return (p && typeof p === "object") ? p : null;
}

function isIosApp() {
    return !!platformFlags();
}

/**
 * Bảng năng lực: mỗi capability trả về true nếu tính năng DÙNG ĐƯỢC trên nền tảng hiện tại.
 * App iOS: các tính năng phụ thuộc extension (ambient glow, F5 tab, thống kê xếp hạng…) không dùng được.
 */
const CAPABILITY_SUPPORTED = {
    // Ánh sáng nền: content-main.js tự tắt khi window.__fgIosBridgeReady có mặt → chỉ chạy trong trình duyệt
    ambientGlow: () => !isIosApp(),
    // Spotify Web Player: app iOS có tab Spotify riêng nhưng lớp chặn Spotify (content-spotify.js)
    // chỉ được nạp khi hostname là spotify.com → vẫn dùng được trong app iOS
    spotify: () => true,
};

/** Ẩn các ô cài đặt không dùng được trên nền tảng hiện tại (kéo theo cả nhóm rỗng). */
function applyCapabilityVisibility() {
    const tiles = document.querySelectorAll(".setting-tile[data-capability]");
    for (const tile of tiles) {
        const cap = tile.getAttribute("data-capability");
        const supported = CAPABILITY_SUPPORTED[cap];
        const ok = supported ? supported() : true;
        tile.toggleAttribute("data-unsupported", !ok);
        tile.style.display = ok ? "" : "none";
        const input = tile.querySelector("input[type='checkbox']");
        if (input) input.disabled = !ok;
    }
    // Ẩn luôn nhóm (card) nếu mọi ô trong nhóm đều bị ẩn
    for (const card of document.querySelectorAll(".fg-group[data-group]")) {
        const own = card.querySelectorAll(".setting-tile[data-capability]");
        let visible = 0;
        for (const t of own) if (t.style.display !== "none") visible++;
        // Nhóm không có ô nào bị ẩn (vd nhóm chất lượng) thì giữ nguyên
        const allHidden = own.length > 0 && visible === 0;
        card.style.display = allHidden ? "none" : "";
    }
}

/** Lọc cài đặt theo từ khoá tìm kiếm (không ẩn ô bị khoá năng lực). */
function applySettingsSearch() {
    const input = $("settingsSearch");
    if (!input) return;
    const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
        .toLowerCase().replace(/đ/g, "d").replace(/\s+/g, " ").trim();
    const q = normalize(input.value);
    let found = false;
    for (const card of document.querySelectorAll(".fg-group[data-group]")) {
        let anyVisible = false;
        for (const tile of card.querySelectorAll(".setting-tile")) {
            if (tile.hasAttribute("data-unsupported")) continue;
            const hay = normalize((tile.dataset.search || "") + " " + tile.textContent);
            const match = !q || hay.includes(q);
            tile.style.display = match ? "" : "none";
            if (match) anyVisible = true;
        }
        card.style.display = anyVisible ? "" : "none";
        if (anyVisible) found = true;
    }
    $("settingsEmpty").hidden = !q || found;
}

/** Đổi nhãn nút theo nền tảng (trong app: mở tab nội bộ thay vì mở tab trình duyệt). */
function applyPlatformLabels() {
    if (!isIosApp()) return;
    document.documentElement.classList.add("fg-ios");
    const openYt = document.getElementById("openYoutubeBtn");
    if (openYt) {
        const label = openYt.childNodes[openYt.childNodes.length - 1];
        if (label && label.nodeType === 3) label.textContent = "Mở YouTube trong app";
    }
    const status = document.getElementById("tabStatus");
    if (status) status.textContent = "Đang xem trong app FUNNYGAME";
    // Bảng điều khiển nâng cao (options.html) chỉ có ý nghĩa trong extension trình duyệt
    const advanced = document.getElementById("openOptionsBtn");
    if (advanced) advanced.style.display = "none";
    const stats = document.getElementById("openStatsBtn");
    if (stats) stats.style.display = "none";
}

let toastTimer = null;

function todayKey() {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, "0");
    const dd = String(d.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
}

// Hàng đợi ghi chrome.storage.local — tránh race condition đọc→sửa→ghi trên cùng key
// (userStats) khi nhiều nhánh code cùng cập nhật chạy song song.
let storageWriteChain = Promise.resolve();
function enqueueStorageWrite(task) {
    storageWriteChain = storageWriteChain
        .then(() => task())
        .catch(() => { /* lỗi storage không được làm hỏng chuỗi */ });
    return storageWriteChain;
}

function getTodayCount(statsHistory, fallbackTotal) {
    if (Array.isArray(statsHistory) && statsHistory.length > 0) {
        const key = todayKey();
        const entry = statsHistory.find((h) => h.date === key);
        return entry ? (entry.count || 0) : 0;
    }
    return fallbackTotal || 0;
}

function initTabs() {
    const dockItems = document.querySelectorAll(".dock-item");
    const indicator = document.getElementById("dockIndicator");

    function moveIndicator(activeBtn) {
        if (!indicator || !activeBtn) return;
        indicator.style.width = activeBtn.offsetWidth + "px";
        indicator.style.transform = `translateX(${activeBtn.offsetLeft - 6}px)`;
    }

    dockItems.forEach((btn) => {
        btn.addEventListener("click", () => {
            const tab = btn.dataset.tab;
            dockItems.forEach((b) => {
                b.classList.remove("active");
                b.setAttribute("aria-selected", "false");
            });
            document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
            btn.classList.add("active");
            btn.setAttribute("aria-selected", "true");
            $("panel-" + tab).classList.add("active");
            $("appMain").scrollTop = 0;
            moveIndicator(btn);
        });
    });

    const active = document.querySelector(".dock-item.active");
    moveIndicator(active);
    requestAnimationFrame(() => moveIndicator(active));
}

function showToast(message) {
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function formatNumber(num) {
    return new Intl.NumberFormat("vi-VN").format(num);
}

function formatTimeSaved(blockedCount) {
    const seconds = blockedCount * 15;
    if (seconds < 60) return `${seconds} giây`;
    if (seconds < 3600) {
        const minutes = Math.floor(seconds / 60);
        const remain = seconds % 60;
        return remain > 0 ? `${minutes} phút ${remain} giây` : `${minutes} phút`;
    }
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return minutes > 0 ? `${hours} giờ ${minutes} phút` : `${hours} giờ`;
}

function animateStat(el) {
    el.classList.remove("pop");
    void el.offsetWidth;
    el.classList.add("pop");
}

function updateProgress(todayBlocked) {
    const pct = Math.min(100, (todayBlocked / dailyGoal) * 100);
    progressFill.style.width = pct + "%";
    progressLabel.textContent = `${formatNumber(Math.min(todayBlocked, dailyGoal))} / ${dailyGoal}`;
}

function updateBreakdown(breakdown) {
    const b = breakdown || { video: 0, banner: 0, overlay: 0, antiAdblock: 0, shopping: 0, spotify: 0 };
    statVideo.textContent = formatNumber(b.video || 0);
    statBanner.textContent = formatNumber(b.banner || 0);
    statOverlay.textContent = formatNumber(b.overlay || 0);
    statAnti.textContent = formatNumber(b.antiAdblock || 0);
    if (statShopping) statShopping.textContent = formatNumber(b.shopping || 0);
    if (statSpotify) statSpotify.textContent = formatNumber(b.spotify || 0);
}

function updateTabStatus() {
    if (isIosApp()) {
        // Trong app iOS: trạng thái tab do native quản lý, không có chrome.tabs thật.
        tabStatus.textContent = "Đang xem trong app FUNNYGAME";
        tabStatus.classList.add("active-platform");
        return;
    }
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const url = tabs?.[0]?.url || "";
        if (url.includes("open.spotify.com")) {
            tabStatus.textContent = "Tab hiện tại: Spotify";
            tabStatus.classList.add("active-platform");
            return;
        }
        if (!url.includes("youtube.com")) {
            tabStatus.textContent = "Tab hiện tại: không phải YouTube/Spotify";
            tabStatus.classList.remove("active-platform");
            return;
        }
        tabStatus.classList.add("active-platform");
        if (url.includes("/shorts/")) tabStatus.textContent = "Tab hiện tại: YouTube Shorts";
        else if (url.includes("music.youtube.com")) tabStatus.textContent = "Tab hiện tại: YouTube Music";
        else if (url.includes("/watch")) tabStatus.textContent = "Tab hiện tại: đang xem video";
        else if (url.includes("/live/")) tabStatus.textContent = "Tab hiện tại: live stream";
        else tabStatus.textContent = "Tab hiện tại: YouTube";
    });
}

function updateMasterUI(isEnabled) {
    if (isEnabled) {
        headerStatus.textContent = "Đang bảo vệ";
        headerStatus.classList.remove("off");
    } else {
        headerStatus.textContent = "Đã tắt";
        headerStatus.classList.add("off");
    }
    Object.values(settingInputs).forEach((input) => {
        if (input) input.disabled = !isEnabled;
    });
}

function applySettingsToUI(settings) {
    Object.keys(settingInputs).forEach((key) => {
        const input = settingInputs[key];
        if (settings[key] === undefined || !input) return;
        if (isCheckbox(input)) input.checked = !!settings[key];
        else input.value = String(settings[key]);
    });
}

// ---------- Chủ đề giao diện (Tối / Sáng / OLED / Theo hệ điều hành) ----------
// Theme được áp bằng class trên <html> để CSS chọn nhánh token tương ứng.
// "system" -> bỏ class, để @media (prefers-color-scheme) quyết định.
const UI_THEMES = ["system", "dark", "light", "oled"];
const UI_FONT_SCALES = ["1", "1.12", "1.25", "1.4"];

function applyUiTheme(theme) {
    const root = document.documentElement;
    if (!root) return;
    const t = UI_THEMES.includes(theme) ? theme : "system";
    root.classList.remove("theme-dark", "theme-light", "theme-oled");
    if (t !== "system") root.classList.add("theme-" + t);
    root.setAttribute("data-theme", t);
    // Ép colorScheme để form control (select/checkbox) của trình duyệt cũng đổi màu
    if (t === "light") root.style.colorScheme = "light";
    else if (t === "dark" || t === "oled") root.style.colorScheme = "dark";
    else root.style.colorScheme = "light dark";
}

/**
 * Cỡ chữ giao diện (Dynamic Type).
 * Mọi khai báo font-size trong CSS dùng calc(Npx * var(--font-scale)) nên chỉ cần
 * đổi biến này là toàn bộ giao diện co giãn đồng bộ.
 */
function applyUiFontScale(scale) {
    const root = document.documentElement;
    if (!root) return;
    const v = UI_FONT_SCALES.includes(String(scale)) ? String(scale) : "1";
    root.style.setProperty("--font-scale", v);
    // Giữ khung popup vừa khít: khi phóng chữ thì nới chiều rộng tương ứng
    const n = Number(v);
    root.style.setProperty("--popup-width", Math.round(392 * Math.min(n, 1.25)) + "px");
}

function getSettingsFromUI() {
    const settings = {};
    Object.keys(settingInputs).forEach((key) => {
        const input = settingInputs[key];
        if (!input) return;
        settings[key] = isCheckbox(input) ? input.checked : input.value;
    });
    return settings;
}

// ---------- Thanh công cụ video: bật/tắt từng nút ----------
// Lưu danh sách nút được bật vào settings.chipOrder (dạng mảng tên chip).
// Bridge (ios/chrome-bridge.js) đọc cùng khoá này để ẩn/hiện chip tương ứng.
const CHIP_KEYS = ["jump", "autopip", "pip", "speed", "boost", "audio", "sleep", "snap", "loop", "hd", "share"];

function getSelectedChips() {
    const picker = $("chipPicker");
    if (!picker) return CHIP_KEYS.slice();
    const on = [];
    picker.querySelectorAll('input[data-chip]').forEach((el) => {
        if (el.checked) on.push(el.getAttribute("data-chip"));
    });
    return on;
}

function applyChipsToUI(chips) {
    const picker = $("chipPicker");
    if (!picker) return;
    const set = Array.isArray(chips) && chips.length ? chips : CHIP_KEYS;
    picker.querySelectorAll('input[data-chip]').forEach((el) => {
        el.checked = set.includes(el.getAttribute("data-chip"));
    });
}

/** Hiện/ẩn ô chọn chip theo trạng thái bật của thanh công cụ. */
function syncChipPickerVisibility() {
    const toggle = $("showActionBar");
    const picker = $("chipPicker");
    if (!toggle || !picker) return;
    picker.classList.toggle("is-hidden", !toggle.checked);
}

function initChipPicker() {
    const picker = $("chipPicker");
    if (!picker) return;
    picker.addEventListener("change", () => {
        const settings = getSettingsFromUI();
        settings.chipOrder = getSelectedChips();
        chrome.storage.local.set({ settings });
        showToast("Đã cập nhật thanh công cụ");
    });
    const toggle = $("showActionBar");
    if (toggle) {
        toggle.addEventListener("change", () => {
            syncChipPickerVisibility();
            chrome.storage.local.set({ settings: getSettingsFromUI() });
            showToast(toggle.checked ? "Đã bật thanh công cụ" : "Đã ẩn thanh công cụ");
        });
    }
    syncChipPickerVisibility();
}

const licenseGate = $("licenseGate");
const licenseKey = $("licenseKey");
const licenseBtn = $("licenseBtn");
const licenseError = $("licenseError");
const licenseHint = $("licenseHint");
const headerExpiry = $("headerExpiry");
const appShell = $("appShell");

function setLicenseLocked(locked, expiryLabel) {
    appShell.classList.toggle("locked", locked);
    if (headerExpiry) {
        headerExpiry.textContent = locked ? "" : (expiryLabel || "");
        headerExpiry.style.display = locked || !expiryLabel ? "none" : "block";
    }
    if (!locked && headerStatus) {
        headerStatus.textContent = "Đang bảo vệ";
        headerStatus.classList.remove("off");
    }
    if (locked && headerStatus) {
        headerStatus.textContent = "Chưa kích hoạt";
        headerStatus.classList.add("off");
    }
}

async function applyLicenseGate() {
    // includeKey: true → cần key gốc cho đường nâng cấp key cũ (thiếu token ký số)
    let state = await FunnyLicense.load({ includeKey: true });
    // Nâng cấp từ bản cũ: đã có key nhưng chưa có token ký số → xin token từ máy chủ, không bắt nhập lại
    if (!state.ok && state.key && !state.hasToken) {
        if (licenseHint) licenseHint.textContent = "Đang nâng cấp mã lên chuẩn bảo mật mới...";
        if (licenseKey) licenseKey.value = state.key;
        const r = await FunnyLicense.recheck();
        state = await FunnyLicense.load();
        if (!state.ok && licenseError) licenseError.textContent = (r && r.message) || "Không nâng cấp được key. Hãy bấm Kích hoạt lại.";
        if (licenseHint) licenseHint.textContent = "Nhập mã kích hoạt để bật chặn quảng cáo YouTube & Spotify.";
    }
    setLicenseLocked(!state.ok, state.label);
    chrome.runtime.sendMessage({ type: "LICENSE_SYNC" });
    if (state.ok) initPopup();
}

async function submitLicense() {
    licenseError.textContent = "";
    licenseBtn.disabled = true;
    licenseBtn.textContent = "Đang kiểm tra...";
    const result = await FunnyLicense.activate(licenseKey.value);
    licenseBtn.disabled = false;
    licenseBtn.textContent = "Kích hoạt";
    if (!result.ok) {
        licenseError.textContent = result.message || "Key authentic không đúng.";
        return;
    }
    chrome.runtime.sendMessage({ type: "LICENSE_SYNC" });
    setLicenseLocked(false, result.label);
    showToast("Đã kích hoạt. Chặn quảng cáo đã bật.");
    initPopup();
}

licenseBtn.addEventListener("click", () => submitLicense());
licenseKey.addEventListener("keydown", (e) => {
    if (e.key === "Enter") submitLicense();
});

function initPopup() {
    chrome.storage.local.get(
        ["enabled", "adsBlocked", "settings", "dailyGoal", "statsBreakdown", "statsHistory"],
        (result) => {
            const isEnabled = result.enabled !== undefined ? result.enabled : true;
            const blocked = result.adsBlocked || 0;
            const settings = { ...DEFAULT_SETTINGS, ...(result.settings || {}) };
            dailyGoal = result.dailyGoal || 50;

            enableToggle.checked = isEnabled;
            applySettingsToUI(settings);
            applyChipsToUI(settings.chipOrder);
            syncChipPickerVisibility();
            applyUiTheme(settings.uiTheme);
            applyUiFontScale(settings.uiFontScale);
            updateMasterUI(isEnabled);
            adsBlockedCount.textContent = formatNumber(blocked);
            updateTimeSaved(blocked);
            updateProgress(getTodayCount(result.statsHistory, blocked));
            updateBreakdown(result.statsBreakdown);
        }
    );

    if (chrome.storage.session) {
        chrome.storage.session.get(["sessionAds"], (result) => {
            sessionCount.textContent = formatNumber(result.sessionAds || 0);
        });
    }

    updateTabStatus();
    touchCurrentUser();
}

function touchCurrentUser() {
    // Serialize với confirmResetBtn: cả hai đều đọc→sửa→ghi userStats.
    enqueueStorageWrite(async () => {
        const result = await chrome.storage.local.get(["userStats"]);
        const userStats = result.userStats;
        if (!userStats?.users) return;
        const id = userStats.currentId;
        const user = userStats.users[id];
        if (!user) return;
        user.lastActive = Date.now();
        const today = todayKey();
        if (!Array.isArray(user.days)) user.days = [];
        if (!user.days.includes(today)) user.days.push(today);
        await chrome.storage.local.set({ userStats });
    });
}
function updateTimeSaved(blockedCount) {
    timeSavedCount.textContent = formatTimeSaved(blockedCount);
}

enableToggle.addEventListener("change", () => {
    const isEnabled = enableToggle.checked;
    chrome.storage.local.set({ enabled: isEnabled });
    updateMasterUI(isEnabled);
    showToast(isEnabled ? "Đã bật bảo vệ YouTube & Spotify" : "Đã tắt chặn quảng cáo");
});

Object.keys(settingInputs).forEach((key) => {
    if (!settingInputs[key]) return;
    settingInputs[key].addEventListener("change", () => {
        chrome.storage.local.set({ settings: getSettingsFromUI() });
        if (key === "uiTheme") {
            applyUiTheme(settingInputs[key].value);
            showToast("Đã đổi chủ đề giao diện");
            return;
        }
        if (key === "uiFontScale") {
            applyUiFontScale(settingInputs[key].value);
            showToast("Đã đổi cỡ chữ giao diện");
            return;
        }
        showToast("Đã lưu cài đặt");
    });
});

chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "local") {
        if (changes.adsBlocked) {
            const count = changes.adsBlocked.newValue || 0;
            adsBlockedCount.textContent = formatNumber(count);
            animateStat(adsBlockedCount);
            updateTimeSaved(count);
            chrome.storage.local.get(["statsHistory"], (r) => {
                updateProgress(getTodayCount(r.statsHistory, count));
            });
        }
        if (changes.statsHistory) {
            chrome.storage.local.get(["adsBlocked"], (r) => {
                updateProgress(getTodayCount(changes.statsHistory.newValue, r.adsBlocked || 0));
            });
        }
        if (changes.statsBreakdown) {
            updateBreakdown(changes.statsBreakdown.newValue);
        }
        if (changes.dailyGoal) {
            dailyGoal = changes.dailyGoal.newValue || 50;
            chrome.storage.local.get(["adsBlocked", "statsHistory"], (r) => {
                updateProgress(getTodayCount(r.statsHistory, r.adsBlocked || 0));
            });
        }
        if (changes.enabled) {
            enableToggle.checked = changes.enabled.newValue;
            updateMasterUI(changes.enabled.newValue);
        }
        if (changes.licenseToken || changes.licenseSig || changes.licenseKey) {
            FunnyLicense.load().then((state) => {
                setLicenseLocked(!state.ok, state.label);
            });
        }
    }
    if (area === "session" && changes.sessionAds) {
        sessionCount.textContent = formatNumber(changes.sessionAds.newValue || 0);
        animateStat(sessionCount);
    }
});

refreshTabBtn.addEventListener("click", () => {
    if (chrome.tabs && typeof chrome.tabs.reload === "function") {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs?.[0]) {
                chrome.tabs.reload(tabs[0].id);
                showToast("Đang tải lại trang...");
            }
        });
        return;
    }
    showToast("Không tải lại được trang từ đây — hãy vuốt xuống để tải lại");
});

openYoutubeBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: "https://www.youtube.com" });
    showToast("Đang mở YouTube");
});

openOptionsBtn.addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
});

openStatsBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: chrome.runtime.getURL("stats.html") });
});

const reportAdBtn = $("reportAdBtn");
reportAdBtn.addEventListener("click", () => {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const tab = tabs?.[0];
        if (!tab || !/youtube\.com/.test(tab.url || "")) {
            showToast("Hãy mở tab YouTube đang có quảng cáo rồi bấm lại");
            return;
        }
        chrome.tabs.sendMessage(tab.id, { type: "FG_DIAG" }, async (res) => {
            if (chrome.runtime.lastError || !res) {
                showToast("Không đọc được tab — tải lại trang YouTube rồi thử lại");
                return;
            }
            const text = "FUNNYGAME báo lỗi QC\n" + JSON.stringify(res, null, 1);
            try {
                await navigator.clipboard.writeText(text);
                showToast("Đã chép thông tin — dán gửi cho người hỗ trợ");
            } catch {
                showToast("Không chép được vào clipboard");
            }
        });
    });
});

resetStatsBtn.addEventListener("click", () => resetModal.classList.add("show"));
cancelResetBtn.addEventListener("click", () => resetModal.classList.remove("show"));

confirmResetBtn.addEventListener("click", () => {
    enqueueStorageWrite(async () => {
        const res = await chrome.storage.local.get(["userStats"]);
        const userStats = res.userStats || { currentId: "guest", users: {} };
        Object.values(userStats.users || {}).forEach((user) => {
            user.adsBlocked = 0;
            user.days = [];
        });
        await chrome.storage.local.set({
            adsBlocked: 0,
            statsBreakdown: { video: 0, banner: 0, overlay: 0, antiAdblock: 0, shopping: 0, spotify: 0 },
            statsHistory: [],
            userStats,
        });
        if (chrome.storage.session) chrome.storage.session.set({ sessionAds: 0 });
        adsBlockedCount.textContent = "0";
        sessionCount.textContent = "0";
        timeSavedCount.textContent = "0 giây";
        updateProgress(0);
        updateBreakdown({});
        resetModal.classList.remove("show");
        showToast("Đã đặt lại thống kê");
    });
});

resetModal.addEventListener("click", (e) => {
    if (e.target === resetModal) resetModal.classList.remove("show");
});

versionBadge.textContent = "v" + chrome.runtime.getManifest().version;

// ---------- Chẩn đoán (chỉ trong app iOS) ----------
// Cầu nối native chỉ tồn tại khi chạy trong WKWebView của app; trên extension desktop thẻ này luôn ẩn.
function nativeBridge() {
    try {
        return (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.fgBridge) || null;
    } catch { return null; }
}

function diagPost(payload) {
    const b = nativeBridge();
    if (b) b.postMessage(payload);
}

// Swift gọi hàm này để cập nhật trạng thái (số sự kiện, kích thước, đang bật/tắt)
window.__fgDiagStatus = function (s) {
    const en = $("diagEnabled");
    const st = $("diagStatus");
    if (!s || !en || !st) return;
    en.checked = !!s.enabled;
    const kb = Math.max(0, Math.round((Number(s.bytes) || 0) / 102.4) / 10);
    st.textContent = (s.enabled ? "Đang ghi" : "Đã tắt") + " · " + (Number(s.count) || 0) + " sự kiện · " + kb + " KB. Chỉ lưu trên máy này, không tự gửi đi.";
};

let diagBound = false;
function initDiagCard() {
    const card = $("diagCard");
    if (!card) return;
    if (!nativeBridge()) {
        card.style.display = "none";
        return;
    }
    card.style.display = "";
    if (!diagBound) {
        diagBound = true;
        $("diagEnabled").addEventListener("change", (e) => diagPost({ action: "diagSetEnabled", on: !!e.target.checked }));
        $("diagExportBtn").addEventListener("click", () => diagPost({ action: "diagExport" }));
        $("diagClearBtn").addEventListener("click", () => {
            diagPost({ action: "diagClear" });
            showToast("Đã xoá nhật ký chẩn đoán");
        });
    }
    diagPost({ action: "diagStatus" });
}
window.__fgInitDiagCard = initDiagCard;

initTabs();
applyCapabilityVisibility();
applyPlatformLabels();
applyLicenseGate();
initDiagCard();
initChipPicker();

// Ô tìm kiếm cài đặt (chỉ hiện khi có nhiều nhóm cài đặt)
const settingsSearchEl = $("settingsSearch");
if (settingsSearchEl) {
    settingsSearchEl.addEventListener("input", applySettingsSearch);
    settingsSearchEl.addEventListener("search", applySettingsSearch);
}
