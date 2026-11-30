// Foot positions and painted furniture outlines on the 1672 × 941 stage.
(() => {
  'use strict';
  const spawn = { x: 708, y: 480 };
  const floor = [58, 401, 1610, 818];
  const point = ([x, y]) => ({ x, y });
  function furniture(id, label, facing, approach, outline) {
    return { id, label, facing, approach: point(approach), outline: outline.map(point) };
  }
  const hotspots = [
    furniture('bed', '帷幔卧床', 'left', [480, 495], [[146,109],[283,77],[432,111],[435,393],[458,474],[424,514],[159,516]]),
    furniture('window', '雨窗与玫瑰', 'back', [660,422], [[504,193],[619,57],[677,40],[729,60],[839,199],[821,361],[620,366],[606,403],[547,401],[527,359]]),
    furniture('fireplace', '壁炉与八音盒', 'back', [991,423], [[906,226],[964,219],[982,149],[1072,144],[1075,213],[1129,215],[1127,270],[1093,290],[1080,347],[1048,398],[905,398]]),
    furniture('fireside-chair', '炉边高背扶手椅', 'right', [1102,522], [[1051,382],[1084,367],[1098,309],[1123,288],[1158,274],[1191,286],[1209,319],[1196,382],[1213,459],[1192,491],[1100,500],[1053,473]]),
    furniture('desk', '书桌', 'back', [1340,454], [[1214,207],[1247,165],[1289,177],[1299,199],[1428,193],[1440,286],[1435,414],[1382,414],[1363,431],[1299,420],[1216,410]]),
    furniture('bookshelf', '藏书架', 'back', [1460,413], [[1440,95],[1508,58],[1537,47],[1617,88],[1624,374],[1441,383]]),
    furniture('wardrobe-west', '西侧玫瑰衣橱', 'left', [203,801], [[45,508],[91,483],[118,463],[182,508],[182,798],[45,804]]),
    furniture('tea', '炉夜茶歇', 'left', [550,667], [[207,560],[252,514],[308,521],[329,553],[334,607],[382,631],[423,586],[495,566],[518,602],[532,678],[524,741],[387,754],[311,794],[222,754]]),
    furniture('gramophone', '黄铜留声机', 'front', [1060,748], [[1091,687],[1139,658],[1171,668],[1176,737],[1225,740],[1232,828],[1084,831],[1082,749]]),
    furniture('vanity', '烛光梳妆台', 'right', [1239,631], [[1267,600],[1252,530],[1317,497],[1333,453],[1380,419],[1425,451],[1440,488],[1460,489],[1472,594],[1488,616],[1486,735],[1424,745],[1409,772],[1332,772],[1314,738],[1266,732]]),
    furniture('wardrobe-east', '东侧玫瑰衣橱', 'right', [1510,759], [[1486,411],[1534,387],[1551,364],[1581,384],[1633,409],[1630,736],[1489,734]])
  ];

  // These footprints include clearance for the heroine's shoes. Raised details
  // on the carpet and low planters at the rail have their own footprints.
  const solids = [
    [45,350,462,515], [532,358,621,409], [897,360,1049,401],
    [1046,340,1214,505], [1216,348,1445,437],
    [40,480,189,797], [203,551,385,789], [345,606,535,751],
    [750,577,890,658], [1080,686,1238,838], [1260,535,1487,737],
    [1322,720,1422,779], [1484,395,1638,738],
    [454,760,537,831], [797,759,879,830], [1255,765,1314,830]
  ];
  function inside(p, [left, top, right, bottom]) {
    return p.x >= left && p.x <= right && p.y >= top && p.y <= bottom;
  }
  function isWalkable(p) {
    return inside(p, floor) && !solids.some(rect => inside(p, rect));
  }
  // A closest point lies on an obstacle/floor edge, or at the intersection of two edges.
  // Include a pixel of clearance at solid edges so the pathfinder can approach it.
  function nearestWalkable(p, radius = 140) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y) || radius < 0) return null;
    if (isWalkable(p)) return {x:p.x, y:p.y};
    const xs = [p.x, floor[0], floor[2]];
    const ys = [p.y, floor[1], floor[3]];
    for (const [l,t,r,b] of solids) {
      xs.push(l - 1, r + 1);
      ys.push(t - 1, b + 1);
    }
    let best = null, limit = radius * radius;
    for (const x of xs) {
      for (const y of ys) {
        const squared = (p.x - x) ** 2 + (p.y - y) ** 2;
        if (squared <= limit && isWalkable({x,y})) {
          best = {x,y};
          limit = squared;
        }
      }
    }
    return best;
  }
  function intersects(a, b, rect) {
    let entry = 0, exit = 1;
    for (const [axis, lo, hi] of [['x', rect[0], rect[2]], ['y', rect[1], rect[3]]]) {
      const delta = b[axis] - a[axis];
      if (!delta) {
        if (a[axis] < lo || a[axis] > hi) return false;
      } else {
        const first = (lo - a[axis]) / delta, last = (hi - a[axis]) / delta;
        entry = Math.max(entry, Math.min(first, last));
        exit = Math.min(exit, Math.max(first, last));
        if (entry > exit) return false;
      }
    }
    return true;
  }
  function canWalkSegment(a, b) {
    return inside(a, floor) && inside(b, floor) && !solids.some(rect => intersects(a, b, rect));
  }
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const corners = solids.flatMap(([l,t,r,b]) =>
    [[l-2,t-2],[r+2,t-2],[r+2,b+2],[l-2,b+2]].map(point)).filter(isWalkable);
  const links = corners.map((p, i) =>
    corners.map((q, j) => i !== j && canWalkSegment(p, q) ? distance(p, q) : Infinity));

  // A visibility graph preserves narrow passages without snapping clicks to cells.
  function findPath(from, to) {
    if (!isWalkable(from) || !isWalkable(to)) return [];
    if (canWalkSegment(from, to)) return [to];
    const best = corners.map(p => canWalkSegment(from, p) ? distance(from, p) : Infinity);
    const previous = corners.map(() => -1);
    const visited = new Set();
    let finish = -1, length = Infinity;
    for (;;) {
      let next = -1, score = length;
      for (let i = 0; i < corners.length; i++) {
        if (!visited.has(i) && best[i] < score) { next = i; score = best[i]; }
      }
      if (next < 0) break;
      visited.add(next);
      const remaining = distance(corners[next], to);
      if (score + remaining < length && canWalkSegment(corners[next], to)) {
        finish = next;
        length = score + remaining;
      }
      for (let i = 0; i < corners.length; i++) {
        const candidate = score + links[next][i];
        if (candidate < best[i]) { best[i] = candidate; previous[i] = next; }
      }
    }
    if (finish < 0) return [];
    const path = [to];
    for (let i = finish; i >= 0; i = previous[i]) path.unshift(corners[i]);
    return path;
  }
  function fitStage(width, height, hasDialogue, sleeping) {
    const aspect = 1672 / 941;
    const compact = width < 880 && height >= 204 + Math.min(width, 560) / aspect;
    const low = !compact && Math.min(width, height * aspect) < 880;
    let readingSpace = 0;
    if (compact && sleeping) readingSpace = 169;
    else if (compact && hasDialogue) readingSpace = 204;
    const scale = Math.min(width / 1672, (height - readingSpace) / 941);
    return {compact, low, readingSpace, scale};
  }
  const api = { spawn, hotspots, isWalkable, nearestWalkable, canWalkSegment, findPath, distance, fitStage };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.RoseNavigation = api;
})();
