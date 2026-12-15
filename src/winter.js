// The same landscape is painted once per resize and behind the exported tree.
export function paintWinter(canvas, width, height, horizon, density = 1) {
  canvas.width = width * density;
  canvas.height = height * density;
  const ctx = canvas.getContext('2d');
  ctx.scale(density, density);
  let seed = 91;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mobile = width < height;
  const unit = Math.min(width / (mobile ? 620 : 1300), height / 850);
  const scale = Math.max(0.7, unit);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#081630');
  sky.addColorStop(0.57, '#102950');
  sky.addColorStop(1, '#225184');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  function halo(x, y, radius, color) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }
  halo(width * (mobile ? 0.5 : 0.72), horizon - 260 * unit, 490 * unit, '#308bba81');

  function dot(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < (width * horizon) / scale ** 2 / 3000; i++) {
    const x = random() * width,
      y = random() * horizon;
    if (
      x > width * 0.06 &&
      x < width * (mobile ? 0.94 : 0.44) &&
      y > horizon * 0.17 &&
      y < horizon * (mobile ? 0.56 : 0.9)
    )
      continue;
    ctx.globalAlpha = 0.24 + random() * 0.68;
    dot(x, y, (0.5 + random() ** 4 * 2.4) * scale, '#deefff');
  }
  ctx.globalAlpha = 1;
  const stars = mobile
    ? [
        [0.075, 0.16, 9],
        [0.956, 0.115, 8],
        [0.13, 0.66, 12],
        [0.91, 0.8, 10],
        [0.966, 0.565, 7],
      ]
    : [
        [0.045, 0.31, 9],
        [0.455, 0.19, 11],
        [0.48, 0.62, 8],
        [0.525, 0.37, 7],
        [0.585, 0.17, 12],
        [0.94, 0.25, 9],
        [0.89, 0.51, 14],
        [0.958, 0.67, 7],
        [0.043, 0.75, 8],
        [0.35, 0.94, 9],
        [0.49, 0.87, 11],
        [0.29, 0.13, 6],
      ];
  stars.forEach(([x, y, r], i) => {
    ctx.save();
    ctx.translate(x * width, y * horizon);
    const size = scale * r;
    ctx.scale(size, size);
    if (i % 3) halo(0, 0, 2.5, '#ffbc4766');
    ctx.fillStyle = i % 3 ? '#ffdf84' : '#e0f6ff';
    ctx.fill(new Path2D('M0 -1.25 Q.12 -.14 1 0 Q.12 .13 0 1.25 Q-.12 .13 -1 0 Q-.12 -.14 0 -1.25'));
    ctx.restore();
  });

  // Layered ridgelines and snow-covered pines frame the clearing.
  const ridge = (x) => (Math.abs(x / width - 0.5) * 2) ** 4;
  function pine(x, y, h, color, snow) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(h, h);
    ctx.fillStyle = color;
    ctx.fill(
      new Path2D(
        'M0 -1L.12 -.68L.082 -.69L.17 -.48L.114 -.5L.226 -.24L.15 -.27L.27 -.04L.037 -.08V0H-.037V-.08L-.27 -.04L-.15 -.27L-.226 -.24L-.114 -.5L-.17 -.48L-.082 -.69L-.12 -.68Z',
      ),
    );
    if (snow) {
      ctx.fillStyle = '#bedffc';
      ctx.fill(
        new Path2D(
          'M0 -1L.07 -.81L0 -.85L-.065 -.82ZM-.093 -.69Q0 -.74 .093 -.69L.132 -.57L.03 -.616L-.04 -.61L-.135 -.57ZM-.134 -.48Q0 -.53 .134 -.48L.182 -.35L.096 -.39L.01 -.37L-.073 -.4L-.19 -.35ZM-.17 -.25Q0 -.305 .17 -.25L.235 -.126L.123 -.17L.058 -.143L-.027 -.17L-.114 -.144L-.21 -.14Z',
        ),
      );
    }
    ctx.restore();
  }
  ['#34649a', '#214879', '#123461'].forEach((color, layer) => {
    for (let x = -24 * unit; x < width + 20 * unit; x += (6 + random() * 15) * unit) {
      const y = horizon + (layer * 19 - 16 - 9 * Math.sin((x / width) * 16) - 42 * ridge(x)) * unit;
      pine(x, y, (20 + random() * 52 + ridge(x) * random() * 88) * unit, color);
      ctx.fillStyle = color;
      ctx.fillRect(x - 14 * unit, y - 9 * unit, 32 * unit, height - y + 12 * unit);
    }
  });
  for (const side of [0, 1]) {
    [70, 24, -18].forEach((x, i) =>
      pine(
        side ? width - x * unit : x * unit,
        horizon + 16 * unit,
        (110 + 60 * i + side * 26) * unit,
        '#0d2952',
        true,
      ),
    );
  }
  ctx.translate(0, horizon);
  ctx.scale(width / 1440, unit);
  ctx.fillStyle = '#a5c9ef';
  ctx.fill(new Path2D('M0 -36 Q130 -6 282 -1T610 6T1050 -4Q1300 -29 1440 -18V1900H0Z'));
  ctx.fillStyle = '#d5ebff';
  ctx.fill(new Path2D('M0 -10Q180 -29 350 6T750 14T1260 4L1440 -4V1900H0Z'));
  ctx.fillStyle = '#f3faff';
  ctx.fill(new Path2D('M0 -15C240 67 520 19 826 0S1280 16 1440 25V1900H0Z'));
  ctx.fillStyle = '#e4f2ff';
  ctx.fill(new Path2D('M0 69Q275 7 550 46T1000 65Q1310 66 1440 0V1900H0Z'));
  for (let i = 0; i < 70; i++) dot(random() * 1440, 42 + random() * 80, random() * 3, '#ffffff');
}

export function mountWinter() {
  const canvas = document.querySelector('.landscape');
  const stage = document.querySelector('[data-tree-scene]');
  const hero = canvas.parentElement;
  const repaint = () => {
    stage.style.setProperty('--stage-height', stage.clientHeight + 'px');
    const ground =
      stage.getBoundingClientRect().top -
      hero.getBoundingClientRect().top +
      stage.offsetHeight -
      Math.min(stage.offsetHeight, stage.offsetWidth) * 0.09;
    paintWinter(canvas, hero.clientWidth, hero.clientHeight, ground, Math.min(devicePixelRatio, 2));
  };
  const observer = new ResizeObserver(repaint);
  observer.observe(hero);
  observer.observe(stage);
  repaint();
}
