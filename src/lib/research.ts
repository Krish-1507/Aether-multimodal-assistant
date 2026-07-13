// Real web scraping + multi-source deep research engine.
// All operations use only public HTTP endpoints and a from-scratch HTML parser,
// so grounding works without any API key.

const UA =
  "Mozilla/5.0 (compatible; AetherAgent/1.0; +https://github.com/aether/agent)";

export type SearchResult = {
  title: string;
  url: string;
  snippet: string;
};

export type ScrapedPage = {
  url: string;
  title: string;
  text: string;
  wordCount: number;
};

// ---- HTML utilities (no external deps) ----

function stripTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
    .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|h[1-6]|li|br|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTitle(html: string): string {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (m) return stripTags(m[1]).slice(0, 160);
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return stripTags(h1[1]).slice(0, 160);
  return "";
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ");
}

// ---- Web search (DuckDuckGo HTML, keyless) ----

export async function webSearch(query: string, count = 6): Promise<SearchResult[]> {
  const q = encodeURIComponent(query);
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${q}`, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return [];
    const html = await res.text();
    const results: SearchResult[] = [];
    // DDG result blocks
    const blockRe =
      /<a[^>]+class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?<a[^>]+class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
    let m: RegExpExecArray | null;
    while ((m = blockRe.exec(html)) !== null && results.length < count) {
      let url = decodeHtmlEntities(m[1]);
      const ddgRedirect = url.match(/uddg=([^&]+)/);
      if (ddgRedirect) url = decodeURIComponent(ddgRedirect[1]);
      const title = stripTags(m[2]);
      const snippet = stripTags(m[3]);
      if (url && title) results.push({ title, url, snippet });
    }
    // Fallback: looser snippet parse
    if (results.length === 0) {
      const snipRe = /class="result__snippet"[^>]*>([\s\S]*?)<\/a>/g;
      const linkRe = /class="result__a"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g;
      const links: { url: string; title: string }[] = [];
      while ((m = linkRe.exec(html)) !== null && links.length < count) {
        let url = decodeHtmlEntities(m[1]);
        const r = url.match(/uddg=([^&]+)/);
        if (r) url = decodeURIComponent(r[1]);
        links.push({ url, title: stripTags(m[2]) });
      }
      const snips: string[] = [];
      while ((m = snipRe.exec(html)) !== null && snips.length < count) snips.push(stripTags(m[1]));
      for (let i = 0; i < links.length; i++) {
        results.push({ ...links[i], snippet: snips[i] ?? "" });
      }
    }
    return results;
  } catch {
    return [];
  }
}

// ---- Page scraping ----

export async function scrapePage(url: string, maxChars = 6000): Promise<ScrapedPage> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
      signal: AbortSignal.timeout(14000),
      redirect: "follow",
    });
    if (!res.ok) {
      return { url, title: "", text: `Failed to fetch (HTTP ${res.status}).`, wordCount: 0 };
    }
    const html = await res.text();
    const title = extractTitle(html);
    const text = stripTags(html).slice(0, maxChars);
    return { url, title, text, wordCount: text.split(/\s+/).length };
  } catch (e) {
    return {
      url,
      title: "",
      text: `Could not fetch page: ${(e as Error).message}`,
      wordCount: 0,
    };
  }
}

// ---- Deep research: search → scrape top sources → synthesize a briefing ----

export type ResearchBrief = {
  query: string;
  sources: SearchResult[];
  briefing: string;
};

export async function deepResearch(query: string, sourceCount = 4): Promise<ResearchBrief> {
  const sources = await webSearch(query, 8);
  const top = sources.slice(0, sourceCount);

  const pages = await Promise.allSettled(top.map((s) => scrapePage(s.url, 3500)));
  const gathered: { url: string; title: string; text: string }[] = [];
  pages.forEach((p, i) => {
    if (p.status === "fulfilled" && p.value.wordCount > 30) {
      gathered.push({ url: top[i].url, title: p.value.title || top[i].title, text: p.value.text });
    }
  });

  // Build a compact, source-attributed briefing the model can ground on.
  const lines: string[] = [];
  lines.push(`DEEP RESEARCH — Query: "${query}"`);
  lines.push(`Reviewed ${gathered.length} primary source(s).`);
  lines.push("");
  gathered.forEach((g, idx) => {
    lines.push(`[Source ${idx + 1}] ${g.title}`);
    lines.push(`URL: ${g.url}`);
    lines.push(g.text.slice(0, 1400));
    lines.push("");
  });
  if (gathered.length === 0 && top.length) {
    lines.push("No full pages could be scraped. Using search snippets:");
    top.forEach((s, idx) => {
      lines.push(`[${idx + 1}] ${s.title}\nURL: ${s.url}\n${s.snippet}\n`);
    });
  }
  if (top.length === 0) {
    lines.push("No search results found for this query.");
  }

  return { query, sources: top, briefing: lines.join("\n").slice(0, 12000) };
}

// Format search results for display/tool context.
export function formatSearchResults(results: SearchResult[]): string {
  if (!results.length) return "No results found.";
  return results
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.snippet}`)
    .join("\n\n");
}
