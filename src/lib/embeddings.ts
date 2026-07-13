// Deterministic local embeddings via the feature-hashing (hashing) trick.
//
// No external API or key required, so semantic memory always works. Tokens
// (unigrams + bigrams) are hashed into a fixed-dimensional vector with signed
// accumulation, then L2-normalized so cosine similarity is meaningful.

export const EMBED_DIM = 512;

// cyrb53 — fast, well-distributed 53-bit string hash.
function cyrb53(str: string, seed = 0): number {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507);
  h1 ^= Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507);
  h2 ^= Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

const STOP = new Set([
  "the", "a", "an", "and", "or", "but", "is", "are", "was", "were", "be", "been",
  "to", "of", "in", "on", "for", "with", "as", "at", "by", "it", "this", "that",
  "i", "you", "we", "they", "he", "she", "my", "your", "do", "does", "did", "so",
  "can", "could", "would", "should", "will", "just", "have", "has", "had", "not",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP.has(t));
}

export function embed(text: string): number[] {
  const vec = new Array<number>(EMBED_DIM).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vec;

  const add = (token: string, weight: number) => {
    const idx = cyrb53(token, 1) % EMBED_DIM;
    const sign = cyrb53(token, 2) % 2 === 0 ? 1 : -1;
    vec[idx] += sign * weight;
  };

  for (const t of tokens) add(t, 1.0);

  // Bigrams capture short-range structure / common phrases.
  for (let i = 0; i < tokens.length - 1; i++) {
    add(`${tokens[i]}_${tokens[i + 1]}`, 0.7);
  }

  // L2 normalize.
  let norm = 0;
  for (const v of vec) norm += v * v;
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i++) vec[i] /= norm;
  }
  return vec;
}

// Pure in-process cosine similarity (used for small ad-hoc comparisons).
export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot; // both vectors are pre-normalized
}
