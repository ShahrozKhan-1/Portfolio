// Regenerate the role-neutral sharing image with node scripts/build-social-preview.mjs.
import sharp from "sharp"

const artwork = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <linearGradient id="background" x2="1" y2="1">
      <stop stop-color="#211a40"/><stop offset="0.65" stop-color="#07070a"/><stop offset="1" stop-color="#202719"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#background)"/>
  <circle cx="88" cy="88" r="24" fill="#c8fa4f"/>
  <g font-family="Arial, sans-serif">
    <text x="72" y="95" font-size="20" font-weight="bold" fill="#07070a">SK</text>
    <text x="128" y="98" font-size="28" fill="#f4f4f6">Shahroz Khan.</text>
    <text x="64" y="275" font-size="66" font-weight="bold" fill="#f4f4f6">Thoughtful software.</text>
    <text x="64" y="355" font-size="66" font-weight="bold" fill="#c8fa4f">Reliable systems.</text>
    <text x="64" y="432" font-size="24" fill="#a1a1aa">APIs, data pipelines and automation</text>
    <text x="64" y="565" font-size="18" letter-spacing="4" fill="#c8fa4f">SELECTED WORK · PORTFOLIO</text>
  </g>
</svg>`)

const portrait = await sharp("public/avatar.png")
  .resize(320, 480, { fit: "cover" })
  .composite([{ input: Buffer.from('<svg width="320" height="480"><rect width="320" height="480" rx="32" fill="white"/></svg>'), blend: "dest-in" }])
  .png()
  .toBuffer()

await sharp(artwork)
  .composite([{ input: portrait, left: 816, top: 75 }])
  .png()
  .toFile("public/og-portfolio.png")
