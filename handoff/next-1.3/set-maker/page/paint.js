// Lays the free settings over a finished picture. The picture itself is never changed.
// o = { hue: 0 to 360 or null, amount: 0 to 1, outline: 0 to 1, line: color, glow: 0 to 1, light: color, size: 0.7 to 1.2, dark: is it Black's piece }
function paint(ctx, img, x, y, box, o, make) {
  const S = Math.ceil(box * 1.5), pad = (S - box) / 2, size = box * (o.size || 1), at = (S - size) / 2, foot = (box - size) * .42;
  const sheet = () => { const c = make(S, S); return [c, c.getContext("2d")]; };
  const [body, b] = sheet();
  b.drawImage(img, at, at + foot, size, size);
  if (o.hue != null && o.amount) {
    const [wash, w] = sheet();
    w.drawImage(body, 0, 0);
    w.globalCompositeOperation = o.dark ? "screen" : "multiply";
    w.fillStyle = o.dark ? `hsl(${o.hue} 50% 20%)` : `hsl(${o.hue} 55% 76%)`;
    w.fillRect(0, 0, S, S);
    w.globalCompositeOperation = "destination-in";
    w.drawImage(body, 0, 0);
    b.globalAlpha = o.amount; b.drawImage(wash, 0, 0); b.globalAlpha = 1;
  }
  const flat = color => {
    const [c, f] = sheet();
    f.drawImage(body, 0, 0); f.globalCompositeOperation = "source-in"; f.fillStyle = color; f.fillRect(0, 0, S, S);
    return c;
  };
  const [out, u] = sheet();
  const r = (o.outline || 0) * box * .035;
  if (r > .2) {
    const rim = flat(o.line || "#dfe6ee");
    for (let i = 0; i < 32; i++) u.drawImage(rim, Math.cos(i * Math.PI / 16) * r, Math.sin(i * Math.PI / 16) * r);
  }
  u.drawImage(body, 0, 0);
  if (o.glow) {
    ctx.save();
    ctx.shadowColor = o.light || "#bcd8ff"; ctx.shadowBlur = o.glow * box * .16;
    ctx.drawImage(out, x - pad, y - pad);
    if (o.glow > .5) ctx.drawImage(out, x - pad, y - pad);
    ctx.restore();
  }
  ctx.drawImage(out, x - pad, y - pad);
}
