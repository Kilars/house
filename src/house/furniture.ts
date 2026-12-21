import type { Item, StoreyId } from './types'

// Main furniture seen in the video. Sizes and placement are estimates.

type Rect = [x0: number, y0: number, x1: number, y1: number]

function item(
  storey: StoreyId, kind: Item['kind'], name: string,
  [x0, y0, x1, y1]: Rect, height: number, color: string, back?: Item['back'],
): Item {
  return {
    id: `${storey}-${name}-${x0}-${y0}`.toLowerCase().replaceAll(' ', '-'),
    storey, kind, name, min: [x0, y0], max: [x1, y1], height, color, back,
  }
}

const WHITE = '#e9e6df'
const OAK = '#b98d5c'
const WALNUT = '#5b4032'
const GREEN = '#8b9484'
const IRON = '#2e3132'
const TEXTILE = '#a9a195'
const PINK = '#b89a94'

export const furniture: Item[] = [
  // Kjøkken
  item('1', 'box', 'Høyskap', [20, 20, 620, 620], 2100, GREEN),
  item('1', 'box', 'Benk', [620, 20, 1500, 620], 900, GREEN),
  item('1', 'box', 'Komfyr', [1500, 20, 2100, 640], 900, WHITE),
  item('1', 'box', 'Benk', [2100, 20, 3000, 620], 900, GREEN),
  item('1', 'box', 'Kjøleskap', [40, 2850, 640, 3440], 1850, WHITE),
  item('1', 'table', 'Kjøkkenbord', [80, 1450, 880, 2550], 740, OAK),
  item('1', 'chair', 'Stol', [980, 1750, 1480, 2250], 820, TEXTILE, 's'),
  // Spisestue
  item('1', 'table', 'Spisebord', [1000, 4900, 2800, 5850], 740, WALNUT),
  ...[1150, 1700, 2250].flatMap((x) => [
    item('1', 'chair', 'Stol', [x, 4400, x + 450, 4850], 850, PINK, 'e'),
    item('1', 'chair', 'Stol', [x, 5900, x + 450, 6350], 850, PINK, 'w'),
  ]),
  item('1', 'box', 'Skjenk', [30, 4600, 500, 6200], 950, WALNUT),
  item('1', 'box', 'Ildsted (skal fjernes)', [3150, 3750, 3600, 4250], 850, IRON),
  item('1', 'box', 'Skap', [3100, 6550, 3750, 7150], 1900, WALNUT),
  // TV-stue
  item('1', 'round', 'Vedovn', [3960, 3300, 4440, 3780], 1200, IRON),
  item('1', 'box', 'Vitrineskap', [3940, 5750, 4340, 6750], 1950, OAK),
  item('1', 'box', 'TV-benk', [7100, 6750, 8500, 7150], 550, IRON),
  item('1', 'sofa', 'Sofa', [6600, 3260, 9000, 4160], 800, TEXTILE, 'e'),
  item('1', 'table', 'Salongbord', [7200, 4550, 8400, 5150], 480, '#cbb8a4'),
  item('1', 'chair', 'Lenestol', [8700, 5000, 9400, 5700], 950, WHITE, 's'),
  item('1', 'chair', 'Lenestol', [5700, 4700, 6350, 5350], 850, OAK, 'n'),
  // Bad
  item('1', 'box', 'Badekar', [8670, 1160, 9400, 2920], 580, '#f6f5f1'),
  item('1', 'box', 'Vaskemaskin', [8780, 30, 9380, 630], 850, WHITE),
  item('1', 'box', 'Skap', [7600, 20, 8500, 420], 850, WHITE),
  item('1', 'box', 'Høyskap', [8200, 2500, 8640, 2920], 1900, WHITE),
  item('1', 'box', 'Servant', [7350, 2440, 8190, 2920], 850, WHITE),
  item('1', 'round', 'WC', [6880, 2300, 7280, 2900], 420, '#f6f5f1'),
  // Gang
  item('1', 'box', 'Kiste', [3850, 2350, 4200, 3000], 450, IRON),
  // Gang 2. etg
  item('2', 'box', 'Kommode', [3850, 1900, 4250, 2950], 900, '#6c6f6d'),
  // Toalett
  item('2', 'box', 'Dusj', [5860, 880, 6640, 1680], 120, '#f1ede4'),
  item('2', 'round', 'WC', [5750, 60, 6150, 660], 420, '#f6f5f1'),
  // Gjesterom
  item('2', 'box', 'Hylle', [2600, 30, 3650, 480], 1300, '#8fa3ad'),
  item('2', 'box', 'Skap', [2500, 3000, 3280, 3440], 1850, '#9aa09a'),
  item('2', 'box', 'Kommode', [300, 2980, 1700, 3440], 800, OAK),
  // Hovedsoverom
  item('2', 'box', 'Garderobe', [20, 3710, 3680, 4390], 2050, '#dcd6ca'),
  item('2', 'bed', 'Seng', [950, 5150, 2550, 7150], 550, '#efece6', 'w'),
  // Loftstue
  item('2', 'table', 'Skrivebord', [4700, 6400, 6100, 7100], 740, IRON),
  item('2', 'chair', 'Kontorstol', [5100, 5700, 5700, 6300], 1050, '#8a7463', 'e'),
  item('2', 'box', 'Hylle', [3840, 5950, 4200, 7100], 1300, WALNUT),
  item('2', 'box', 'Kommode', [3840, 4080, 4280, 4840], 1100, '#7a3f2c'),
  item('2', 'sofa', 'Sovesofa', [6700, 5950, 8700, 6900], 750, TEXTILE, 'w'),
  item('2', 'chair', 'Stol', [8800, 4700, 9250, 5150], 850, WHITE, 's'),
  // Kontor
  item('2', 'table', 'Skrivebord', [8800, 700, 9540, 2400], 740, WALNUT),
  item('2', 'chair', 'Kontorstol', [8050, 1250, 8650, 1850], 1100, TEXTILE, 'n'),
  item('2', 'box', 'Hylle', [6800, 1900, 7150, 2950], 1800, IRON),
]
