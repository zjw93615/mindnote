import { app as n, BrowserWindow as t } from "electron";
import o from "node:path";
import { fileURLToPath as l } from "node:url";
const r = o.dirname(l(import.meta.url));
process.env.DIST = o.join(r, "../dist");
const i = process.env.DIST;
process.env.VITE_PUBLIC = n.isPackaged ? i : o.join(i, "../public");
let e;
const s = process.env.VITE_DEV_SERVER_URL;
function a() {
  e = new t({
    icon: o.join(process.env.VITE_PUBLIC, "electron-vite.svg"),
    webPreferences: {
      preload: o.join(r, "preload.js")
    }
  }), e.webContents.on("did-finish-load", () => {
    e?.webContents.send("main-process-message", (/* @__PURE__ */ new Date()).toLocaleString());
  }), s ? e.loadURL(s) : e.loadFile(o.join(process.env.DIST, "index.html"));
}
n.on("window-all-closed", () => {
  process.platform !== "darwin" && (n.quit(), e = null);
});
n.on("activate", () => {
  t.getAllWindows().length === 0 && a();
});
n.whenReady().then(a);
