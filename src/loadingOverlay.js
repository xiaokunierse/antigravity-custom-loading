"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadingOverlayAction = loadingOverlayAction;
exports.attachLoadingOverlay = attachLoadingOverlay;
const crypto = __importStar(require("crypto"));
const electron_1 = require("electron");
const utils_1 = require("./utils");
/**
 * Active greeting preset:
 * - 'xiaokun' (default): "Welcome Xiaokun"
 * - 'amara':             "Welcome Amara"
 * - 'antigravity':       "Welcome Antigravity"
 *
 * Switch via `scripts/patch_asar.py --preset <name>` (or `install.bat <name>`)
 * or edit this constant directly.
 */
const ACTIVE_GREETING_PRESET = 'xiaokun';
const ACTION_ORIGIN = 'https://agy-loading.invalid';
const ACTIONS = [
    'minimize',
    'maximize',
    'close',
];
const GLYPHS = {
    minimize: '<path d="M1.5 6.5h10"/>',
    maximize: '<rect x="1.5" y="1.5" width="10" height="10" rx="1.6"/>',
    close: '<path d="M2 2l9 9M11 2l-9 9"/>',
};
const LABELS = {
    minimize: 'Minimize',
    maximize: 'Maximize',
    close: 'Close',
};
function windowControlsHtml(foregroundColor, token) {
    const fg = '#e5e7eb';
    const style = `
  .drag-strip {
    position: fixed;
    top: 0;
    left: 0;
    right: 112px;
    height: 38px;
    z-index: 15;
    -webkit-app-region: drag;
  }
  .window-controls {
    position: fixed;
    top: 11px;
    right: 8px;
    z-index: 20;
    display: flex;
    gap: 2px;
  }
  .window-controls a {
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    color: ${fg};
    opacity: 0.72;
    cursor: default;
    -webkit-app-region: no-drag;
    -webkit-user-drag: none;
  }
  .window-controls a:hover {
    opacity: 1;
    background: rgba(255, 255, 255, 0.12);
  }
  .window-controls a.close:hover {
    opacity: 1;
    background: #e81123;
    color: #ffffff;
  }`;
    const buttons = ACTIONS.map((action) => `<a class="${action}" href="${ACTION_ORIGIN}/${action}?token=${token}"` +
        ` title="${LABELS[action]}" aria-label="${LABELS[action]}">` +
        '<svg aria-hidden="true" width="13" height="13" viewBox="0 0 13 13"' +
        ' fill="none" stroke="currentColor" stroke-width="1.2"' +
        ` stroke-linecap="round" stroke-linejoin="round">${GLYPHS[action]}</svg>` +
        '</a>').join('');
    return {
        style,
        markup: `<div class="drag-strip"></div><div class="window-controls">${buttons}</div>`,
    };
}
function loadingOverlayAction(url, token) {
    if (!token || typeof url !== 'string') {
        return undefined;
    }
    let parsed;
    try {
        parsed = new URL(url);
    }
    catch {
        return undefined;
    }
    if (parsed.origin !== ACTION_ORIGIN ||
        parsed.searchParams.get('token') !== token) {
        return undefined;
    }
    return ACTIONS.find((action) => parsed.pathname === `/${action}`);
}
function overlaySignalAction(url, doneToken) {
    if (!doneToken || typeof url !== 'string') {
        return undefined;
    }
    try {
        const parsed = new URL(url);
        if (parsed.origin !== ACTION_ORIGIN ||
            parsed.searchParams.get('token') !== doneToken) {
            return undefined;
        }
        if (parsed.pathname === '/reveal') {
            return 'reveal';
        }
        if (parsed.pathname === '/done') {
            return 'done';
        }
        return undefined;
    }
    catch {
        return undefined;
    }
}
function getLoadingHtml(foregroundColor, backgroundColor, controlsToken, doneToken) {
    const controls = controlsToken
        ? windowControlsHtml(foregroundColor, controlsToken)
        : { style: '', markup: '<div class="drag-strip" style="position:fixed;top:0;left:0;right:0;height:38px;z-index:15;-webkit-app-region:drag;"></div>' };
    const revealUrl = `${ACTION_ORIGIN}/reveal?token=${doneToken}`;
    const doneUrl = `${ACTION_ORIGIN}/done?token=${doneToken}`;
    return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #131313;
    -webkit-user-select: none;
    user-select: none;
  }
  html.revealing, html.revealing body {
    background: transparent;
  }
  #stage {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    z-index: 1;
    cursor: default;
  }${controls.style}
</style>
</head>
<body>
  <canvas id="stage"></canvas>
  ${controls.markup}
<script>
(function () {
  var ACTIVE_PRESET = ${JSON.stringify(ACTIVE_GREETING_PRESET)};
  var REVEAL_URL = ${JSON.stringify(revealUrl)};
  var DONE_URL = ${JSON.stringify(doneUrl)};
  var canvas = document.getElementById('stage');
  var ctx = canvas.getContext('2d', { alpha: true });

  var layer = document.createElement('canvas');
  var lctx = layer.getContext('2d', { alpha: true });

  var agyLogoPath = new Path2D(
    'M144.248 149.062C151.748 154.688 162.998 150.938 152.685 140.625' +
    'C121.748 110.625 128.31 28.125 89.8727 28.125' +
    'C51.4352 28.125 57.9977 110.625 27.0602 140.625' +
    'C15.8102 151.875 27.9977 154.688 35.4977 149.062' +
    'C64.5602 129.375 62.6852 94.6875 89.8727 94.6875' +
    'C117.06 94.6875 115.185 129.375 144.248 149.062Z'
  );

  var geminiTex = (function () {
    var sz = 160;
    var c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    var g = c.getContext('2d');
    var img = g.createImageData(sz, sz);
    var d = img.data;
    var anchors = [
      { x: 0.0,  y: -1.0, r: 242, g: 76,  b: 90,  p: 1.55 },
      { x: 1.0,  y: 0.0,  r: 52,  g: 148, b: 252, p: 1.85 },
      { x: 0.0,  y: 1.0,  r: 36,  g: 206, b: 134, p: 1.55 },
      { x: -1.0, y: 0.0,  r: 250, g: 204, b: 24,  p: 1.48 },
      { x: 0.14, y: 0.02, r: 92,  g: 166, b: 254, p: 1.05 }
    ];
    for (var py = 0; py < sz; py++) {
      var ny = (py / (sz - 1)) * 2 - 1;
      for (var px = 0; px < sz; px++) {
        var nx = (px / (sz - 1)) * 2 - 1;
        var wsum = 0, rr = 0, gg = 0, bb = 0;
        for (var k = 0; k < anchors.length; k++) {
          var a = anchors[k];
          var dx = nx - a.x, dy = ny - a.y;
          var dist2 = dx * dx + dy * dy + 0.052;
          var w = a.p / (dist2 * Math.sqrt(dist2));
          wsum += w;
          rr += a.r * w;
          gg += a.g * w;
          bb += a.b * w;
        }
        var idx = (py * sz + px) * 4;
        d[idx] = Math.min(255, (rr / wsum) | 0);
        d[idx + 1] = Math.min(255, (gg / wsum) | 0);
        d[idx + 2] = Math.min(255, (bb / wsum) | 0);
        d[idx + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  })();

  // Liquid-ink calligraphy engine: uniform 2.2px arc-length resampling + Gaussian pressure smoothing
  function buildCalligraphyStroke(ctrlPts, isCrossbar) {
    var n = ctrlPts.length;
    var ext = [
      [2 * ctrlPts[0][0] - ctrlPts[1][0], 2 * ctrlPts[0][1] - ctrlPts[1][1]]
    ].concat(ctrlPts, [
      [2 * ctrlPts[n - 1][0] - ctrlPts[n - 2][0], 2 * ctrlPts[n - 1][1] - ctrlPts[n - 2][1]]
    ]);
    var raw = [];
    var samplesPerSeg = 20;
    for (var i = 0; i < n - 1; i++) {
      var p0 = ext[i], p1 = ext[i + 1], p2 = ext[i + 2], p3 = ext[i + 3];
      var t0 = 0;
      var t1 = t0 + Math.sqrt(Math.max(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), 1e-4));
      var t2 = t1 + Math.sqrt(Math.max(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), 1e-4));
      var t3 = t2 + Math.sqrt(Math.max(Math.hypot(p3[0] - p2[0], p3[1] - p2[1]), 1e-4));
      var end = i === n - 2 ? samplesPerSeg : samplesPerSeg - 1;
      for (var s = 0; s <= end; s++) {
        var t = t1 + (t2 - t1) * (s / samplesPerSeg);
        var a1x = ((t1 - t) * p0[0] + (t - t0) * p1[0]) / (t1 - t0);
        var a1y = ((t1 - t) * p0[1] + (t - t0) * p1[1]) / (t1 - t0);
        var a2x = ((t2 - t) * p1[0] + (t - t1) * p2[0]) / (t2 - t1);
        var a2y = ((t2 - t) * p1[1] + (t - t1) * p2[1]) / (t2 - t1);
        var a3x = ((t3 - t) * p2[0] + (t - t2) * p3[0]) / (t3 - t2);
        var a3y = ((t3 - t) * p2[1] + (t - t2) * p3[1]) / (t3 - t2);
        var b1x = ((t2 - t) * a1x + (t - t0) * a2x) / (t2 - t0);
        var b1y = ((t2 - t) * a1y + (t - t0) * a2y) / (t2 - t0);
        var b2x = ((t3 - t) * a2x + (t - t1) * a3x) / (t3 - t1);
        var b2y = ((t3 - t) * a2y + (t - t1) * a3y) / (t3 - t1);
        raw.push([
          ((t2 - t) * b1x + (t - t1) * b2x) / (t2 - t1),
          ((t2 - t) * b1y + (t - t1) * b2y) / (t2 - t1)
        ]);
      }
    }

    var rawLens = new Float32Array(raw.length);
    var total = 0;
    for (var r = 1; r < raw.length; r++) {
      total += Math.hypot(raw[r][0] - raw[r - 1][0], raw[r][1] - raw[r - 1][1]);
      rawLens[r] = total;
    }
    var count = Math.max(8, Math.round(total / 2.2));
    var pts = new Array(count);
    var lens = new Float32Array(count);
    var ri = 1;
    for (var j = 0; j < count; j++) {
      var target = (j / (count - 1)) * total;
      lens[j] = target;
      while (ri < raw.length - 1 && rawLens[ri] < target) ri++;
      var prevL = rawLens[ri - 1];
      var segL = Math.max(rawLens[ri] - prevL, 1e-5);
      var f = (target - prevL) / segL;
      pts[j] = [
        raw[ri - 1][0] + (raw[ri][0] - raw[ri - 1][0]) * f,
        raw[ri - 1][1] + (raw[ri][1] - raw[ri - 1][1]) * f
      ];
    }

    var radii = new Float32Array(count);
    if (isCrossbar) {
      for (var c = 0; c < count; c++) {
        var u = c / Math.max(1, count - 1);
        radii[c] = 1.9 + 1.75 * Math.pow(Math.sin(Math.PI * u), 0.85);
      }
    } else {
      var dyRaw = new Float32Array(count);
      for (var d = 1; d < count; d++) {
        var dx = pts[d][0] - pts[d - 1][0];
        var dy = pts[d][1] - pts[d - 1][1];
        var dl = Math.hypot(dx, dy);
        dyRaw[d] = dl > 1e-5 ? dy / dl : 0;
      }
      dyRaw[0] = dyRaw[1];

      var sigma = 5.5;
      var rad = 16;
      var kern = new Float32Array(rad * 2 + 1);
      var ksum = 0;
      for (var o = -rad; o <= rad; o++) {
        var w = Math.exp(-0.5 * (o / sigma) * (o / sigma));
        kern[o + rad] = w;
        ksum += w;
      }
      for (var k = 0; k < count; k++) {
        var acc = 0;
        for (var o2 = -rad; o2 <= rad; o2++) {
          var idx = k + o2;
          if (idx < 0) idx = 0;
          else if (idx >= count) idx = count - 1;
          acc += dyRaw[idx] * kern[o2 + rad];
        }
        var avgDy = acc / ksum;
        var pressure = Math.pow(Math.max(0, avgDy), 1.15);
        var tipTaper = 1.0;
        if (k < 10) tipTaper = 0.55 + 0.45 * (k / 10);
        else if (k > count - 10) tipTaper = 0.58 + 0.42 * ((count - 1 - k) / 10);
        radii[k] = (2.65 + 4.85 * pressure) * tipTaper;
      }
    }
    return { pts: pts, lens: lens, radii: radii, total: total };
  }

  var WELCOME_CTRL = [
    [46, 98], [60, 74], [80, 66], [89, 77],
    [82, 128], [75, 174], [83, 187], [98, 175],
    [122, 126], [138, 94], [144, 96],
    [140, 136], [137, 175], [146, 187], [161, 173],
    [185, 124], [204, 76], [215, 66], [221, 76],
    [208, 126], [202, 168], [213, 185], [233, 177],
    [256, 158], [274, 137], [268, 125], [251, 130],
    [237, 152], [238, 178], [255, 187], [280, 172],
    [308, 134], [330, 84], [336, 63], [324, 61],
    [308, 92], [290, 146], [288, 178], [301, 187], [324, 173],
    [344, 145], [362, 129], [371, 130],
    [358, 127], [341, 139], [330, 164], [336, 184], [354, 187], [377, 172],
    [386, 145], [402, 128], [416, 131],
    [401, 126], [384, 144], [380, 172], [393, 187], [413, 181], [425, 155], [422, 133],
    [421, 139], [434, 146], [452, 140],
    [463, 128], [468, 136], [458, 172], [455, 186],
    [461, 166], [478, 136], [494, 128], [500, 138],
    [490, 172], [488, 186],
    [494, 166], [512, 136], [528, 128], [534, 138],
    [524, 172], [527, 186], [547, 180],
    [570, 161], [587, 138], [582, 126], [566, 131],
    [553, 154], [555, 179], [572, 187], [598, 178],
    [626, 170], [654, 175], [680, 164]
  ];

  var PRESETS = {
    xiaokun: {
      minX: 46, maxX: 1265, cy: 126, exitPt: [1265, 158],
      strokes: [
        {
          start: 0.98, dur: 2.34,
          data: buildCalligraphyStroke(WELCOME_CTRL.concat([
            [708, 136], [736, 98], [766, 70], [786, 62], [801, 69]
          ]), false)
        },
        {
          start: 3.38, dur: 1.74,
          data: buildCalligraphyStroke([
            [694, 77], [710, 62], [727, 67],
            [743, 102], [757, 144], [771, 178], [788, 187], [810, 174],
            [826, 148], [836, 128], [830, 152], [824, 178], [835, 187], [856, 173],
            [874, 144], [891, 129], [898, 131],
            [885, 127], [868, 139], [858, 164], [864, 185], [881, 186],
            [898, 166], [909, 132], [903, 160], [902, 182], [916, 187], [936, 173],
            [945, 145], [961, 128], [975, 131],
            [960, 126], [943, 144], [939, 172], [952, 187], [972, 181], [984, 155], [981, 133],
            [980, 139], [992, 145], [1008, 136],
            [1030, 106], [1051, 72], [1057, 60], [1044, 59],
            [1028, 90], [1011, 146], [1004, 186],
            [1012, 160], [1031, 134], [1049, 127], [1056, 138],
            [1044, 154], [1024, 161], [1038, 168], [1051, 183], [1066, 187], [1085, 172],
            [1101, 144], [1109, 128], [1101, 158], [1098, 181], [1111, 187],
            [1129, 168], [1141, 133], [1143, 128], [1135, 160], [1134, 182], [1147, 187], [1165, 173],
            [1179, 144], [1189, 128], [1195, 136], [1185, 172], [1182, 186],
            [1188, 166], [1206, 136], [1223, 128], [1229, 138],
            [1219, 172], [1223, 186], [1244, 180], [1265, 158]
          ], false)
        }
      ],
      dots: [{ pos: [844, 101], start: 3.76, dur: 0.22 }]
    },
    amara: {
      minX: 46, maxX: 1149, cy: 126, exitPt: [1149, 160],
      strokes: [
        {
          start: 0.98, dur: 2.48,
          data: buildCalligraphyStroke(WELCOME_CTRL.slice(0, -3).concat([
            [624, 171], [650, 176], [674, 182], [690, 176],
            [714, 142], [744, 92], [766, 62], [772, 65],
            [764, 108], [754, 154], [752, 182], [763, 187], [780, 177]
          ]), false)
        },
        {
          start: 3.50, dur: 0.22,
          data: buildCalligraphyStroke([[705, 144], [732, 140], [756, 137], [770, 136]], true)
        },
        {
          start: 3.74, dur: 1.38,
          data: buildCalligraphyStroke([
            [778, 177], [790, 150], [802, 130], [808, 135],
            [798, 171], [795, 186],
            [801, 164], [819, 135], [836, 127], [842, 136],
            [832, 171], [829, 186],
            [835, 164], [853, 135], [870, 127], [876, 136],
            [866, 171], [869, 186], [889, 175],
            [916, 146], [933, 130], [938, 132],
            [925, 127], [910, 139], [902, 163], [907, 183], [922, 186],
            [938, 170], [947, 134], [948, 129],
            [942, 160], [942, 181], [954, 187], [972, 174],
            [986, 152], [997, 128], [999, 134],
            [990, 164], [985, 186],
            [991, 161], [1005, 137], [1020, 128], [1032, 131],
            [1036, 141], [1048, 141],
            [1068, 131], [1085, 127], [1092, 131],
            [1079, 126], [1063, 138], [1054, 162], [1059, 183], [1075, 186],
            [1091, 170], [1100, 134], [1101, 129],
            [1095, 160], [1095, 181], [1107, 187], [1128, 179], [1149, 160]
          ], false)
        }
      ],
      dots: []
    },
    antigravity: {
      minX: 46, maxX: 1425, cy: 138, exitPt: [1425, 148],
      strokes: [
        {
          start: 0.98, dur: 2.02,
          data: buildCalligraphyStroke(WELCOME_CTRL.slice(0, -3).concat([
            [624, 171], [650, 176], [674, 182], [690, 176],
            [714, 142], [744, 92], [766, 62], [772, 65],
            [764, 108], [754, 154], [752, 182], [763, 187], [780, 177]
          ]), false)
        },
        {
          start: 3.02, dur: 0.16,
          data: buildCalligraphyStroke([[705, 144], [732, 140], [756, 137], [770, 136]], true)
        },
        {
          start: 3.20, dur: 1.92,
          data: buildCalligraphyStroke([
            [778, 177], [790, 150], [802, 130], [808, 135],
            [798, 171], [795, 186],
            [801, 164], [819, 135], [836, 127], [842, 136],
            [832, 171], [835, 186], [855, 174],
            [873, 140], [888, 96], [892, 82], [888, 98],
            [875, 152], [871, 180], [882, 187], [902, 174],
            [917, 148], [926, 128], [920, 152], [914, 178], [925, 187], [944, 173],
            [962, 146], [979, 130], [984, 132],
            [971, 127], [956, 139], [948, 163], [953, 184], [969, 185],
            [985, 166], [995, 131],
            [984, 170], [969, 218], [955, 245], [944, 247], [939, 236],
            [951, 214], [979, 188], [1008, 172],
            [1022, 150], [1033, 128], [1035, 134],
            [1026, 164], [1021, 186],
            [1027, 161], [1041, 137], [1056, 128], [1068, 131],
            [1072, 141], [1084, 141],
            [1104, 131], [1121, 127], [1128, 131],
            [1115, 126], [1099, 138], [1090, 162], [1095, 183], [1111, 186],
            [1127, 170], [1136, 134], [1137, 129],
            [1131, 160], [1131, 181], [1143, 187], [1160, 174],
            [1174, 146], [1181, 130], [1184, 142],
            [1177, 173], [1183, 187], [1195, 180],
            [1213, 155], [1222, 131], [1218, 138], [1227, 145], [1241, 140],
            [1252, 131], [1255, 129], [1248, 154], [1243, 179], [1254, 187], [1273, 174],
            [1291, 140], [1306, 96], [1310, 82], [1306, 98],
            [1293, 152], [1289, 180], [1300, 187], [1319, 174],
            [1335, 146], [1344, 128], [1336, 158], [1334, 180], [1347, 186],
            [1364, 168], [1377, 133], [1379, 128],
            [1368, 168], [1353, 218], [1339, 245], [1328, 247], [1324, 236],
            [1337, 213], [1369, 186], [1401, 168], [1425, 148]
          ], false)
        },
        {
          start: 3.66, dur: 0.16,
          data: buildCalligraphyStroke([[872, 110], [892, 107], [910, 105]], true)
        },
        {
          start: 4.74, dur: 0.16,
          data: buildCalligraphyStroke([[1290, 110], [1310, 107], [1328, 105]], true)
        }
      ],
      dots: [
        { pos: [934, 101], start: 3.82, dur: 0.20 },
        { pos: [1263, 101], start: 4.58, dur: 0.20 }
      ]
    }
  };

  var preset = PRESETS[ACTIVE_PRESET] || PRESETS.xiaokun;
  var TEXT_MIN_X = preset.minX, TEXT_MAX_X = preset.maxX;
  var TEXT_CX = (TEXT_MIN_X + TEXT_MAX_X) * 0.5;
  var TEXT_CY = preset.cy;

  var unitStar = (function () {
    var a = 0.045, b = 0.965, c = 0.140, d = 0.520, tip = 1.032;
    var pts = [];
    function addCubic(p0, p1, p2, p3, steps, includeLast) {
      var end = includeLast ? steps : steps - 1;
      for (var i = 0; i <= end; i++) {
        var t = i / steps, mt = 1 - t;
        pts.push([
          mt*mt*mt*p0[0] + 3*mt*mt*t*p1[0] + 3*mt*t*t*p2[0] + t*t*t*p3[0],
          mt*mt*mt*p0[1] + 3*mt*mt*t*p1[1] + 3*mt*t*t*p2[1] + t*t*t*p3[1]
        ]);
      }
    }
    function addQuad(p0, p1, p2, steps, includeLast) {
      var end = includeLast ? steps : steps - 1;
      for (var i = 0; i <= end; i++) {
        var t = i / steps, mt = 1 - t;
        pts.push([
          mt*mt*p0[0] + 2*mt*t*p1[0] + t*t*p2[0],
          mt*mt*p0[1] + 2*mt*t*p1[1] + t*t*p2[1]
        ]);
      }
    }
    addQuad([0, -0.998], [a * 0.52, -1.002], [a, -b], 6, false);
    addCubic([a, -b], [c, -d], [d, -c], [b, -a], 36, false);
    addQuad([b, -a], [tip, 0], [b, a], 10, false);
    addCubic([b, a], [d, c], [c, d], [a, b], 36, false);
    addQuad([a, b], [0, tip], [-a, b], 10, false);
    addCubic([-a, b], [-c, d], [-d, c], [-b, a], 36, false);
    addQuad([-b, a], [-tip, 0], [-b, -a], 10, false);
    addCubic([-b, -a], [-d, -c], [-c, -d], [-a, -b], 36, false);
    addQuad([-a, -b], [-a * 0.52, -1.002], [0, -0.998], 6, true);

    var lens = new Float32Array(pts.length);
    var total = 0;
    for (var i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lens[i] = total;
    }
    return { pts: pts, lens: lens, total: total };
  })();

  function traceExactStar(targetCtx, cx, cy, r) {
    var a = 0.045 * r, b = 0.965 * r, c = 0.140 * r, d = 0.520 * r, tip = 1.032 * r;
    targetCtx.beginPath();
    targetCtx.moveTo(cx + a, cy - b);
    targetCtx.bezierCurveTo(cx + c, cy - d, cx + d, cy - c, cx + b, cy - a);
    targetCtx.quadraticCurveTo(cx + tip, cy, cx + b, cy + a);
    targetCtx.bezierCurveTo(cx + d, cy + c, cx + c, cy + d, cx + a, cy + b);
    targetCtx.quadraticCurveTo(cx, cy + tip, cx - a, cy + b);
    targetCtx.bezierCurveTo(cx - c, cy + d, cx - d, cy + c, cx - b, cy + a);
    targetCtx.quadraticCurveTo(cx - tip, cy, cx - b, cy - a);
    targetCtx.bezierCurveTo(cx - d, cy - c, cx - c, cy - d, cx - a, cy - b);
    targetCtx.quadraticCurveTo(cx, cy - tip, cx + a, cy - b);
    targetCtx.closePath();
  }

  function tracePartialStar(targetCtx, cx, cy, r, progress) {
    var pts = unitStar.pts, lens = unitStar.lens;
    var maxLen = unitStar.total * clamp01(progress);
    var endIdx = 1;
    while (endIdx < pts.length - 1 && lens[endIdx] < maxLen) endIdx++;
    var prevLen = lens[endIdx - 1];
    var frac = clamp01((maxLen - prevLen) / Math.max(lens[endIdx] - prevLen, 1e-5));
    var tx = pts[endIdx - 1][0] + (pts[endIdx][0] - pts[endIdx - 1][0]) * frac;
    var ty = pts[endIdx - 1][1] + (pts[endIdx][1] - pts[endIdx - 1][1]) * frac;

    targetCtx.beginPath();
    targetCtx.moveTo(cx + pts[0][0] * r, cy + pts[0][1] * r);
    for (var i = 1; i < endIdx; i++) {
      targetCtx.lineTo(cx + pts[i][0] * r, cy + pts[i][1] * r);
    }
    targetCtx.lineTo(cx + tx * r, cy + ty * r);
    return [cx + tx * r, cy + ty * r];
  }

  function paintCalligraphyMask(targetCtx, stroke, progress, scale, ox, oy) {
    if (progress <= 0) return;
    var maxLen = stroke.total * clamp01(progress);
    var pts = stroke.pts, lens = stroke.lens, radii = stroke.radii;
    var endIdx = 1;
    while (endIdx < pts.length - 1 && lens[endIdx] < maxLen) endIdx++;

    targetCtx.strokeStyle = '#ffffff';
    targetCtx.lineCap = 'round';
    targetCtx.lineJoin = 'round';

    for (var i = 1; i <= endIdx; i++) {
      var p0 = pts[i - 1], p1 = pts[i];
      if (i === endIdx) {
        var frac = clamp01((maxLen - lens[i - 1]) / Math.max(lens[i] - lens[i - 1], 1e-5));
        p1 = [p0[0] + (p1[0] - p0[0]) * frac, p0[1] + (p1[1] - p0[1]) * frac];
      }
      var x0 = ox + (p0[0] - TEXT_CX) * scale;
      var y0 = oy + (p0[1] - TEXT_CY) * scale;
      var x1 = ox + (p1[0] - TEXT_CX) * scale;
      var y1 = oy + (p1[1] - TEXT_CY) * scale;
      targetCtx.lineWidth = Math.max(1.4, (radii[i - 1] + radii[i]) * scale);
      targetCtx.beginPath();
      targetCtx.moveTo(x0, y0);
      targetCtx.lineTo(x1, y1);
      targetCtx.stroke();
    }
  }

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function easeInOutCubic(t) { return t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3) / 2; }
  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function easeInOutSine(t) { return -(Math.cos(Math.PI * t) - 1) * 0.5; }
  function calligraphyPace(t) {
    t = clamp01(t);
    return 0.72 * t + 0.28 * easeInOutSine(t);
  }

  function compositeWithDualBloom(alpha, innerBlur, outerBlur, innerGlow, outerGlow) {
    if (alpha <= 0.004) return;
    ctx.save();
    if (outerGlow > 0 && outerBlur > 0) {
      ctx.filter = 'blur(' + outerBlur.toFixed(1) + 'px)';
      ctx.globalAlpha = alpha * outerGlow;
      ctx.drawImage(layer, 0, 0, W, H);
    }
    if (innerGlow > 0 && innerBlur > 0) {
      ctx.filter = 'blur(' + innerBlur.toFixed(1) + 'px)';
      ctx.globalAlpha = alpha * innerGlow;
      ctx.drawImage(layer, 0, 0, W, H);
    }
    ctx.filter = 'none';
    ctx.globalAlpha = alpha;
    ctx.drawImage(layer, 0, 0, W, H);
    ctx.restore();
  }

  function drawPinpointGlint(x, y, size, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var g = ctx.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, 'rgba(255,255,255,' + alpha + ')');
    g.addColorStop(0.32, 'rgba(255,220,235,' + (alpha * 0.55) + ')');
    g.addColorStop(1, 'rgba(255,140,170,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  var W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth || 1280;
    H = window.innerHeight || 800;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layer.width = canvas.width;
    layer.height = canvas.height;
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  var startTime = performance.now();
  var lastNow = startTime;
  var holdOffset = 0;
  var hubReady = false;
  var wantSkip = false;
  var skipping = false;
  var skipStart = 0;
  var revealSent = false;
  var finished = false;

  function beginRevealSurface() {
    if (revealSent) return;
    revealSent = true;
    document.documentElement.classList.add('revealing');
    window.location.href = REVEAL_URL;
  }

  window.__agyHubReady = function () {
    hubReady = true;
    if (wantSkip && !skipping && !finished) {
      beginRevealSurface();
      skipping = true;
      skipStart = performance.now();
    }
  };

  function finishOverlay() {
    if (finished) return;
    finished = true;
    ctx.clearRect(0, 0, W, H);
    window.location.href = DONE_URL;
  }

  function renderFrame(t, skipFadeAlpha) {
    ctx.clearRect(0, 0, W, H);
    var cx = W * 0.5;
    var cy = H * 0.5;
    var textScale = Math.min((W * 0.72) / (TEXT_MAX_X - TEXT_MIN_X), (H * 0.22) / 130);
    var starR = Math.min(H * 0.178, W * 0.155);

    if (t >= 8.18 && hubReady && !revealSent) {
      beginRevealSurface();
    }

    var bgGrey = Math.round(19 * (1 - easeInOutCubic(clamp01((t - 0.58) / 0.45))));
    var bgAlpha = 1.0;
    if (t >= 8.22) {
      bgAlpha = 1.0 - easeInOutCubic(clamp01((t - 8.22) / 0.50));
    }
    bgAlpha *= skipFadeAlpha;

    if (bgAlpha > 0.002) {
      ctx.fillStyle = 'rgba(' + bgGrey + ',' + bgGrey + ',' + bgGrey + ',' + bgAlpha + ')';
      ctx.fillRect(0, 0, W, H);
    }

    // Phase 0: Original Antigravity pulsing gray "A" logo (0.00s -> 1.02s)
    if (t <= 1.04) {
      var logoPulse = 0.34 + 0.16 * Math.sin(t * Math.PI * 1.4);
      var logoOut = 1 - easeInOutCubic(clamp01((t - 0.62) / 0.38));
      var logoAlpha = logoPulse * logoOut * skipFadeAlpha;
      var logoScale = (64 / 180) * (1.0 - 0.07 * easeInOutCubic(clamp01((t - 0.62) / 0.38)));
      if (logoAlpha > 0.004) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(logoScale, logoScale);
        ctx.translate(-90, -90);
        ctx.fillStyle = 'rgba(250,250,250,' + logoAlpha + ')';
        ctx.fill(agyLogoPath);
        ctx.restore();
      }
    }

    // Phase 1: Liquid-ink pointed-pen neon calligraphy
    if (t >= 0.96 && t <= 5.88) {
      var textFade = t < 5.26 ? 1.0 : 1.0 - easeInOutCubic(clamp01((t - 5.26) / 0.54));
      var textAlpha = textFade * skipFadeAlpha;
      var sScale = textScale * (t < 5.26 ? 1.0 : 1.0 - 0.014 * easeOutCubic(clamp01((t - 5.26) / 0.54)));

      if (textAlpha > 0.005) {
        lctx.clearRect(0, 0, W, H);
        lctx.globalCompositeOperation = 'source-over';
        for (var si = 0; si < preset.strokes.length; si++) {
          var st = preset.strokes[si];
          var prog = calligraphyPace(clamp01((t - st.start) / st.dur));
          if (prog > 0) {
            paintCalligraphyMask(lctx, st.data, prog, sScale, cx, cy);
          }
        }

        if (preset.dots && preset.dots.length) {
          lctx.fillStyle = '#ffffff';
          for (var di = 0; di < preset.dots.length; di++) {
            var dtItem = preset.dots[di];
            if (t >= dtItem.start) {
              var dotP = easeOutCubic(clamp01((t - dtItem.start) / dtItem.dur));
              var dx = cx + (dtItem.pos[0] - TEXT_CX) * sScale;
              var dy = cy + (dtItem.pos[1] - TEXT_CY) * sScale;
              lctx.beginPath();
              lctx.arc(dx, dy, Math.max(2.1, 4.8 * sScale) * dotP, 0, Math.PI * 2);
              lctx.fill();
            }
          }
        }

        lctx.globalCompositeOperation = 'source-in';
        var gx0 = cx + (TEXT_MIN_X - TEXT_CX) * sScale;
        var gx1 = cx + (TEXT_MAX_X - TEXT_CX) * sScale;
        var grad = lctx.createLinearGradient(gx0, 0, gx1, 0);
        grad.addColorStop(0.00, '#66b6e4');
        grad.addColorStop(0.16, '#569ef2');
        grad.addColorStop(0.30, '#5c94f8');
        grad.addColorStop(0.44, '#947ef4');
        grad.addColorStop(0.58, '#c680e8');
        grad.addColorStop(0.72, '#ec81a7');
        grad.addColorStop(0.86, '#eba976');
        grad.addColorStop(1.00, '#5dd7be');
        lctx.fillStyle = grad;
        lctx.fillRect(0, 0, W, H);
        lctx.globalCompositeOperation = 'source-over';

        compositeWithDualBloom(
          textAlpha,
          Math.max(4, 5.5 * sScale),
          Math.max(11, 16.0 * sScale),
          0.52,
          0.32
        );
      }
    }

    // Phase 2: Sweeping comet ribbon swoosh
    if (t >= 5.08 && t <= 6.02) {
      var u = clamp01((t - 5.10) / 0.86);
      var sx = cx + (preset.exitPt[0] - TEXT_CX) * textScale;
      var sy = cy + (preset.exitPt[1] - TEXT_CY) * textScale;
      var ex = cx;
      var ey = cy - starR;
      var c1x = sx + 88 * textScale;
      var c1y = sy - 138 * textScale;
      var c2x = cx + 215 * textScale;
      var c2y = ey - 118 * textScale;
      var evalArc = function (s) {
        var ms = 1 - s;
        return [
          ms*ms*ms*sx + 3*ms*ms*s*c1x + 3*ms*s*s*c2x + s*s*s*ex,
          ms*ms*ms*sy + 3*ms*ms*s*c1y + 3*ms*s*s*c2y + s*s*s*ey
        ];
      };
      var head = easeInOutCubic(u);
      var tail = Math.max(0, head - 0.38 * Math.sin(Math.PI * clamp01(u * 0.90 + 0.10)));

      lctx.clearRect(0, 0, W, H);
      lctx.lineCap = 'round';
      var segs = 40;
      for (var i = 0; i < segs; i++) {
        var s0 = tail + (head - tail) * (i / segs);
        var s1 = tail + (head - tail) * ((i + 1) / segs);
        if (s1 <= s0) continue;
        var p0 = evalArc(s0), p1 = evalArc(s1);
        var frac = (i + 1) / segs;
        lctx.strokeStyle = 'rgba(255,255,255,' + (frac * frac) + ')';
        lctx.lineWidth = Math.max(1.3, 4.4 * textScale) * frac;
        lctx.beginPath();
        lctx.moveTo(p0[0], p0[1]);
        lctx.lineTo(p1[0], p1[1]);
        lctx.stroke();
      }
      lctx.globalCompositeOperation = 'source-in';
      var cg = lctx.createLinearGradient(sx, sy, ex, ey);
      cg.addColorStop(0.0, '#5dd7be');
      cg.addColorStop(0.45, '#f2b768');
      cg.addColorStop(1.0, '#f24c5a');
      lctx.fillStyle = cg;
      lctx.fillRect(0, 0, W, H);
      lctx.globalCompositeOperation = 'source-over';
      compositeWithDualBloom(skipFadeAlpha, 4.5, 11, 0.55, 0.30);

      var hp = evalArc(head);
      var glintA = (1 - clamp01((u - 0.90) / 0.10)) * skipFadeAlpha * 0.85;
      drawPinpointGlint(hp[0], hp[1], 7, glintA);
    }

    // Phase 3 & 4: Exact Gemini 4-point star trace, fill bloom & breathing hold
    if (t >= 5.92 && t <= 7.86) {
      var traceP = easeInOutCubic(clamp01((t - 5.92) / 0.58));
      var fillBloom = easeOutCubic(clamp01((t - 6.32) / 0.46));
      var closePulse = Math.exp(-Math.pow((t - 6.72) / 0.18, 2)) * 0.035;
      var breathe = t > 6.78 ? (1 + 0.018 * Math.sin((t - 6.78) * 3.4)) : (1 + closePulse);
      var hollowP = t > 7.48 ? easeInOutCubic(clamp01((t - 7.48) / 0.32)) : 0;
      var fillAlpha = (1 - clamp01((hollowP - 0.54) / 0.46)) * skipFadeAlpha;
      var curR = starR * breathe;

      if (fillBloom > 0.005 && fillAlpha > 0.005) {
        var fr = curR * (0.12 + 0.88 * fillBloom);
        lctx.clearRect(0, 0, W, H);
        lctx.save();
        traceExactStar(lctx, cx, cy, fr);
        lctx.clip();
        lctx.drawImage(geminiTex, cx - fr * 1.04, cy - fr * 1.04, fr * 2.08, fr * 2.08);
        if (hollowP > 0.005) {
          lctx.globalCompositeOperation = 'destination-out';
          traceExactStar(lctx, cx, cy, fr * hollowP * 0.94);
          lctx.fillStyle = '#000';
          lctx.fill();
        }
        lctx.restore();
        compositeWithDualBloom(
          fillAlpha * fillBloom,
          Math.max(5, curR * 0.045),
          Math.max(14, curR * 0.11),
          0.35,
          0.22 + closePulse * 3.0
        );
      }

      var outlineAlpha = (t > 7.50 ? (1 - clamp01((t - 7.52) / 0.20)) : 1) * skipFadeAlpha;
      if (outlineAlpha > 0.005) {
        lctx.clearRect(0, 0, W, H);
        lctx.strokeStyle = '#ffffff';
        lctx.lineWidth = Math.max(4.0, curR * 0.052);
        lctx.lineCap = 'round';
        lctx.lineJoin = 'round';
        var starTip = tracePartialStar(lctx, cx, cy, curR, traceP);
        lctx.stroke();

        lctx.globalCompositeOperation = 'source-in';
        lctx.drawImage(geminiTex, cx - curR * 1.12, cy - curR * 1.12, curR * 2.24, curR * 2.24);
        lctx.globalCompositeOperation = 'source-over';
        compositeWithDualBloom(outlineAlpha, Math.max(5, curR * 0.045), Math.max(12, curR * 0.095), 0.48, 0.28);

        if (traceP > 0.01 && traceP < 0.985 && starTip) {
          drawPinpointGlint(starTip[0], starTip[1], 7.5, outlineAlpha * 0.8);
        }
      }
    }

    // Phase 5 & 6: 8-layer 3D geometric neon star tunnel warp (outer rings fast, inner rings slow)
    if (t >= 7.52 && t <= 9.02) {
      var emergeP = easeOutCubic(clamp01((t - 7.52) / 0.34));
      var zoomRaw = clamp01((t - 7.72) / 1.24);
      var emergePush = 1.0 + 0.10 * easeOutCubic(clamp01((t - 7.64) / 0.28));
      var tunnelFade = (1 - easeInOutCubic(clamp01((t - 8.42) / 0.54))) * skipFadeAlpha;

      var ringRatios = [1.00, 0.74, 0.548, 0.405, 0.300, 0.222, 0.164, 0.120];

      if (tunnelFade > 0.005) {
        lctx.clearRect(0, 0, W, H);
        lctx.lineCap = 'round';
        lctx.lineJoin = 'round';

        for (var i = ringRatios.length - 1; i >= 0; i--) {
          var ratio = ringRatios[i];
          var ringEmerge = easeOutCubic(clamp01((emergeP - i * 0.032) / 0.58));
          if (ringEmerge <= 0.01) continue;

          // Differential 3D perspective speed: outer rings whip outward early & fast; inner rings linger & expand slowly
          var ringWarp = Math.pow(zoomRaw, 2.35 - 0.78 * ratio);
          var speedGain = 1.15 + 15.2 * Math.pow(ratio, 1.38);
          var ringScale = emergePush + ringWarp * speedGain;
          var r = starR * ratio * ringScale * (0.88 + 0.12 * ringEmerge);
          if (r * 0.32 > Math.max(W, H)) continue;

          var depthA = (0.22 + 0.78 * Math.pow(ratio, 0.72)) * ringEmerge;
          var lw = Math.max(2.0, (starR * 0.055) * Math.pow(ratio, 0.58) * (1 + ringWarp * (0.25 + 0.85 * ratio)));

          lctx.strokeStyle = 'rgba(255,255,255,' + depthA + ')';
          lctx.lineWidth = lw;
          traceExactStar(lctx, cx, cy, r);
          lctx.stroke();
        }

        lctx.globalCompositeOperation = 'source-in';
        var outerR = starR * (emergePush + Math.pow(zoomRaw, 1.57) * 16.35);
        var texR = Math.max(starR * 1.25, Math.min(outerR * 1.12, Math.max(W, H) * 1.6));
        lctx.drawImage(geminiTex, cx - texR, cy - texR, texR * 2, texR * 2);
        lctx.globalCompositeOperation = 'source-over';

        compositeWithDualBloom(
          tunnelFade,
          Math.max(5, starR * 0.048),
          Math.max(13, starR * 0.115),
          0.52,
          0.32
        );
      }
    }
  }

  function tick(now) {
    if (finished) return;
    var dt = (now - lastNow) / 1000;
    lastNow = now;

    if (skipping) {
      var skipP = clamp01((now - skipStart) / 240);
      var tSkip = (skipStart - startTime - holdOffset) / 1000;
      renderFrame(tSkip, 1 - easeInOutCubic(skipP));
      if (skipP >= 1) {
        finishOverlay();
        return;
      }
      requestAnimationFrame(tick);
      return;
    }

    var elapsed = (now - startTime - holdOffset) / 1000;
    if (!hubReady && elapsed > 7.40) {
      holdOffset += dt * 1000;
      elapsed = 7.40;
    }

    renderFrame(elapsed, 1.0);

    if (elapsed >= 9.00 && hubReady) {
      finishOverlay();
      return;
    }
    requestAnimationFrame(tick);
  }

  function triggerSkip() {
    if (finished || skipping) return;
    wantSkip = true;
    if (hubReady) {
      beginRevealSurface();
      skipping = true;
      skipStart = performance.now();
    }
  }

  canvas.addEventListener('click', triggerSkip);
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
      triggerSkip();
    }
  });

  renderFrame(0, 1.0);
  requestAnimationFrame(tick);
})();
</script>
</body>
</html>`;
}
const HUB_HYDRATED_CHECK_JS = `(function () {
  try {
    var body = document.body;
    if (!body) return false;
    var vw = window.innerWidth || 1280;
    var vh = window.innerHeight || 800;
    var text = (body.innerText || '').trim();
    var hasMainInput = !!document.querySelector('textarea, [contenteditable="true"]');
    var hasUI = hasMainInput || (text.length >= 40 && !!document.querySelector('button, a, input'));
    if (!hasUI) return false;

    var candidates = document.querySelectorAll(
      '[role="progressbar"], [aria-busy="true"], .animate-spin, .spinner, ' +
      '[class*="spin"], [class*="Spin"], [class*="loader"], [class*="Loader"], svg'
    );
    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      var r = el.getBoundingClientRect();
      if (r.width < 14 || r.height < 14 || r.width > 160 || r.height > 160) continue;
      var cx = r.left + r.width * 0.5;
      var cy = r.top + r.height * 0.5;
      if (cx < vw * 0.18 || cx > vw * 0.92 || cy < vh * 0.12 || cy > vh * 0.88) continue;
      var cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
      var anim = (cs.animationName || '') + ' ' + (el.getAttribute('class') || '');
      if (/spin|rotate|dash|loading|progress/i.test(anim) || el.getAttribute('role') === 'progressbar') {
        return false;
      }
    }
    return true;
  } catch (e) {
    return true;
  }
})()`;
function attachLoadingOverlay(win, foregroundColor, backgroundColor, options = {}) {
    const bootBg = '#131313';
    win.setBackgroundColor?.(bootBg);
    const backdrop = typeof electron_1.View === 'function' ? new electron_1.View() : undefined;
    if (backdrop) {
        backdrop.setBackgroundColor?.(bootBg);
    }
    const view = new electron_1.WebContentsView({
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
        },
    });
    view.setBackgroundColor?.(bootBg);
    const token = options.customWindowControls
        ? crypto.randomBytes(16).toString('hex')
        : undefined;
    const doneToken = crypto.randomBytes(16).toString('hex');
    const html = getLoadingHtml(foregroundColor, backgroundColor, token, doneToken);
    view.webContents.setWindowOpenHandler?.(() => ({ action: 'deny' }));
    const hubContents = (0, utils_1.getHubWebContents)(win) ?? win.webContents;
    let cleanedUp = false;
    let backdropRemoved = false;
    let hubAppReady = false;
    let viewLoaded = false;
    let pollTimer;
    let safetyTimer;
    const removeBackdrop = () => {
        if (backdropRemoved) {
            return;
        }
        backdropRemoved = true;
        if (backdrop) {
            try {
                if (!win.isDestroyed?.()) {
                    win.contentView.removeChildView(backdrop);
                }
            }
            catch (_) {
                // Ignore if window already closed
            }
        }
    };
    const notifyHubReady = () => {
        if (cleanedUp || !hubAppReady || !viewLoaded || view.webContents?.isDestroyed?.()) {
            return;
        }
        void view.webContents
            .executeJavaScript('window.__agyHubReady && window.__agyHubReady()')
            .catch(() => {
            cleanupOverlay();
        });
    };
    const cleanupOverlay = () => {
        if (cleanedUp) {
            return;
        }
        cleanedUp = true;
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = undefined;
        }
        if (safetyTimer) {
            clearTimeout(safetyTimer);
            safetyTimer = undefined;
        }
        removeBackdrop();
        view.webContents.off?.('will-navigate', onWillNavigate);
        try {
            if (!win.isDestroyed?.()) {
                win.contentView.removeChildView(view);
                win.setBackgroundColor?.(backgroundColor);
            }
        }
        catch (_) {
            // In case window was closed quickly
        }
        if (!win.isDestroyed?.()) {
            win.off?.('resize', updateBounds);
        }
        try {
            if (!view.webContents?.isDestroyed?.()) {
                view.webContents.close?.();
            }
        }
        catch (_) {
            // Ignore close errors
        }
    };
    const onWillNavigate = (event, legacyUrl) => {
        event.preventDefault();
        const url = event.url ?? legacyUrl;
        const signal = overlaySignalAction(url, doneToken);
        if (signal === 'reveal') {
            removeBackdrop();
            view.setBackgroundColor?.('#00000000');
            return;
        }
        if (signal === 'done') {
            cleanupOverlay();
            return;
        }
        const action = loadingOverlayAction(url, token);
        if (!action || win.isDestroyed?.()) {
            return;
        }
        if (action === 'minimize') {
            win.minimize();
        }
        else if (action === 'maximize') {
            if (win.isMaximized()) {
                win.unmaximize();
            }
            else {
                win.maximize();
            }
        }
        else {
            win.close();
        }
    };
    view.webContents.on?.('will-navigate', onWillNavigate);
    view.webContents.once?.('did-finish-load', () => {
        viewLoaded = true;
        notifyHubReady();
    });
    void view.webContents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    if (backdrop) {
        win.contentView.addChildView(backdrop);
    }
    win.contentView.addChildView(view);
    const updateBounds = () => {
        if (win.isDestroyed?.() || view.webContents?.isDestroyed?.()) {
            return;
        }
        const [width, height] = win.getContentSize();
        if (backdrop && !backdropRemoved) {
            backdrop.setBounds?.({ x: 0, y: 0, width, height });
        }
        view.setBounds({ x: 0, y: 0, width, height });
    };
    updateBounds();
    win.on('resize', updateBounds);
    const markHubReady = () => {
        if (hubAppReady || cleanedUp) {
            return;
        }
        hubAppReady = true;
        if (pollTimer) {
            clearInterval(pollTimer);
            pollTimer = undefined;
        }
        notifyHubReady();
        if (!safetyTimer) {
            safetyTimer = setTimeout(cleanupOverlay, 12500);
        }
    };
    const onHubFinishLoad = () => {
        if (cleanedUp || hubAppReady) {
            return;
        }
        const startCheck = Date.now();
        const checkHydrated = () => {
            if (cleanedUp || hubAppReady) {
                return;
            }
            if (Date.now() - startCheck >= 6500 ||
                !hubContents ||
                hubContents.isDestroyed?.() ||
                typeof hubContents.executeJavaScript !== 'function') {
                markHubReady();
                return;
            }
            void hubContents
                .executeJavaScript(HUB_HYDRATED_CHECK_JS)
                .then((ready) => {
                if (ready) {
                    markHubReady();
                }
            })
                .catch(() => {
                markHubReady();
            });
        };
        checkHydrated();
        if (!hubAppReady && !cleanedUp) {
            pollTimer = setInterval(checkHydrated, 150);
        }
    };
    hubContents?.once('did-finish-load', onHubFinishLoad);
    win.once?.('closed', () => {
        hubContents?.off?.('did-finish-load', onHubFinishLoad);
        cleanupOverlay();
    });
}
