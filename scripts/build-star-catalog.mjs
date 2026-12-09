import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const STAR_ALIASES = {
  '8087': ['HIP 8102', 'HD 10700', 'Gliese 71', '鲸鱼座 Tau', 'Tau Cet'],
  '19799': ['Keid', 'Omicron² Eridani', 'ο² Eri', '波江座 ο²', 'HIP 19849', 'HD 26965', 'Gliese 166 A', '波江座 40 A', '奥密克戎波江座'],
  '16496': ['Ran', 'Eps Eri', 'HIP 16537', 'HD 22049', 'Gliese 144'],
  '71456': ['Rigil Kentaurus', 'Alp Cen A', 'HIP 71683', 'HD 128620', '半人马座阿尔法'],
  '71453': ['Toliman', 'Alp Cen B', 'HIP 71681', 'HD 128621'],
  '70666': ['Alpha Centauri C', '半人马座 α C', 'HIP 70890', 'Gliese 551'],
  '32263': ['Sirius A', 'Alpha Canis Majoris', 'Alp CMa', 'HIP 32349', 'HD 48915'],
  '90979': ['Alpha Lyrae', 'Alp Lyr', 'HIP 91262', 'HD 172167'],
  '11734': ['Alpha Ursae Minoris', 'Alp UMi', 'HIP 11767', 'HD 8890'],
  '87665': ['Barnard Star', '巴纳德恒星', 'HIP 87937', 'Gliese 699'],
};

const PC_TO_LY = 3.261563777;

const HYG_URLS = [
  'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv',
  'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/v3/hyg_v38.csv.gz',
  'https://raw.githubusercontent.com/astronexus/HYG-Database/main/hyg/CURRENT/hygdata_v41.csv.gz',
];

// Complete 88 IAU Constellations -> Chinese names
const CON_ZH = {
  And: '仙女座', Ant: '唧筒座', Aps: '天燕座', Aqr: '宝瓶座', Aql: '天鹰座', Ara: '天坛座',
  Ari: '白羊座', Aur: '御夫座', Boo: '牧夫座', Cae: '雕具座', Cam: '鹿豹座', Cnc: '巨蟹座',
  CVn: '猎犬座', CMa: '大犬座', CMi: '小犬座', Cap: '摩羯座', Car: '船底座', Cas: '仙后座',
  Cen: '半人马座', Cep: '仙王座', Cet: '鲸鱼座', Cha: '蝘蜓座', Cir: '圆规座', Col: '天鸽座',
  Com: '后发座', CrA: '南冕座', CrB: '北冕座', Crv: '乌鸦座', Crt: '巨爵座', Cru: '南十字座',
  Cyg: '天鹅座', Del: '海豚座', Dor: '剑鱼座', Dra: '天龙座', Equ: '小马座', Eri: '波江座',
  For: '天炉座', Gem: '双子座', Gru: '天鹤座', Her: '武仙座', Hor: '时钟座', Hya: '长蛇座',
  Hyi: '水蛇座', Ind: '印第安座', Lac: '蝎虎座', Leo: '狮子座', LMi: '小狮座', Lep: '天兔座',
  Lib: '天秤座', Lup: '豺狼座', Lyn: '天猫座', Lyr: '天琴座', Men: '山案座', Mic: '显微镜座',
  Mon: '麒麟座', Mus: '苍蝇座', Nor: '矩尺座', Oct: '南极座', Oph: '蛇夫座', Ori: '猎户座',
  Pav: '孔雀座', Peg: '飞马座', Per: '英仙座', Phe: '凤凰座', Pic: '绘架座', Psc: '双鱼座',
  PsA: '南鱼座', Pup: '船尾座', Pyx: '罗盘座', Ret: '网罟座', Sge: '天箭座', Sgr: '人马座',
  Sco: '天蝎座', Scl: '玉夫座', Sct: '盾牌座', Ser: '巨蛇座', Sex: '六分仪座', Tau: '金牛座',
  Tel: '望远镜座', Tri: '三角座', TrA: '南三角座', Tuc: '杜鹃座', UMa: '大熊座', UMi: '小熊座',
  Vel: '船帆座', Vir: '室女座', Vol: '飞鱼座', Vul: '狐狸座',
};

const BAYER_GREEK = {
  Alp: 'α', Bet: 'β', Gam: 'γ', Del: 'δ', Eps: 'ε', Zet: 'ζ', Eta: 'η', The: 'θ',
  Iot: 'ι', Kap: 'κ', Lam: 'λ', Mu: 'μ', Nu: 'ν', Xi: 'ξ', Omi: 'ο', Pi: 'π',
  Rho: 'ρ', Sig: 'σ', Tau: 'τ', Ups: 'υ', Phi: 'φ', Chi: 'χ', Psi: 'ψ', Ome: 'ω',
};

function synthesizeChineseBayerName(bayer, flam, con) {
  const conZh = CON_ZH[con];
  if (!conZh) return '';
  if (bayer) {
    const m = bayer.match(/^([A-Za-z]+)(\d*)$/);
    if (m) {
      const greek = BAYER_GREEK[m[1]] || m[1];
      return `${conZh} ${greek}${m[2] || ''}`;
    }
    return `${conZh} ${bayer}`;
  }
  if (flam) return `${conZh} ${flam}`;
  return '';
}

// Curated Chinese traditional names & notes for 130+ famous stars
const ZH_NAMES = {
  Sol: { zh: '太阳', note: '太阳系主星 (G2V)' },
  'Proxima Centauri': { zh: '比邻星', note: '距太阳最近的恒星 (4.24 ly)，拥有宜居带行星比邻星 b' },
  'Rigil Kentaurus': { zh: '南门二 A (半人马座α A)', note: '三体星系原型，距太阳 4.37 ly' },
  Toliman: { zh: '南门二 B (半人马座α B)', note: '半人马座α双星伴星' },
  "Barnard's Star": { zh: '巴纳德星', note: '自行速度最快的红矮星 (5.96 ly)' },
  Sirius: { zh: '天狼星', note: '夜空中最亮的恒星 (8.60 ly)' },
  Procyon: { zh: '南河三', note: '小犬座最亮星 (11.46 ly)' },
  Gomeisa: { zh: '南河二', note: '小犬座β星 (~162 ly)' },
  Vega: { zh: '织女星', note: '天琴座α星，《超时空接触》信号源 (25.04 ly)' },
  Altair: { zh: '牛郎星 (河鼓二)', note: '天鹰座α星，高速自转恒星 (16.73 ly)' },
  Tarazed: { zh: '河鼓三', note: '天鹰座γ星，亮橙巨星 (~395 ly)' },
  Alshain: { zh: '河鼓一', note: '天鹰座β星 (44.7 ly)' },
  Arcturus: { zh: '大角星', note: '牧夫座α星，北天最亮红巨星 (36.7 ly)' },
  Izar: { zh: '梗河一', note: '牧夫座ε星，著名彩色双星 (~203 ly)' },
  Capella: { zh: '五车二', note: '御夫座α星，四合星系统 (42.9 ly)' },
  Menkalinan: { zh: '五车三', note: '御夫座β星 (81.1 ly)' },
  Elnath: { zh: '五车五', note: '金牛座β星 (~134 ly)' },
  Rigel: { zh: '参宿七', note: '猎户座β星，蓝超巨星 (~863 ly)' },
  Betelgeuse: { zh: '参宿四', note: '猎户座α星，红超巨星 (~548 ly)' },
  Bellatrix: { zh: '参宿五', note: '猎户座γ星 (~250 ly)' },
  Alnitak: { zh: '参宿一', note: '猎户腰带东端蓝超巨星，马头星云旁 (~1260 ly)' },
  Alnilam: { zh: '参宿二', note: '猎户腰带中央蓝超巨星 (~1340 ly)' },
  Mintaka: { zh: '参宿三', note: '猎户腰带西端亮星 (~1200 ly)' },
  Saiph: { zh: '参宿六', note: '猎户座κ星，蓝超巨星 (~650 ly)' },
  Aldebaran: { zh: '毕宿五', note: '金牛座α星，红巨星 (65.3 ly)' },
  Alcyone: { zh: '昴宿六', note: '昴宿星团最亮成员星 (~440 ly)' },
  Spica: { zh: '角宿一', note: '室女座α星，蓝巨星双星 (~250 ly)' },
  Porrima: { zh: '东上相', note: '室女座γ星 (38.1 ly)' },
  Vindemiatrix: { zh: '太微左垣三', note: '室女座ε星 (109 ly)' },
  Antares: { zh: '心宿二', note: '天蝎座α星，红超巨星 (~550 ly)' },
  Shaula: { zh: '尾宿八', note: '天蝎座λ星 (~570 ly)' },
  Sargas: { zh: '尾宿五', note: '天蝎座θ星 (~300 ly)' },
  Dschubba: { zh: '房宿三', note: '天蝎座δ星 (~444 ly)' },
  Acrab: { zh: '房宿四', note: '天蝎座β星 (~404 ly)' },
  Pollux: { zh: '北河三', note: '双子座β星，拥有系外行星 (33.8 ly)' },
  Castor: { zh: '北河二', note: '双子座α星，六合星系统 (51 ly)' },
  Alhena: { zh: '井宿三', note: '双子座γ星 (~109 ly)' },
  Fomalhaut: { zh: '北落师门', note: '南鱼座α星，拥有尘埃盘 (25.1 ly)' },
  Deneb: { zh: '天津四', note: '天鹅座α星，极亮蓝白超巨星，《群星》人类联邦母星系 (~1412–2600 ly)' },
  Sadr: { zh: '天津一', note: '天鹅座γ星，黄白超巨星 (~1800 ly)' },
  Albireo: { zh: '辇道增七', note: '天鹅座β星，著名金蓝双星 (~430 ly)' },
  Regulus: { zh: '轩辕十四', note: '狮子座α星 (79.3 ly)' },
  Denebola: { zh: '五帝座一', note: '狮子座β星 (35.9 ly)' },
  Algieba: { zh: '轩辕十二', note: '狮子座γ星 (~130 ly)' },
  Zosma: { zh: '太微右垣五', note: '狮子座δ星 (58.4 ly)' },
  Polaris: { zh: '北极星 (勾陈一)', note: '小熊座α星，北天极指引星 (~433 ly)' },
  Kochab: { zh: '帝星 (北极二)', note: '小熊座β星 (~131 ly)' },
  Pherkad: { zh: '太子 (北极一)', note: '小熊座γ星 (~487 ly)' },
  // Big Dipper (北斗七星)
  Dubhe: { zh: '天枢 (北斗一)', note: '大熊座α星，北斗七星指极星 (~123 ly)' },
  Merak: { zh: '天璇 (北斗二)', note: '大熊座β星 (79.7 ly)' },
  Phecda: { zh: '天玑 (北斗三)', note: '大熊座γ星 (83.2 ly)' },
  Megrez: { zh: '天权 (北斗四)', note: '大熊座δ星 (80.5 ly)' },
  Alioth: { zh: '玉衡 (北斗五)', note: '大熊座ε星，北斗最亮星 (82.6 ly)' },
  Mizar: { zh: '开阳 (北斗六)', note: '大熊座ζ星，经典肉眼双星 (82.9 ly)' },
  Alcor: { zh: '辅星', note: '大熊座 80，开阳伴星 (81.7 ly)' },
  Alkaid: { zh: '摇光 (北斗七)', note: '大熊座η星 (~104 ly)' },
  // Autumn / Cassiopeia / Pegasus / Andromeda / Perseus
  Alpheratz: { zh: '壁宿二', note: '仙女座α星 (97 ly)' },
  Mirach: { zh: '奎宿九', note: '仙女座β星，指引仙女座星系 M31 (~197 ly)' },
  Almach: { zh: '天大将军一', note: '仙女座γ星 (~355 ly)' },
  Markab: { zh: '室宿一', note: '飞马座α星 (~133 ly)' },
  Scheat: { zh: '室宿二', note: '飞马座β星 (~196 ly)' },
  Algenib: { zh: '壁宿一', note: '飞马座γ星 (~390 ly)' },
  Enif: { zh: '危宿三', note: '飞马座ε星 (~690 ly)' },
  Schedar: { zh: '王良四', note: '仙后座α星 (~228 ly)' },
  Caph: { zh: '王良一', note: '仙后座β星 (54.7 ly)' },
  Ruchbah: { zh: '阁道三', note: '仙后座δ星 (99.4 ly)' },
  Mirfak: { zh: '天船三', note: '英仙座α星，黄白超巨星 (~510 ly)' },
  Algol: { zh: '大陵五', note: '英仙座β星，经典食双星 (90 ly)' },
  Mira: { zh: '蒭藁增二', note: '鲸鱼座ο星，著名脉动红巨星 (~300 ly)' },
  Diphda: { zh: '土司空', note: '鲸鱼座β星 (96.3 ly)' },
  Menkar: { zh: '天囷一', note: '鲸鱼座α星 (~249 ly)' },
  Hamal: { zh: '娄宿三', note: '白羊座α星 (65.8 ly)' },
  Sheratan: { zh: '娄宿一', note: '白羊座β星 (59.6 ly)' },
  // Summer / Hercules / Ophiuchus / Draco / Sagittarius
  Rasalhague: { zh: '候星', note: '蛇夫座α星 (48.6 ly)' },
  Rasalgethi: { zh: '帝座', note: '武仙座α星，红亮巨星 (~360 ly)' },
  Alphecca: { zh: '贯索四', note: '北冕座α星 (75.0 ly)' },
  Eltanin: { zh: '天棓四', note: '天龙座γ星 (~154 ly)' },
  Rastaban: { zh: '天棓三', note: '天龙座β星 (~380 ly)' },
  Thuban: { zh: '右枢 (紫微右垣一)', note: '天龙座α星，古埃及时代的北极星 (~303 ly)' },
  'Kaus Australis': { zh: '箕宿三', note: '人马座ε星 (~143 ly)' },
  Nunki: { zh: '斗宿四', note: '人马座σ星 (~228 ly)' },
  Ascella: { zh: '斗宿六', note: '人马座ζ星 (88 ly)' },
  Alphard: { zh: '星宿一', note: '长蛇座α星 (~177 ly)' },
  // Southern Sky Bright Stars
  Canopus: { zh: '老人星', note: '船底座α星，全天第二亮星 (~310 ly)' },
  Achernar: { zh: '水委一', note: '波江座α星，最扁平的亮星 (139 ly)' },
  Hadar: { zh: '马腹一', note: '半人马座β星 (~390 ly)' },
  Acrux: { zh: '十字架二', note: '南十字座α星 (~321 ly)' },
  Mimosa: { zh: '十字架三', note: '南十字座β星 (~280 ly)' },
  Gacrux: { zh: '十字架一', note: '南十字座γ星 (88.6 ly)' },
  Adhara: { zh: '弧矢七', note: '大犬座ε星 (~430 ly)' },
  Wezen: { zh: '弧矢一', note: '大犬座δ星 (~1600 ly)' },
  Mirzam: { zh: '军市一', note: '大犬座β星 (~500 ly)' },
  Aludra: { zh: '弧矢二', note: '大犬座η星 (~2000 ly)' },
  Avior: { zh: '海石一', note: '船底座ε星 (~610 ly)' },
  Miaplacidus: { zh: '南船五', note: '船底座β星 (113 ly)' },
  Aspidiske: { zh: '海石二', note: '船底座ι星 (~690 ly)' },
  Peacock: { zh: '孔雀十一', note: '孔雀座α星 (~179 ly)' },
  Alnair: { zh: '鹤一', note: '天鹤座α星 (101 ly)' },
  Ankaa: { zh: '火鸟六', note: '凤凰座α星 (85 ly)' },
  Atria: { zh: '三角形三', note: '南三角座α星 (~391 ly)' },
  Naos: { zh: '弧矢增二十二', note: '船尾座ζ星，极亮 O 型蓝超巨星 (~1080 ly)' },
  'Tau Ceti': { zh: '天仓五 (鲸鱼座τ)', note: '《挽救计划》圣母玛利亚号目的地！类日恒星 (11.9 ly)' },
  Ran: { zh: '天苑四 (波江座ε)', note: '距太阳 10.5 ly 的类日橙矮星，科幻常客' },
  Keid: { zh: '波江座40 A (瓦肯星)', note: '《星际迷航》瓦肯星母恒星，《挽救计划》洛基母星系 (16.3 ly)' },
  "Van Maanen's Star": { zh: '范马南星', note: '距太阳最近的孤立白矮星 (14.1 ly)' },
  "Kapteyn's Star": { zh: '卡普坦星', note: '距太阳 12.8 ly 的古老银晕红矮星' },
  "Luyten's Star": { zh: '鲁坦星', note: '小犬座近邻红矮星，拥有超级地球 GJ 273 b (12.4 ly)' },
};

// Map Bayer/Gliese/HIP IDs for famous stars whose HYG proper name may be empty
const FAMOUS_BY_HIP = {
  70890: { en: 'Proxima Centauri', zh: '比邻星', note: '距太阳最近的恒星 (4.24 ly)，三体星系原型' },
  71683: { en: 'Alpha Centauri A', zh: '南门二 A (半人马座α A)', note: '三体星系原型，距太阳 4.37 ly' },
  71681: { en: 'Alpha Centauri B', zh: '南门二 B (半人马座α B)', note: '半人马座α双星伴星 (4.37 ly)' },
  8102: { en: 'Tau Ceti', zh: '天仓五 (鲸鱼座τ)', note: '《挽救计划》圣母玛利亚号目的地！类日恒星 (11.9 ly)' },
  16537: { en: 'Epsilon Eridani', zh: '天苑四 (波江座ε)', note: '距太阳 10.5 ly 的近邻橙矮星' },
  19849: { en: '40 Eridani A (Vulcan)', zh: '波江座40 A (瓦肯星/厄里达尼亚)', note: '《星际迷航》瓦肯星与《挽救计划》洛基母星系 (16.3 ly)' },
  87937: { en: "Barnard's Star", zh: '巴纳德星', note: '自行速度最快的近邻红矮星 (5.96 ly)' },
  54035: { en: 'Lalande 21185', zh: '拉兰德 21185', note: '北天最近红矮星之一 (8.31 ly)' },
  104214: { en: '61 Cygni A', zh: '天鹅座 61 A', note: '人类首次用视差测距的恒星 (11.4 ly)' },
  57548: { en: 'Ross 128', zh: '罗斯 128', note: '拥有宜居带系外行星 Ross 128 b (11.0 ly)' },
  32349: { en: 'Sirius', zh: '天狼星', note: '夜空最亮恒星 (8.60 ly)' },
  91262: { en: 'Vega', zh: '织女星', note: '天琴座α星 (25.04 ly)' },
  97649: { en: 'Altair', zh: '牛郎星 (河鼓二)', note: '天鹰座α星 (16.73 ly)' },
  11767: { en: 'Polaris', zh: '北极星 (勾陈一)', note: '小熊座α星 (~433 ly)' },
  27989: { en: 'Betelgeuse', zh: '参宿四', note: '猎户座α红超巨星 (~548 ly)' },
  24436: { en: 'Rigel', zh: '参宿七', note: '猎户座β蓝超巨星 (~863 ly)' },
};

function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur);
  return result;
}

async function fetchHygText() {
  for (const url of HYG_URLS) {
    console.log(`Trying ${url} ...`);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'starmap-builder/1.0' } });
      if (!res.ok) {
        console.log(`  HTTP ${res.status}`);
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      if (url.endsWith('.gz')) {
        return zlib.gunzipSync(buf).toString('utf8');
      }
      return buf.toString('utf8');
    } catch (err) {
      console.log(`  Error: ${err.message}`);
    }
  }
  throw new Error('Failed to download HYG database from all mirror URLs');
}

async function main() {
  const csvText = await fetchHygText();
  const lines = csvText.split(/\r?\n/);
  const headers = parseCsvLine(lines[0]).map((h) => h.trim().replace(/^"|"$/g, ''));
  const idx = Object.fromEntries(headers.map((h, i) => [h, i]));

  const stars = [];
  let totalParsed = 0;

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const cols = parseCsvLine(line);
    totalParsed++;

    const id = Number(cols[idx.id]);
    const hip = cols[idx.hip] ? Number(cols[idx.hip]) : 0;
    const properRaw = (cols[idx.proper] || '').trim();
    const bayer = (cols[idx.bayer] || '').trim();
    const flam = (cols[idx.flam] || '').trim();
    const con = (cols[idx.con] || '').trim();
    const bf = (cols[idx.bf] || '').trim();
    const gl = (cols[idx.gl] || '').trim();
    const distPc = Number(cols[idx.dist]);
    const mag = Number(cols[idx.mag]);
    const absmag = Number(cols[idx.absmag]);
    const spect = (cols[idx.spect] || '').trim();
    const ci = cols[idx.ci] !== '' && cols[idx.ci] !== undefined ? Number(cols[idx.ci]) : 0.65;
    const xPc = Number(cols[idx.x]);
    const yPc = Number(cols[idx.y]);
    const zPc = Number(cols[idx.z]);
    const vx = Number(cols[idx.vx] || 0);
    const vy = Number(cols[idx.vy] || 0);
    const vz = Number(cols[idx.vz] || 0);

    if (!Number.isFinite(xPc) || !Number.isFinite(yPc) || !Number.isFinite(zPc)) continue;
    // Skip invalid huge placeholder distances (HYG uses 100000 pc for unknown parallax)
    if (distPc >= 99999) continue;

    const distLy = distPc * PC_TO_LY;
    const famousHip = hip ? FAMOUS_BY_HIP[hip] : undefined;
    const proper = famousHip?.en || properRaw;
    const zhMeta = famousHip || (proper ? ZH_NAMES[proper] : undefined);

    // Keep: Sol, all named/famous stars, all nearby stars within 150 ly, and all stars mag <= 8.2 (~40,000+ real stars!)
    const keep =
      id === 0 ||
      Boolean(proper) ||
      Boolean(famousHip) ||
      distLy <= 150 ||
      mag <= 8.2;

    if (!keep) continue;

    const displayName = proper || bf || gl || (bayer && con ? `${bayer} ${con}` : '') || (hip ? `HIP ${hip}` : `HYG ${id}`);
    const autoZh = zhMeta?.zh || synthesizeChineseBayerName(bayer, flam, con);

    // Compact tuple format for ~51k+ stars (~4.8 MB, ultra-fast JSON.parse!):
    // [idNum, name, zh, note, con, spect, x, y, z, dist, mag, ci, vx, vy, vz, featured(0|1)]
    stars.push([
      id,
      displayName,
      autoZh,
      zhMeta?.note || '',
      con || '',
      spect || '',
      Number((xPc * PC_TO_LY).toFixed(3)),
      Number((yPc * PC_TO_LY).toFixed(3)),
      Number((zPc * PC_TO_LY).toFixed(3)),
      Number(distLy.toFixed(2)),
      Number(mag.toFixed(2)),
      Number.isFinite(ci) ? Number(ci.toFixed(2)) : 0.65,
      Number.isFinite(vx) ? Number((vx * 977792.22).toFixed(1)) : 0,
      Number.isFinite(vy) ? Number((vy * 977792.22).toFixed(1)) : 0,
      Number.isFinite(vz) ? Number((vz * 977792.22).toFixed(1)) : 0,
      Boolean(zhMeta) || distLy <= 15 || mag <= 1.5 ? 1 : 0,
    ]);
  }

  // Sort by apparent magnitude so brightest stars come first
  stars.sort((a, b) => a[10] - b[10]);

  const outDir = path.resolve('public/data');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'stars-hyg.json');
  fs.writeFileSync(
    outPath,
    JSON.stringify({ source: 'HYG v4.1 (Hipparcos/Yale/Gliese)', format: 'tuple', count: stars.length, aliases: STAR_ALIASES, stars }),
    'utf8',
  );

  const sizeMb = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);
  console.log(`Parsed ${totalParsed} HYG stars -> exported ${stars.length} real stars to ${outPath} (${sizeMb} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
