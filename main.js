const { app, BrowserWindow, ipcMain } = require('electron');
const robot = require('robotjs');
const { uIOhook, UiohookKey } = require('uiohook-napi');

let win;
let points = [];
let startPos = { x: 0, y: 0 };
let isRecording = false;
let isPlaying = false;

// Cấu hình mặc định
let config = {
  speed: 1000,
  loopCount: 1,
  isInfinite: false,
  keys: {
    start: 59,  // F1
    record: 60, // F2
    play: 62,   // F4
    stop: 1     // Esc
  }
};

function createWindow() {
  win = new BrowserWindow({
    width: 450,
    height: 600,
    webPreferences: { nodeIntegration: true, contextIsolation: false }
  });
  win.loadFile('index.html');
}

app.whenReady().then(() => {
  createWindow();

  uIOhook.on('keydown', (e) => {

    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;

    if (e.keycode === config.keys.start) startRecording();
    else if (e.keycode === config.keys.record) recordPoint();
    else if (e.keycode === config.keys.play) startPlayback();
    else if (e.keycode === config.keys.stop) stopAll();
  });

  uIOhook.start();
});

function startRecording() {
  if (isPlaying) return;
  const mouse = robot.getMousePos();
  startPos = { x: mouse.x, y: mouse.y };
  points = [];
  isRecording = true;
  updateStatus(`Đang ghi từ gốc: ${startPos.x}, ${startPos.y}`);
}

function recordPoint() {
  if (!isRecording) return;
  const mouse = robot.getMousePos();
  points.push({
    dx: mouse.x - startPos.x,
    dy: mouse.y - startPos.y
  });
  updateStatus(`Đã lưu điểm ${points.length}`);
}

async function startPlayback() {

  if (isRecording || isPlaying || points.length === 0) return;
  isPlaying = true;

  let currentLoop = 0;
  const basePos = robot.getMousePos();
  const nextPos = { x: basePos.x, y: basePos.y };

  updateStatus("Bắt đầu phát lại...");

  while (isPlaying && (config.isInfinite || currentLoop < config.loopCount)) {

    robot.moveMouse(basePos.x, basePos.y);
    robot.mouseClick("left");

    await new Promise(r => setTimeout(r, config.speed));

    for (const p of points) {
      if (!isPlaying) break;
      updateStatus(`Đang lặp: ${currentLoop} ${config.isInfinite ? '(Vô hạn)' : '/ ' + config.loopCount}`);
      robot.moveMouse(nextPos.x + p.dx, nextPos.y + p.dy);
      robot.mouseClick("left");

      await new Promise(r => setTimeout(r, config.speed));
    }
    currentLoop++;
    updateStatus(`Đang lặp: ${currentLoop} ${config.isInfinite ? '(Vô hạn)' : '/ ' + config.loopCount}`);
  }

  isPlaying = false;
  updateStatus("Đã dừng phát lại.");
}

function stopAll() {
  isRecording = false;
  isPlaying = false;
  updateStatus("Đã dừng khẩn cấp (ESC)");
}

function updateStatus(msg) {
  if (win) win.webContents.send('status-update', msg);
}

// Nhận cài đặt từ UI
ipcMain.on('update-settings', (event, data) => {
  config.speed = parseInt(data.speed);
  config.loopCount = parseInt(data.loopCount);
  config.isInfinite = data.isInfinite;
  config.keys.start = UiohookKey.F1;
  config.keys.record = UiohookKey.F2;
  config.keys.play = UiohookKey.F4;
  updateStatus("Đã cập nhật cài đặt!");
});
