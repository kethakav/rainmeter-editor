// Shared by the test pages: the demo skin, a font and three drawn pictures.
import { parseIni } from "./ini.js";
import { drawSkin } from "./render.js";
export async function setup() {
  document.fonts.add(
    await new FontFace("Demo", "url(/fonts/JetBrainsMono-Regular.ttf)").load(),
  );
  const make = async (w, h, paint) => {
    const c = document.createElement("canvas");
    [c.width, c.height] = [w, h];
    paint(c.getContext("2d"));
    const img = new Image();
    img.src = c.toDataURL();
    img.dataset.url = img.src;
    await img.decode();
    return img;
  };
  const photo = await make(130, 130, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 130);
    (s.addColorStop(0, "#7ec8ff"), s.addColorStop(1, "#fff1cf"));
    ((g.fillStyle = s), g.fillRect(0, 0, 130, 130));
    ((g.fillStyle = "#fff"), g.beginPath(), g.arc(88, 42, 13, 0, 7), g.fill());
    ((g.fillStyle = "#3c6e71"),
      g.beginPath(),
      g.moveTo(0, 105),
      g.lineTo(45, 52),
      g.lineTo(78, 92),
      g.lineTo(100, 70),
      g.lineTo(130, 104),
      g.lineTo(130, 130),
      g.lineTo(0, 130),
      g.fill());
  });
  const dial = await make(96, 96, (g) => {
    ((g.fillStyle = "#f4f6fb"),
      g.beginPath(),
      g.arc(48, 48, 46, 0, 7),
      g.fill());
    ((g.strokeStyle = "#1b2030"), (g.lineWidth = 3));
    for (let i = 0; i < 12; i++)
      (g.save(),
        g.translate(48, 48),
        g.rotate((i * Math.PI) / 6),
        g.beginPath(),
        g.moveTo(0, -43),
        g.lineTo(0, i % 3 ? -38 : -33),
        g.stroke(),
        g.restore());
  });
  const hand = await make(100, 100, (g) => {
    ((g.fillStyle = "#e23b4e"),
      g.beginPath(),
      g.moveTo(47, 82),
      g.lineTo(53, 82),
      g.lineTo(51, 30),
      g.lineTo(49, 30),
      g.fill());
    (g.beginPath(), g.arc(50, 70, 5, 0, 7), g.fill());
  });
  const skin = parseIni(await (await fetch("./demo.ini")).text());
  return {
    skin,
    env: { images: { photo, dial, hand }, values: { Load: 0.62, Hand: 0.36 } },
    drawSkin,
  };
}
