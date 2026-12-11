const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopSetup", {
  getSettings: () => ipcRenderer.invoke("setup:get-settings"),
  saveSettings: (settings) => ipcRenderer.invoke("setup:save-settings", settings),
});

contextBridge.exposeInMainWorld("desktopPrint", {
  saveAndOpenPdf: (fileName, pdfData) => ipcRenderer.invoke("invoice:save-and-open-pdf", fileName, pdfData),
  onShortcut: (callback) => {
    if (typeof callback !== "function") return () => {};
    const listener = (_event, shortcut) => callback(shortcut);
    ipcRenderer.on("app:shortcut", listener);
    return () => ipcRenderer.removeListener("app:shortcut", listener);
  },
});
