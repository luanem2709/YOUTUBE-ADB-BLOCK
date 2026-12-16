/**
 * Đóng gói extension thành file zip để sideload / upload store.
 * Chạy: node scripts/build.js
 */
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const outName = `funnygame-adblock-v${manifest.version}.zip`;
const outPath = path.join(root, "dist", outName);

const include = [
    "manifest.json",
    "background.js",
    "license.js",
    "content.js",
    "content-main.js",
    "content-yt-net.js",
    "content.css",
    "content-spotify.js",
    "content-spotify-main.js",
    "popup.html",
    "popup.css",
    "popup.js",
    "options.html",
    "options.css",
    "options.js",
    "stats.html",
    "stats.css",
    "stats.js",
    ...require("./extension-images"),
    "rules",
    "_locales",
    "PRIVACY.md",
];

fs.mkdirSync(path.join(root, "dist"), { recursive: true });

// Tạo lại ZIP để không giữ tài nguyên thừa khi build lại cùng phiên bản.
if (fs.existsSync(outPath)) fs.unlinkSync(outPath);
if (process.platform === "win32") {
    const staging = path.join(root, "dist", "_staging");
    if (fs.existsSync(staging)) fs.rmSync(staging, { recursive: true });
    fs.mkdirSync(staging, { recursive: true });

    include.forEach((item) => {
        const src = path.join(root, item);
        const dest = path.join(staging, item);
        if (fs.statSync(src).isDirectory()) {
            fs.cpSync(src, dest, { recursive: true });
        } else {
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.copyFileSync(src, dest);
        }
    });

    execSync(
        `powershell -NoProfile -Command "Compress-Archive -Path '${staging}\\*' -DestinationPath '${outPath}' -Force"`,
        { stdio: "inherit" }
    );
    fs.rmSync(staging, { recursive: true });
} else {
    execSync(`cd "${root}" && zip -r "${outPath}" ${include.join(" ")}`, { stdio: "inherit" });
}

// Giữ các bản trước ngoài danh sách ZIP phát hành, không đụng tới ZIP khác.
const dist = path.dirname(outPath);
for (const file of fs.readdirSync(dist)) {
    const match = /^funnygame-(?:adblock|mobile|safari-source)-v([\d.]+)\.zip$/.exec(file);
    if (!match || match[1] === manifest.version) continue;
    const archive = path.join(dist, "archive");
    fs.mkdirSync(archive, { recursive: true });
    const dest = path.join(archive, file);
    if (!fs.existsSync(dest)) fs.renameSync(path.join(dist, file), dest);
}
console.log("Đã tạo:", outPath);
