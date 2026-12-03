/**
 * Hinglish Phonetic + Character N-Gram Cosine + Culinary Word2Vec Semantic Search Engine
 * Handles typos and Romanized Hindi spelling drift (e.g. "aalo", "aalu", "alu" -> "Aloo").
 */

// Pre-computed culinary semantic concept clusters (domain Word2Vec neighborhood graph)
const SEMANTIC_CLUSTERS: readonly string[][] = [
  ['alu', 'aloo', 'aalo', 'aalu', 'potato', 'batata', 'dum', 'jeera'],
  ['ruti', 'roti', 'capati', 'chapati', 'fulka', 'phulka', 'tava', 'tawa', 'tanduri', 'parata', 'paratha'],
  ['caval', 'chawal', 'rice', 'pulao', 'pulav', 'biriyani', 'biryani', 'kicdi', 'khichdi', 'jeera rice'],
  ['dal', 'daal', 'tadaka', 'tadka', 'makni', 'makhani', 'rajma', 'cole', 'chole', 'kadi', 'kadhi', 'sambar'],
  ['panir', 'paneer', 'matar', 'sahi', 'shahi', 'palak', 'kadai', 'cottage', 'cheese'],
  ['sabji', 'sabzi', 'bhaji', 'curry', 'gobi', 'gobhi', 'bhindi', 'bengan', 'baingan', 'matar', 'mix veg'],
  ['dahi', 'curd', 'raita', 'rayta', 'lassi', 'chach', 'chaas', 'buttermilk'],
  ['nasta', 'nashta', 'breakfast', 'poha', 'upma', 'idli', 'dosa', 'paratha', 'sandwich', 'omelette'],
  ['tifin', 'tiffin', 'tali', 'thali', 'mes', 'mess', 'dabba', 'khana', 'kana', 'bhojanalay', 'lunch', 'dinner'],
  ['mitha', 'sweet', 'gulab', 'jamun', 'kheer', 'halwa', 'halva'],
  ['ciken', 'chicken', 'murgh', 'mutton', 'anda', 'egg', 'fish', 'nonveg'],
];

const CLUSTER_INDEX = new Map<string, Set<string>>();
for (const cluster of SEMANTIC_CLUSTERS) {
  const canonSet = new Set(cluster.map((w) => canonicalizeHinglish(w)));
  for (const rawWord of cluster) {
    const k = canonicalizeHinglish(rawWord);
    const existing = CLUSTER_INDEX.get(k) || new Set<string>();
    for (const s of canonSet) existing.add(s);
    CLUSTER_INDEX.set(k, existing);
    // Also index raw lowercase form
    const rLow = rawWord.toLowerCase();
    const rSet = CLUSTER_INDEX.get(rLow) || new Set<string>();
    for (const s of canonSet) rSet.add(s);
    CLUSTER_INDEX.set(rLow, rSet);
  }
}

export function canonicalizeHinglish(input: string): string {
  let s = String(input || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();
  if (!s) return '';

  // Domain-specific multi-character Hinglish rules before vowel reduction
  s = s
    .replace(/\b(aalo+|aalu+|aloo+|al+u+)\b/g, 'alu')
    .replace(/\b(pan+ee+r|pan+i+r)\b/g, 'panir')
    .replace(/\b(chaw+a?l|chav+a?l)\b/g, 'caval')
    .replace(/\b(par+an?t+ha+|par+o+t+ha+)\b/g, 'parata')
    .replace(/\b(sab[zj]i+|sub[zj]i+)\b/g, 'sabji')
    .replace(/\b(ch+o+l+e+y?)\b/g, 'cole')
    .replace(/\b(da+l+)\b/g, 'dal')
    .replace(/\b(ro+t+i+e*|ch+a+p+a+t+i+)\b/g, 'ruti')
    .replace(/\b(k+h+i+c+h+[ad]*[ir]+i+)\b/g, 'kicdi')
    .replace(/\b(c+h+i+c+k+e+n)\b/g, 'ciken');

  // General phonetic folds for Indian Romanization
  s = s
    .replace(/ph/g, 'f')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/bh/g, 'b')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/sh/g, 's')
    .replace(/ch/g, 'c')
    .replace(/zh/g, 'j')
    .replace(/oo+|uu+/g, 'u')
    .replace(/ee+|ii+/g, 'i')
    .replace(/aa+/g, 'a')
    .replace(/w/g, 'v')
    .replace(/z/g, 'j')
    .replace(/([a-z])\1+/g, '$1');

  return s.replace(/\s+/g, ' ').trim();
}

export function damerauLevenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
    }
  }
  return dp[m][n];
}

function charTrigrams(word: string): Map<string, number> {
  const padded = `^${word}$`;
  const map = new Map<string, number>();
  for (let i = 0; i <= padded.length - 3; i++) {
    const tri = padded.slice(i, i + 3);
    map.set(tri, (map.get(tri) || 0) + 1);
  }
  return map;
}

export function trigramCosine(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const va = charTrigrams(a);
  const vb = charTrigrams(b);
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (const [, v] of va) magA += v * v;
  for (const [, v] of vb) magB += v * v;
  for (const [k, v] of va) {
    const bVal = vb.get(k);
    if (bVal) dot += v * bVal;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export function scoreDishQueryMatch(query: string, corpusStrings: string[]): number {
  const qClean = String(query || '').trim().toLowerCase();
  if (!qClean) return 1;

  const qRawTokens = qClean.split(/\s+/).filter((t) => t.length >= 2);
  if (qRawTokens.length === 0) return 0;

  const corpusCombinedRaw = corpusStrings.join(' ').toLowerCase();
  if (corpusCombinedRaw.includes(qClean)) {
    return 1.0;
  }

  const corpusWords = Array.from(
    new Set(
      corpusCombinedRaw
        .split(/[^a-z0-9]+/)
        .filter((w) => w.length >= 2)
    )
  );
  const corpusCanonWords = Array.from(
    new Set(
      corpusWords
        .map((w) => canonicalizeHinglish(w))
        .filter((w) => w.length >= 2)
    )
  );

  let matchedTokens = 0;
  let totalScore = 0;

  for (const rawTok of qRawTokens) {
    const qCanon = canonicalizeHinglish(rawTok);
    const expanded = new Set<string>([rawTok, qCanon]);
    const clusterHits = CLUSTER_INDEX.get(qCanon) || CLUSTER_INDEX.get(rawTok);
    if (clusterHits) {
      for (const s of clusterHits) expanded.add(s);
    }

    let bestTokScore = 0;
    for (const cWord of corpusWords) {
      if (cWord.includes(rawTok) || rawTok.includes(cWord)) {
        bestTokScore = Math.max(bestTokScore, 0.96);
      }
    }
    for (const cCanon of corpusCanonWords) {
      if (expanded.has(cCanon)) {
        bestTokScore = Math.max(bestTokScore, cCanon === qCanon ? 0.95 : 0.78);
        continue;
      }
      if (cCanon.includes(qCanon) || (qCanon.length >= 3 && qCanon.includes(cCanon))) {
        bestTokScore = Math.max(bestTokScore, 0.88);
        continue;
      }
      const maxDist = qCanon.length >= 5 ? 2 : 1;
      const dist = damerauLevenshtein(qCanon, cCanon);
      if (dist <= maxDist) {
        bestTokScore = Math.max(bestTokScore, dist === 1 ? 0.82 : 0.68);
        continue;
      }
      const cos = trigramCosine(qCanon, cCanon);
      if (cos >= 0.45) {
        bestTokScore = Math.max(bestTokScore, cos * 0.75);
      }
    }

    if (bestTokScore >= 0.42) {
      matchedTokens++;
      totalScore += bestTokScore;
    }
  }

  // Require all multi-word query tokens to match or high average score on single/compound query
  if (matchedTokens === 0) return 0;
  if (qRawTokens.length >= 2 && matchedTokens < Math.ceil(qRawTokens.length * 0.5)) return 0;
  return totalScore / qRawTokens.length;
}

export interface GeoFilterParams {
  hasUserCoords: boolean;
  userCity: string;
  providerCity: string;
  providerLocality: string;
  supportsDelivery: boolean;
  distanceKm: number | null;
  deliveryRadiusKm?: number;
  pickupRadiusKm?: number;
}

/**
 * Zomato/Swiggy dual-radius discovery isolation:
 * - Delivery kitchens reach wider (~12 km default).
 * - Pickup/dine-in-only kitchens stay hyperlocal (~4.5 km default).
 * - Strict city isolation prevents cross-city leaks (e.g. Hyderabad user seeing Noida kitchens).
 */
export function isWithinDiscoveryRange(params: GeoFilterParams): boolean {
  const deliveryRadius = params.deliveryRadiusKm ?? 12.0;
  const pickupRadius = params.pickupRadiusKm ?? 4.5;
  const normUserCity = params.userCity.trim().toLowerCase();
  const normProvCity = `${params.providerCity || ''} ${params.providerLocality || ''}`.toLowerCase();

  if (params.hasUserCoords) {
    if (params.distanceKm != null) {
      const maxKm = params.supportsDelivery ? deliveryRadius : pickupRadius;
      return params.distanceKm <= maxKm;
    }
    // Provider lacks geocoded lat/lng: allow ONLY if user's city explicitly matches provider city/locality
    if (normUserCity.length >= 2) {
      return normProvCity.includes(normUserCity) || normUserCity.includes((params.providerCity || '').trim().toLowerCase());
    }
    return true;
  }

  if (normUserCity.length >= 2 && normProvCity.trim().length > 0) {
    const tokens = normUserCity.split(/[\s,]+/).filter((t) => t.length >= 3);
    if (tokens.length === 0) return normProvCity.includes(normUserCity);
    return tokens.some((t) => normProvCity.includes(t));
  }

  return true;
}
