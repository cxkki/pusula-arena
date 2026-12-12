// Compose the link preview from the game's original vector portraits and local fonts.
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'
const data = (name, type = 'image/svg+xml') =>
  'data:' + type + ';base64,' + readFileSync(name).toString('base64')
const font = (name, weight) =>
  data(`node_modules/@fontsource/${name}/files/${name}-latin-${weight}-normal.woff2`, 'font/woff2')
const portrait = (id) => data('assets/' + id + '.svg')
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome', headless: true })
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 630 } })
  await p.setContent(`<!doctype html><meta charset="utf-8"><style>
 @font-face{font-family:Lilita;src:url(${font('lilita-one', 400)})}
 @font-face{font-family:Nunito;src:url(${font('nunito-sans', 900)})}
 *{box-sizing:border-box}
 body{margin:0;position:relative;overflow:hidden;height:630px;color:white;font:26px Nunito;
 background:radial-gradient(ellipse at 70% 38%,#218eb4,#0f4266 55%,#071632)}
 .burst{position:absolute;inset:-150%;background:repeating-conic-gradient(from 6deg at 56% 51%,#82eeff13 0 9deg,transparent 9deg 18deg)}
 .ring{position:absolute;left:558px;top:-112px;width:850px;height:850px;border-radius:50%;border:5px solid #ffc04877;box-shadow:0 0 0 12px #0f2445,0 0 0 15px #ffc04877;background:repeating-conic-gradient(#93eaff21 0 2deg,#05192f33 2deg 7deg)}
 .coin{position:absolute;border-radius:50%;border:8px solid #ffc445;box-shadow:0 0 0 7px #071a33,0 13px 0 6px #08182c,0 20px 40px #0108177a;background:#072542;overflow:hidden}
 .coin img{width:100%;height:100%;display:block}
 .a{left:600px;top:48px;width:395px;height:395px;transform:rotate(-8deg)}
 .b{left:937px;top:55px;width:246px;height:246px;transform:rotate(8deg);border-color:#9df4ff}
 .c{left:837px;top:300px;width:306px;height:306px;transform:rotate(9deg);border-color:#ffeb9b}
 .big{position:absolute;font:153px/.83 Lilita;transform:rotate(-5deg);top:144px;left:49px;letter-spacing:-4px;
 paint-order:stroke fill;-webkit-text-stroke:14px #06172e;text-shadow:0 12px #c3691f,0 20px #06172e,0 23px 15px #071529}
 .big b{font:177px/.84 Lilita;color:#ffd04c;padding-left:28px;letter-spacing:-4px}
 .flag{position:absolute;top:59px;left:55px;color:#7af4ff;letter-spacing:4.5px;font:22px Nunito}
 .star{position:absolute;color:#ffcb54;font:68px sans-serif}
 .top{top:0;left:540px}.bottom{left:722px;top:443px;font-size:92px}
 .note{position:absolute;left:71px;bottom:115px;font:34px Lilita;color:#fff4db}
 .note b{margin:0 8px;color:#ffce56}
 .play{position:absolute;bottom:42px;left:62px;padding:12px 30px;background:#ffcc4c;color:#091c38;border-radius:13px;font:24px Nunito;box-shadow:0 6px #c3641b,0 10px 0 2px #07162a}
 </style>
 <div class="burst"></div><div class="ring"></div>
 <div class="coin b"><img src="${portrait('runa')}"></div>
 <div class="coin a"><img src="${portrait('captain')}"></div>
 <div class="coin c"><img src="${portrait('volta')}"></div>
 <span class="star top">✦</span><span class="star bottom">✦</span>
 <div class="flag">FREE 3D PIRATE BRAWLER</div>
 <div class="big">PUSULA<br><b>ARENA</b></div>
 <div class="note">15 captains <b>✦</b> 45 moves</div>
 <div class="play">▶　Play in your browser</div>`)
  await p.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
  })
  mkdirSync('docs', { recursive: true })
  await p.screenshot({ path: 'docs/card.jpg', type: 'jpeg', quality: 94 })
} finally {
  await browser.close()
}
