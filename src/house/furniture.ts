import type { Item, StoreyId } from './types'

// Main furniture, checked item by item against the video. Which wall it stands at is seen;
// sizes and exact placement are estimates, about ±20 cm.

type Rect = [x0: number, y0: number, x1: number, y1: number]

function item(
  storey: StoreyId, kind: Item['kind'], name: string,
  [x0, y0, x1, y1]: Rect, height: number, color: string, more?: Item['back'] | { base: number },
): Item {
  return {
    id: `${storey}-${name}-${x0}-${y0}`.toLowerCase().replaceAll(' ', '-'),
    storey, kind, name, min: [x0, y0], max: [x1, y1], height, color,
    ...(typeof more === 'string' ? { back: more } : more),
  }
}

const WHITE = '#e9e6df'
const OAK = '#b98d5c'
const WALNUT = '#5b4032'
const GREEN = '#8b9484'
const IRON = '#2e3132'
const TEXTILE = '#a9a195'
const PINK = '#b89a94'
const SOFA = '#b5aa9c'
const PORCELAIN = '#f6f5f1'

export const furniture: Item[] = [
  // Kjøkken
  item('1', 'box', 'Høyskap', [20, 20, 620, 620], 2300, GREEN),
  item('1', 'box', 'Komfyr', [620, 20, 1220, 640], 900, WHITE),
  item('1', 'box', 'Benk', [1220, 20, 1760, 620], 900, GREEN),
  item('1', 'box', 'Oppvaskbenk', [1760, 20, 3190, 620], 900, GREEN),
  item('1', 'box', 'Høyskap', [3190, 20, 3690, 620], 2300, GREEN),
  item('1', 'box', 'Høyskap', [3110, 2260, 3690, 2700], 2300, GREEN),
  item('1', 'box', 'Benk', [2400, 2880, 3300, 3460], 900, GREEN),
  item('1', 'box', 'Kjøleskap', [25, 2870, 625, 3470], 1850, WHITE),
  item('1', 'table', 'Kjøkkenbord', [150, 1420, 1150, 2010], 740, OAK),
  item('1', 'chair', 'Stol', [1650, 1860, 2270, 2480], 850, TEXTILE, 'w'),
  // Spisestue
  item('1', 'table', 'Spisebord', [1300, 4700, 2200, 6350], 740, WALNUT),
  item('1', 'chair', 'Stol', [850, 4950, 1300, 5400], 850, PINK, 'n'),
  item('1', 'chair', 'Stol', [850, 5650, 1300, 6100], 850, PINK, 'n'),
  item('1', 'chair', 'Stol', [2200, 4950, 2650, 5400], 850, PINK, 's'),
  item('1', 'chair', 'Stol', [2200, 5650, 2650, 6100], 850, PINK, 's'),
  item('1', 'chair', 'Stol', [1525, 6350, 1975, 6800], 850, PINK, 'w'),
  item('1', 'box', 'Skjenk', [30, 4950, 500, 6500], 950, WALNUT),
  item('1', 'box', 'Ildsted (skal fjernes)', [3230, 3750, 3630, 4400], 750, IRON),
  item('1', 'box', 'Skap', [3200, 5950, 3750, 7000], 1650, WALNUT),
  item('1', 'box', 'Varmepumpe', [1300, 6970, 2100, 7170], 650, WHITE),
  // TV-stue
  item('1', 'round', 'Vedovn', [4020, 3650, 4480, 4110], 1050, IRON),
  item('1', 'box', 'Vedstativ', [3940, 4150, 4300, 4590], 1250, IRON),
  item('1', 'box', 'Vitrineskap', [3940, 5820, 4390, 6880], 2050, OAK),
  item('1', 'box', 'Lav hylle', [5760, 6780, 6590, 7170], 500, '#2b2928'),
  item('1', 'box', 'TV', [7060, 6720, 8500, 6790], 900, '#17191b'),
  item('1', 'sofa', 'Sofa', [6300, 3260, 8950, 4250], 750, SOFA, 'e'),
  item('1', 'box', 'Sjeselong', [6300, 4250, 7250, 5400], 430, SOFA),
  item('1', 'table', 'Salongbord', [7650, 4560, 8820, 5270], 450, '#cbb8a4'),
  item('1', 'round', 'Sidebord', [9030, 3780, 9480, 4230], 550, IRON),
  item('1', 'chair', 'Gyngestol', [8480, 5650, 9230, 6300], 1000, WHITE, 's'),
  item('1', 'chair', 'Lenestol', [5560, 4800, 6250, 5450], 800, '#d8d4cf', 's'),
  item('1', 'round', 'Puff', [6780, 6200, 7200, 6620], 430, '#3f332f'),
  // Bad
  item('1', 'box', 'Badekar', [8670, 1160, 9400, 2920], 580, PORCELAIN),
  item('1', 'box', 'Vaskemaskin', [8780, 30, 9380, 630], 850, WHITE),
  item('1', 'box', 'Skap', [7550, 20, 8350, 420], 850, WHITE),
  item('1', 'box', 'Høyskap', [8340, 2500, 8650, 2920], 1900, WHITE),
  item('1', 'box', 'Servant', [7530, 2440, 8330, 2920], 850, WHITE, { base: 300 }),
  item('1', 'round', 'WC', [6980, 2240, 7350, 2780], 420, PORCELAIN),
  item('1', 'box', 'Sisternekasse', [6800, 2790, 7520, 2920], 1150, WHITE),
  // Gang
  item('1', 'box', 'Garderobeskap', [3850, 20, 4700, 880], 2300, WHITE),
  item('1', 'box', 'Kiste', [3850, 2230, 4270, 3020], 480, IRON),
  // Gang 2. etg
  item('2', 'box', 'Kommode', [3850, 2110, 4230, 3050], 800, '#5f625f'),
  item('2', 'chair', 'Stol', [3950, 1620, 4400, 2080], 830, '#ddd5c8', 'w'),
  // Toalett
  item('2', 'box', 'Dusj', [5760, 800, 6640, 1680], 15, '#d9c3a0'),
  item('2', 'round', 'WC', [6080, 40, 6620, 660], 420, PORCELAIN),
  item('2', 'box', 'Servant', [5240, 20, 5840, 480], 850, PORCELAIN, { base: 650 }),
  item('2', 'box', 'Kommode', [4850, 20, 5230, 470], 780, '#b9743a'),
  // Gjesterom
  item('2', 'box', 'Arbeidsbenk', [1200, 30, 3650, 580], 900, '#8fa3ad'),
  item('2', 'box', 'Stoffskap', [450, 30, 1150, 600], 1420, WHITE),
  item('2', 'box', 'Skap', [3200, 1950, 3700, 3050], 1900, '#9aa09a'),
  item('2', 'box', 'Kommode', [950, 3030, 1870, 3450], 800, OAK),
  item('2', 'table', 'Skrivebord', [2080, 2850, 3170, 3450], 740, WHITE),
  // Hovedsoverom
  item('2', 'box', 'Garderobe', [20, 3710, 3680, 4390], 2280, '#e6dcc4'),
  item('2', 'bed', 'Seng', [950, 5150, 2550, 7150], 550, '#efece6', 'w'),
  item('2', 'box', 'Nattbord', [400, 6740, 850, 7140], 600, '#3b2f2c'),
  item('2', 'box', 'Nattbord', [2650, 6740, 3100, 7140], 600, '#3b2f2c'),
  item('2', 'box', 'Panelovn', [20, 5050, 110, 5700], 600, WHITE, { base: 170 }),
  // Loftstue
  item('2', 'table', 'Skrivebord', [4530, 6150, 5230, 7050], 740, '#2b3a40'),
  item('2', 'chair', 'Kontorstol', [5400, 5750, 6000, 6350], 1050, '#7d5a45', 'w'),
  item('2', 'box', 'Hylle', [6280, 6050, 6630, 7150], 1150, '#25211f'),
  item('2', 'box', 'Kommode', [3840, 6130, 4290, 6930], 1150, '#6b3226'),
  item('2', 'bed', 'Sovesofa', [6680, 5000, 8700, 7130], 450, '#b98f68', 'w'),
  item('2', 'chair', 'Stol', [8850, 5150, 9350, 5650], 850, WHITE, 'n'),
  item('2', 'bed', 'Treseng', [5780, 3210, 7880, 4060], 550, '#d9cbb8', 's'),
  item('2', 'box', 'Kiste', [9030, 3220, 9550, 4280], 500, '#4a2a26'),
  item('2', 'box', 'Klesstativ', [8850, 5900, 9350, 7050], 1500, IRON),
  item('2', 'box', 'Puff', [9050, 4720, 9500, 5100], 420, '#b58a58'),
  // Kontor
  item('2', 'table', 'Skrivebord', [8770, 20, 9550, 2720], 740, WALNUT),
  item('2', 'table', 'Skrivebord', [6880, 20, 8760, 800], 740, WALNUT),
  item('2', 'chair', 'Kontorstol', [8050, 1250, 8650, 1850], 1100, '#8f8377', 's'),
  item('2', 'box', 'Vegghylle', [6790, 2570, 7040, 3050], 2100, '#2a211e', { base: 1250 }),
  item('2', 'box', 'Panelovn', [8900, 2980, 9450, 3060], 700, WHITE, { base: 100 }),
]
