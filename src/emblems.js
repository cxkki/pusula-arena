// The same three move slots play differently for each captain. Each motif has a
// 100-unit square field so the existing skill buttons can crop their own rim.
const ink = '171433',
  white = 'fffef4',
  gold = 'ffca30',
  mint = '81ffdf'
const palette = {
  kor: ['811031', 'ff481c', 'ffcb16'],
  mira: ['391087', 'af41ea', 'ffabff'],
  bora: ['0b298d', '0a98f6', '52fffa'],
  lale: ['a50b58', 'f8497f', 'ffd894'],
  kaya: ['472435', 'c05b20', 'ffe046'],
  yosun: ['034752', '0b9a65', 'c8ff39'],
  ayaz: ['0a389e', '3389ed', 'a9ffff'],
  kizil: ['3d072f', 'cb0e3c', 'ff8050'],
  sis: ['250952', '65229d', 'f042ff'],
  resif: ['064f8c', '00aeb0', '66fae7'],
  firtina: ['24137e', '553cea', '5bbcff'],
  runa: ['114965', '00b69a', '83ffd9'],
  piko: ['424020', '64b81b', 'c3ff30'],
  volta: ['082e7d', '137ed9', '00eeff'],
}
function path(color, d, width = 3.4, edge = ink) {
  const stroke = width ? ' stroke="#' + edge + '" stroke-width="' + width + '"' : ''
  return '<path fill="' + (color ? '#' + color : 'none') + '"' + stroke + ' d="' + d + '"/>'
}
const fill = (c, d) => path(c, d, 0)
const line = (c, w, d) => path(null, d, w, c)
function disc(color, x, y, r, w = 3, stroke = ink) {
  return (
    '<circle fill="#' +
    color +
    '" cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" stroke="#' +
    stroke +
    '" stroke-width="' +
    w +
    '"/>'
  )
}
const group = (art, x = 50, y = 50, size = 1, angle = 0) =>
  '<g transform="translate(' + x + ' ' + y + ') rotate(' + angle + ') scale(' + size + ')">' + art + '</g>'
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('')
const flare = (x, y, k = 1) => group(fill(white, 'M0-15 3-3 13 0 3 3 0 16-3 3-13 0-3-3Z'), x, y, k)
const shine = fill(white, 'M0-34 5-6 28 0 5 5 0 34-5 5-28 0-5-6Z')
const glimmer = (color) =>
  path(color, 'M0-34 10-11 34-9 16 7 21 32 0 20-22 32-16 7-35-9-10-11Z', 4) +
  fill('fff3a4', 'M0-28 2 0-26-7-8-8ZM0 2 27-6 12 6 16 24Z') +
  fill('ff821f', 'M-16 24-12 5 0 0 0 15 15 25 0 19Z') +
  group(shine, 0, 0, 0.4)
const orbit = (color) =>
  path(color, 'M8 65C26 96 107 49 90 18 123 61 14 114 8 65Z', 2.2) +
  fill(white, 'M17 75Q45 82 78 53 53 81 17 75Z')
const boot = (color, accent) =>
  path(color, 'M-49-33-4-29-8-11 11 2 21-1 35 3 40 14 36 22 17 25-8 22-35 12-29-4Z', 4) +
  path(ink, 'M-34 3-13 9 10 16 30 14 37 10 40 14 36 22 16 25-9 22-35 12Z', 3) +
  path(accent, 'M-43-27-6-27-8-15-17-12-34-17ZM-9-9 3-2-9 10-21 6Z', 2.7) +
  fill(white, 'M-36-24-9-24-17-21ZM9 6 21 2 31 5 33 8 20 6 9 9Z') +
  line(accent, 2.4, 'M-28 10 2 18M14 21 33 18')
const blaze =
  path('ff6520', 'M-4 38Q-44 32-33-14L-22 1Q-22-10-7-19L-5-44Q19-29 17-6L28-19Q49 22 10 38Z', 4) +
  fill('ffdf1e', 'M-4 33Q-29 25-28 1L-14 12Q-21-1 0-18L-1-31Q17-12 11 3L24-4Q31 22 6 33Z') +
  fill('fffde4', 'M-3 31Q-15 23-16 10L-6 16 4-10 9 10 16 7Q16 24-3 31Z')
const rocket =
  path('ff9830', 'M-46 6-84-21-44-13-57-32-11-18Q15-36 32-18C60 10 24 33 0 22L-51 26-28 15-75 18Z', 3.3) +
  fill(gold, 'M-50-14-23-8-34-18 5-12Q32-24 34-1T4 17L-34 21-19 10-52 8-20 1Z') +
  fill(white, 'M-35-5 5-8Q30-19 31 2T6 12L-16 8-7 2Z')
const kor = [
  fill(gold, 'M0 82Q59 88 47 5L70 28 93 9 85 34 106 21 92 64 66 73 38 102Z') +
    group(blaze, 63, 39, 1.02, 101) +
    group(boot('be2836', gold), 48, 57, 1.07, -25) +
    fill(white, 'M0 72 26 63 0 81ZM20 95 63 80 46 90Z') +
    flare(82, 27, 0.7),
  group(rocket, 43, 29, 0.63, -31) + group(rocket, 73, 71, 0.56, -32) + group(rocket, 56, 52, 0.84, -32),
  fill('e62723', 'M0 49 15 61 12 13 44 59 87 5 79 48 100 35V91H0Z') +
    group(blaze, 50, 48, 1.02) +
    path(gold, 'M22 65Q-13 78 33 84L17 78Q51 89 98 68C93 97 14 99 5 79Q0 68 22 65Z', 2.4) +
    fill(white, 'M11 80Q49 95 89 77 57 99 11 80Z'),
]

const jewel = (base, edge, tip) =>
  path(base, 'M0-43 21-6 13 21 0 39-17 19-21-7Z', 3.6) +
  fill(edge, 'M0-38-17-6-7 1ZM20-5 0 34 12 18ZM-16 17-6 7 0 32Z') +
  fill(tip, 'M0-38 8-1 16-6ZM-6 2 0-23 6 1 0 24Z') +
  line(ink, 2, 'M-20-6-7 2 0 32M20-6 8 2')
const gem = jewel('9c32df', 'fb72ff', 'fff6ff')
const mira = [
  fill('ed63fa', 'M0 44 44 26 54 62 0 100Z') +
    fill('ffeeb5', 'M1 73 60 17 41 61 2 99 18 69Z') +
    group(glimmer(gold), 54, 43, 1.18, 13) +
    flare(17, 30, 0.6) +
    flare(86, 61, 0.81),
  group(gem, 24, 49, 0.73, -32) +
    group(gem, 76, 45, 0.69, 28) +
    group(gem, 49, 47, 1.05, 9) +
    orbit('f856e1') +
    flare(59, 20, 0.65),
  path(
    'f64cea',
    'M50 0 60 25 92 8 74 40 100 50 74 60 93 91 61 76 50 100 39 76 6 91 24 61 0 50 24 39 7 8 39 25Z'
  ) +
    fill(
      'ffcc55',
      'M50 8 57 35 84 17 66 44 90 50 67 55 82 82 56 65 50 93 43 65 18 82 34 56 10 50 34 44 18 18 43 35Z'
    ) +
    group(shine, 50, 50, 1.36) +
    group(shine, 50, 50, 1, 45) +
    orbit('ff9356'),
]

const wave =
  path(
    '177cee',
    'M-43 22Q-19 19-12-9 2-49 32-28L42-14Q31-21 22-12 11-2 23 10L18 5Q24 24 43 28L-43 33Z',
    3.5
  ) +
  fill('17d9ff', 'M-40 23Q-12 19-5-5L4-12 2-4Q10-24 28-23-1-4 17 20L5 14 11 24-14 19-10 23Z') +
  path(
    'caffff',
    'M-17 10Q-4-48 30-31L32-26 39-23 44-12 32-16 36-8Q27-13 21-4L21-14 8-4 10-14 1 0-1-7Z',
    2.5
  ) +
  fill(white, 'M-37 25-13 16-17 22 20 22 4 25 31 27-32 31Z')
const surf =
  path('17dcfe', 'M-41 22Q-14-30 47-6L30-5 37 3Q-9-15-41 22Z', 3) + fill(white, 'M-22 7Q-5-9 24-7 1-13-22 7Z')
const bora = [
  disc('a4ffff', 79, 23, 6, 2) +
    disc(white, 65, 11, 3, 1.6) +
    group(wave, 47, 48, 1.08, -7) +
    path('30ddff', 'M40 89Q65 70 71 48L76 63 94 52 86 74 96 71Q85 92 40 89Z', 2.6) +
    fill(white, 'M52 84 70 63 68 75 87 59 74 79 85 77Z') +
    flare(31, 71, 0.52),
  group(surf, 42, 37, 1, -17) +
    group(surf, 48, 53, 1.1, -19) +
    group(surf, 54, 71, 0.94, -19) +
    flare(80, 48, 0.67),
  group(wave, 38, 34, 0.91, -9) +
    group(wave, 60, 55, 0.98, 8) +
    group(wave, 36, 73, 0.92, -5) +
    flare(81, 31, 0.74),
]

const petal =
  path('ff6ca5', 'M0 32Q-35 11-22-24L-9-32 0-20 9-33Q33-27 21 4Z', 3.4) +
  fill('fff2da', 'M-18-22-10-27 0-15 10-28 19-21 6-17 1 0-4-14-19-2Z') +
  fill('e1246a', 'M1 26-13 6 0 12 14-1Z')
const blossom =
  repeat(5, (i) => group(group(petal, 0, -20, 0.72), 50, 50, 1, 72 * i)) +
  disc(gold, 50, 50, 11) +
  repeat(5, (i) => group(line(gold, 3.8, 'M0 0V-16') + disc('fff8bf', 0, -16, 3, 0), 50, 50, 1, i * 72))
const leaf = (base = '5ac82f') =>
  path(base, 'M-26 0Q-11-29 32-6L15 10Q-4 26-26 0Z', 3.3) +
  fill('caff49', 'M-22-1Q-9-18 23-6L-2-5 6-9Z') +
  line('186448', 2.5, 'M-32 8Q-12-2 13-3')
const lale = [
  fill('ffc652', 'M0 58 51 24 27 52 8 57ZM8 99 67 51 58 76Z') +
    group(petal, 57, 45, 1.24, 39) +
    group(petal, 23, 23, 0.4, -34) +
    group(petal, 79, 79, 0.46, 50) +
    flare(42, 32, 0.8),
  blossom + flare(72, 32, 0.76) + flare(27, 65, 0.46),
  group(leaf(), 25, 68, 1, -134) +
    group(leaf(), 74, 68, 1, -40) +
    path('fb3986', 'M50 81Q-4 47 16 25 29 10 50 27 73 8 85 25 104 46 50 81Z', 4) +
    path(white, 'M44 28H56V41H69V54H56V67H44V54H31V41H44Z', 2.5) +
    flare(80, 18, 0.75),
]

const rock =
  path('b65432', 'M-36-6-20-30 7-36 30-16 38 12 21 31-5 37-30 21Z', 4) +
  fill('693044', 'M-33-5-14 6 4 3 8 31-5 34-29 19ZM10 15 32-6 35 11 20 27Z') +
  fill('f29847', 'M-32-7-18-26 5-33 26-16 9 2-12 2Z') +
  fill('ffe092', 'M-24-11-17-25 3-29-10-20-11-12Z') +
  line('481834', 3, 'M-14 4-20 17M5 5 11 17')
const kaya = [
  group(rock, 51, 48, 1.1, 14) + group(rock, 18, 80, 0.22) + group(rock, 79, 18, 0.2, -8),
  group(rock, 50, 49, 1.14) +
    path(gold, 'M56-8 28 53 47 52 27 107 76 37 55 39 79-6Z', 3) +
    fill(white, 'M54 9 35 48 53 44 36 87 65 42 49 46Z') +
    group(rock, 15, 20, 0.24) +
    group(rock, 83, 81, 0.26),
  path('aa4b34', 'M0 35 39 49 13 9 47 31 56 5 64 42 87 12 76 43 100 27V100H0Z') +
    path(
      gold,
      'M0 41 34 50 14 23 51 43 56 21 62 47 90 29 76 52 102 37 88 61 61 65 76 86 55 80 46 101 31 63 13 70Z',
      3
    ) +
    fill(white, 'M8 46 44 56 33 41 53 50 76 41 58 58 86 53 52 63 59 73 48 68 43 79 38 59Z') +
    group(rock, 18, 81, 0.42, -17) +
    group(rock, 84, 86, 0.49, 9) +
    group(rock, 46, 16, 0.22, 29),
]

const vine = (d) => line(ink, 15, d) + line('16c464', 9, d) + line('c8ff41', 3, d)
const spiral = (body, shine) =>
  path(body, 'M-41-16C-17-2 2-17 42-9Q35 16 15 13L20 6Q-29 12-41-16Z', 3) +
  fill(shine, 'M-30-10Q-6-4 36-8 9 10-30-10Z')
const funnel = (c, t) =>
  group(spiral(c, t), 50, 73, 0.51, -14) +
  group(spiral(c, t), 51, 55, 0.79, -13) +
  group(spiral(c, t), 50, 33, 1.08, -7)
const yosun = [
  vine('M1 103Q35 90 23 62C6 25 77 19 75 29Q89 56 60 57L49 45') +
    group(leaf(), 32, 33, 0.6, -115) +
    group(leaf(), 66, 58, 0.68, -170) +
    group(leaf(), 81, 25, 0.62, -52) +
    group(leaf(), 43, 75, 0.62, -17),
  vine('M12 35C39-5 109 40 77 49S4 30 18 59C32 88 101 78 79 56L66 48') +
    group(leaf(), 31, 77, 0.61, 154) +
    group(leaf(), 70, 23, 0.68, -11) +
    group(leaf(), 34, 44, 0.53, -149) +
    flare(71, 73, 0.81),
  path('02cca5', 'M48 98Q39 60 13 45L21 23 76 27 88 45Q57 54 48 98Z') +
    funnel('008779', '3affde') +
    group(leaf(), 41, 25, 0.6, 13) +
    group(leaf(), 81, 55, 0.58, -26) +
    group(leaf(), 26, 72, 0.54, 20),
]
const shard = jewel('3ecaff', '1284fc', white)
const frostArm =
  path('91faff', 'M-4-10-4-20-15-30-12-34-4-28 0-44 4-28 12-34 16-30 4-20 4-10Z', 2.4) +
  fill(white, 'M0-38 2-22 12-31 1-17 0-9-1-18-12-31-2-22Z')
const ayaz = [
  group(shard, 47, 50, 1.24, 44) + group(shard, 74, 71, 0.52, 32) + flare(57, 30, 0.82),
  group(shard, 25, 40, 0.75, 29) +
    group(shard, 50, 55, 0.98, 39) +
    group(shard, 78, 56, 0.79, 29) +
    orbit('56eaff') +
    flare(75, 28, 0.76),
  repeat(6, (i) => group(frostArm, 50, 50, 1.03, i * 60)) +
    path('228fff', 'M50 30 68 40V60L50 71 32 60V40Z') +
    path(white, 'M50 36 61 50 50 64 39 50Z', 2) +
    flare(50, 49, 0.74),
]

const corona = (c) =>
  repeat(8, (i) => group(path(c, 'M-12-18Q-2-29-12-47L1-41 14-22Z', 2.6), 50, 50, 1, i * 45))
const kizil = [
  corona('ff6b22') +
    disc(gold, 50, 50, 29, 3.8) +
    disc('fff799', 50, 50, 21, 0) +
    group(shine, 50, 50, 1.1, 13) +
    fill(white, 'M0 68 72 35 100 35 55 54Z'),
  path('e70f3b', 'M51 4C56 25 85 43 79 63 71 94 26 90 21 65 15 41 38 29 51 4Z', 4) +
    fill('930133', 'M50 18Q75 49 75 65 67 86 43 79 61 65 50 18Z') +
    fill('ff9258', 'M28 66Q16 49 48 23L34 51 37 60Z') +
    path(
      'ffaf81',
      'M6 38 24 31 16 39Q-8 85 67 74C18 99-5 69 6 38ZM97 63 74 66 83 58Q100 36 61 28 99 24 97 63Z',
      2.6
    ) +
    flare(40, 59, 0.8),
  corona('ff134b') +
    disc('ff9d22', 50, 50, 32, 4) +
    disc(white, 50, 50, 28, 0) +
    disc('38082d', 52, 48, 25, 0) +
    fill('ac1946', 'M31 53Q31 26 67 31 45 34 43 45L60 43 46 58 61 66Q42 69 31 53Z') +
    group(shine, 51, 50, 0.44, -13) +
    orbit('fd4868'),
]

const hood =
  path('6329aa', 'M-38 36-30 13-27-16-5-42 14-31 28-17 30 7 41 29 17 20 1 36-16 21Z', 4) +
  path('221232', 'M-26 7-15-16 1-26 20-10 26 7 2 31Z', 3) +
  fill('df8fff', 'M-34 25-18-19-4-37 14-28 23-13 0-30-18-13ZM22-6 28 7 35 23 26 17Z') +
  fill('d844fb', 'M-24-9-3 2-6 10-17 6ZM5 1 23-6 17 6 6 10Z') +
  fill(white, 'M-19-4-6 1-6 6-14 3ZM8 2 19-4 14 4 8 6Z') +
  path('df6cff', 'M0-33 7-24 0-15-7-24Z', 2)
const sis = [
  fill('dc49fa', 'M0 63 40 50 1 40 43 41 13 14 78 28 63 69 0 90Z') +
    group(boot('5f28ce', 'fa7bff'), 54, 53, 1.15, 32) +
    fill('ffd7ff', 'M0 29 58 57 3 35ZM0 56 46 69 0 68ZM9 79 42 79 9 87Z'),
  group(hood, 67, 40, 0.8, 11) + group(hood, 35, 59, 0.83, -13) + flare(61, 56, 0.66),
  group(hood, 54, 49, 0.99, 5) +
    fill('2e1271', 'M13 46 50 55 26 56 46 65 28 65 50 72 24 73 60 85 17 89Z') +
    fill(
      'e186ff',
      'M13 46 32 51 13 54ZM3 65 27 63 17 70ZM30 66 54 73 45 77 27 74ZM19 78 32 80 22 85ZM56 80 70 76 63 84Z'
    ) +
    flare(34, 56, 0.69) +
    flare(76, 11, 0.59),
]

const coral =
  path('ff6526', 'M-12 38-10 16-27 4-32-26-19-11-18-1-8 1-6-18 6-42 9-9 5 5 20-5 29-24 32 0 8 20 10 38Z', 4) +
  fill('ffe274', 'M-27-14-23 0-5 14-22 3ZM-3 13-3-15 4-31 1-9ZM12 9 25 0 26-6Z') +
  fill('e33929', 'M-7 32-6 21 5 17 7 34Z')
const reefFish =
  path('1acecc', 'M-23 0Q-10-23 22-12L41-2Q15 20-19 8L-35 20-33 3-37-15Z', 3.3) +
  path('ff8331', 'M-14-8-20-26 10-17 16-11Z', 2.8) +
  fill('ffe499', 'M-20 2Q3 9 31-2 13 15-17 6Z') +
  disc(ink, 19, -4, 4, 0)
const resif = [
  path('03bfda', 'M8 92Q46 35 91 56L77 70 97 75 54 96Z') +
    group(coral, 50, 48, 1.04, 21) +
    disc(white, 27, 19, 5, 2) +
    disc(mint, 17, 29, 3, 1.5) +
    flare(56, 44, 0.63),
  group(reefFish, 41, 26, 0.76, -15) +
    group(reefFish, 54, 77, 0.76, -24) +
    group(reefFish, 51, 50, 1.04, -18),
  path(
    'f5562c',
    'M26 83 30 73Q6 58 9 39L17 32Q16 17 33 18 42 4 56 12 70 7 76 22 94 21 88 40L93 48Q90 62 70 74L75 84Z',
    4
  ) +
    fill('ffb252', 'M24 33 38 22 44 14 52 16 64 13 73 26 83 27 82 44 88 49 61 71H36L14 47 17 38Z') +
    fill(
      'fff1b1',
      'M44 17 49 63 57 19ZM23 25 43 65 33 21ZM65 19 57 65 74 28ZM12 41 38 67 21 32ZM78 36 60 69 87 49Z'
    ) +
    disc('47fff6', 50, 73, 11) +
    flare(46, 70, 0.63),
]

const bolt =
  path('43eaff', 'M0-41 24-41 6-7 23-8-18 44-7 9-25 11Z', 4) +
  fill(white, 'M2-38 13-38-2-3 15-4-10 26 0 3-17 7Z')
const firtina = [
  line(ink, 10, 'M8 42 13 54 43 31M52 67 83 44 91 61') +
    line('ab8bff', 5, 'M8 42 13 54 43 31M52 67 83 44 91 61') +
    disc('77efff', 13, 39, 9) +
    disc('98ebff', 88, 63, 8) +
    group(bolt, 49, 49, 1.07, 8) +
    flare(13, 40, 0.53) +
    flare(87, 62, 0.45),
  path('6336cc', 'M13 57C-3 50 9 25 24 31 26 15 43 4 57 16 75 13 82 24 79 31 94 27 99 53 85 57Z') +
    fill('c9b4ff', 'M12 43Q14 29 28 36 38 12 55 21L72 22 75 31Q59 21 55 30L42 25 28 42Z') +
    group(bolt, 65, 57, 0.8) +
    group(bolt, 33, 62, 0.81),
  path('5bfbff', 'M10 53 50 6 90 53 64 44 59 91 35 91 36 44Z', 4) +
    fill(white, 'M50 15 79 47 56 34 52 86 43 86 46 28 21 46Z') +
    group(spiral('6746fe', '9aeaff'), 51, 84, 0.87, -8) +
    group(spiral('6746fe', '9aeaff'), 48, 66, 0.8, 9) +
    fill('caffff', 'M12 32 10 21 15 25 18 9 23 25 16 24ZM90 39 78 22 86 24 83 13 95 29 88 26Z'),
]
const moon =
  path('31f7bb', 'M26-37A40 40 0 1 0 30 32Q-23 23 26-37Z', 4) +
  fill(white, 'M11-31C-22-23-23 15 13 30-7 15-11-8 11-31Z')
const crescent =
  path('31f7bb', 'M11-44Q-47-5 5 41-15 0 11-44Z', 3.3) + fill(white, 'M4-34Q-24-5-3 28-15-6 4-34Z')
const runa = [
  group(moon, 51, 49, 1.02, -16) + group(glimmer(gold), 67, 40, 0.54, 7) + flare(21, 46, 0.81),
  group(crescent, 24, 53, 0.89, 11) +
    group(crescent, 52, 50, 1.01, 11) +
    group(crescent, 78, 48, 0.87, 11) +
    flare(75, 58, 0.78),
  path('0f9588', 'M13 15Q29 41 35 57L36 91 55 84 66 64 88 17Z', 3) +
    funnel('39ffcc', white) +
    fill('ceffde', 'M11 46 21 57 11 56 24 67 8 61ZM75 71 94 50 77 57 83 32Z') +
    flare(62, 23, 0.66),
]

const seed =
  path('f4891a', 'M-25 9Q-25-15-6-21 27-27 28 5 27 21 1 37-18 29-25 9Z', 4) +
  fill('ffbf39', 'M-22 8Q-21-26 8-16L20-10 25 7 11 23-12 22Z') +
  group(leaf(), -9, -22, 0.52, -146) +
  group(leaf(), 10, -25, 0.63, -34) +
  group(glimmer('fffc8b'), 1, 7, 0.54, 7)
const piko = [
  group(seed, 51, 51, 1.13, 13) + flare(30, 50, 0.53) + flare(77, 28, 0.76),
  fill(gold, 'M16 42 37-7 49-10 36 31ZM46 59 72-19 76-20 66 52ZM70 51 98-6 106 7 87 53Z') +
    fill(white, 'M24 37 38 0 34 29ZM51 57 69 2 58 47ZM75 41 98 0 83 37Z') +
    group(seed, 24, 44, 0.61, 21) +
    group(seed, 78, 40, 0.53, 22) +
    group(seed, 49, 66, 0.77, 25),
  vine('M34 99Q85 69 47 45L21 23M75 99Q12 64 50 40L80 18') +
    group(leaf(), 25, 26, 0.76, -132) +
    group(leaf(), 71, 20, 0.75, -26) +
    group(leaf(), 80, 54, 0.68, -26) +
    group(leaf(), 22, 64, 0.61, -136) +
    group(glimmer(gold), 51, 48, 0.55),
]

const hub =
  disc('ff9e22', 0, 0, 29, 4) +
  disc(ink, 0, 0, 23, 2.4) +
  disc('029bee', 0, 0, 19, 0) +
  disc('36faff', 0, 0, 13, 0) +
  disc(white, 0, 0, 7, 0)
const volta = [
  fill('1455d4', 'M0 50 84 0H100V37L20 100H0Z') +
    group(hub, 31, 66, 1.08) +
    path('00e1ff', 'M27 58 97-10 110 17 41 74 30 71Z', 2.7) +
    fill(white, 'M26 69 97-5 105 3 39 69Z') +
    line('8dfbff', 2.6, 'M20 31 58 8 51 9 63 0M47 89 82 52 82 62 99 46') +
    flare(33, 66, 1),
  repeat(9, (i) => group(path('ff8726', 'M-8-28-7-42 7-42 9-28Z', 3), 50, 50, 1, 40 * i)) +
    disc(gold, 50, 50, 34, 4) +
    disc('22377c', 50, 50, 26, 3) +
    repeat(7, (i) => group(line('35ffff', 3, 'M0-21V-17'), 50, 50, 1, i * 34 - 102)) +
    path('ff7350', 'M36 63 46 47 80 27 56 56Z', 3) +
    disc('a5fafd', 50, 52, 6, 2) +
    flare(46, 48, 0.53),
  path('2796ee', 'M50 6 89 21 86 57Q83 77 50 95 14 77 13 54L11 21Z', 4) +
    path('74fcff', 'M50 13 81 27 78 57 70 70 50 86 29 71 20 58 18 27Z', 2) +
    fill('1352b5', 'M50 17V80L67 67 74 54 77 30Z') +
    fill('d8ffff', 'M22 30 49 18 31 36 26 53ZM37 67 45 52 44 74Z') +
    line('228ed5', 2.4, 'M50 16V81M20 31 74 60M22 57 78 30') +
    path(gold, 'M50 26 70 38V59L50 71 30 59V38Z', 3) +
    group(hub, 50, 48, 0.59) +
    flare(22, 25, 0.75),
]

const sets = { kor, mira, bora, lale, kaya, yosun, ayaz, kizil, sis, resif, firtina, runa, piko, volta }
const slots = ['punch', 'flurry', 'slam']
const cache = new Map()
function background(colors, slot) {
  const [base, mid, light] = colors
  const sky =
    '<defs><linearGradient id="sky" x2=".8" y2=".36"><stop stop-color="#' +
    base +
    '"/><stop offset="1" stop-color="#' +
    mid +
    '"/></linearGradient></defs><rect width="100" height="100" fill="url(#sky)"/>'
  if (slot === 0)
    return (
      sky +
      fill(mid, 'M0 20 46 0H72L0 47ZM16 100 100 33V52L49 100Z') +
      fill(light, 'M0 42 52 0H57L0 52ZM0 61 85 0H98L0 79ZM0 91 100 21V27L0 100ZM39 100 100 65V79L58 100Z') +
      fill(white, 'M0 28 35 5 0 35ZM0 82 48 49 0 89ZM59 100 100 81V87Z')
    )
  if (slot === 1)
    return (
      sky +
      fill(light, 'M0 17 50 0H72L0 30ZM0 44 50 17 0 59ZM0 80 100 19V37L0 93ZM24 100 100 55V70L47 100Z') +
      fill(white, 'M0 53 56 19 0 63ZM54 100 100 63V68ZM0 77 19 68 0 85Z')
    )
  return (
    sky +
    repeat(10, (i) => group(fill(light, 'M-7-69 1-14 8-61Z'), 50, 50, 1, i * 36 + 14)) +
    fill(white, 'M0 68 40 57 0 76ZM68 67 100 74 100 82ZM29 0 45 33 37 0Z')
  )
}

// Return null for the existing default artwork, including the shared dash.
export function emblem(id, move) {
  const slot = slots.indexOf(move)
  if (slot < 0 || !Object.hasOwn(sets, id)) return null
  const key = id + ':' + move
  if (!cache.has(key)) {
    const svg =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linecap="round" stroke-linejoin="round">' +
      background(palette[id], slot) +
      sets[id][slot] +
      '</svg>'
    cache.set(key, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg))
  }
  return cache.get(key)
}
