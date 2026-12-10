// Component IDs in public/data/stars-hyg.json (HYG v4.1).
export const MULTIPLE_STAR_SYSTEMS = [
  { name: '半人马座 α 三合星', members: ['hyg-71456', 'hyg-71453', 'hyg-70666'] },
  { name: '波江座 40 三合星', members: ['hyg-19799', 'hyg-118281', 'hyg-118282'] },
  { name: '南河三双星', members: ['hyg-37173', 'hyg-118493'] },
  { name: '天鹅座 61 双星', members: ['hyg-103879', 'hyg-103883'] },
  { name: '室女座 γ 双星', members: ['hyg-61748', 'hyg-118838'] },
  { name: '牧夫座 ξ 双星', members: ['hyg-72432', 'hyg-118988'] },
  { name: '蛇夫座 36 三合星', members: ['hyg-84147', 'hyg-119135', 'hyg-84220'] },
  { name: '蛇夫座 70 双星', members: ['hyg-88327', 'hyg-119198'] },
  { name: '网罟座 ζ 双星', members: ['hyg-15293', 'hyg-15333'] },
] as const;

export const MULTIPLE_STAR_NAMES: Readonly<Record<string, string>> = {
  'hyg-19799': '波江座 40 A（Keid）',
  'hyg-118281': '波江座 40 B',
  'hyg-118282': '波江座 40 C',
  'hyg-37173': '南河三 A',
  'hyg-118493': '南河三 B',
  'hyg-103883': '天鹅座 61 B',
  'hyg-61748': '室女座 γ A（Porrima）',
  'hyg-118838': '室女座 γ B',
  'hyg-72432': '牧夫座 ξ A',
  'hyg-118988': '牧夫座 ξ B',
  'hyg-84147': '蛇夫座 36 A',
  'hyg-119135': '蛇夫座 36 B',
  'hyg-84220': '蛇夫座 36 C',
  'hyg-88327': '蛇夫座 70 A',
  'hyg-119198': '蛇夫座 70 B',
  'hyg-15293': '网罟座 ζ¹',
  'hyg-15333': '网罟座 ζ²',
};
