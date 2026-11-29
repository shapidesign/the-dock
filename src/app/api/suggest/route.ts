import { NextRequest, NextResponse } from "next/server";
import type { CreatorSuggestion } from "@/lib/types";

interface WikidataSearchItem {
  id: string;
  label?: string;
  description?: string;
  concepturi?: string;
  url?: string;
}

interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
}

/**
 * Live autocomplete for Designers / Artists / Creators / Studios (Wikidata + Wikipedia)
 * and Books (OpenLibrary), requiring zero paid API keys.
 */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") || "").trim();
  const mode = req.nextUrl.searchParams.get("mode") || "creator";

  if (q.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }

  try {
    if (mode === "book") {
      const olRes = await fetch(
        `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6`,
        { next: { revalidate: 3600 } }
      );
      if (!olRes.ok) return NextResponse.json({ suggestions: [] });
      const data = (await olRes.json()) as { docs?: OpenLibraryDoc[] };
      const suggestions: CreatorSuggestion[] = (data.docs || [])
        .filter((d) => d.title)
        .slice(0, 6)
        .map((doc, idx) => ({
          id: doc.key || `book-${idx}`,
          name: doc.title || q,
          role: doc.author_name?.[0] || "Unknown Author",
          description: doc.first_publish_year
            ? `Published ${doc.first_publish_year}`
            : undefined,
          avatarUrl: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
            : undefined,
          externalUrl: doc.key ? `https://openlibrary.org${doc.key}` : undefined,
          year: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
          isbn: doc.isbn?.[0],
          source: "openlibrary",
        }));

      return NextResponse.json({ suggestions });
    }

    // Creator / Artist / Designer / Architect lookup via Wikidata Entity Search (auto Hebrew/English)
    const isHebrew = /[\u0590-\u05FF]/.test(q);
    const wdLang = isHebrew ? "he" : "en";
    const wdUrl = `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(
      q
    )}&language=${wdLang}&uselang=${wdLang}&limit=8&format=json&origin=*`;
    const wdRes = await fetch(wdUrl, {
      headers: { "User-Agent": "TheDockInspirationApp/1.0" },
      next: { revalidate: 3600 },
    });

    if (!wdRes.ok) return NextResponse.json({ suggestions: [] });
    const wdJson = (await wdRes.json()) as { search?: WikidataSearchItem[] };

    const creativeKeywords =
      /design|architect|artist|photograph|painter|sculptor|illustrator|typograph|director|studio|author|writer|musician|composer|creator|fashion|filmmaker|agency|collective|מעצב|אדריכל|אמן|צלם|צייר|פסל|מאייר|טיפוגרף|במאי|סטודיו|סופר|משורר|מוזיקאי|מלחין|יוצר/i;

    const rawItems = wdJson.search || [];
    const prioritized = [
      ...rawItems.filter((item) => creativeKeywords.test(item.description || "")),
      ...rawItems.filter((item) => !creativeKeywords.test(item.description || "")),
    ].slice(0, 6);

    const suggestions: CreatorSuggestion[] = prioritized.map((item) => ({
      id: item.id,
      name: item.label || q,
      role: item.description
        ? item.description.charAt(0).toUpperCase() + item.description.slice(1)
        : "Creator / Reference",
      description: item.description,
      wikidataId: item.id,
      externalUrl: item.url
        ? item.url.startsWith("//")
          ? `https:${item.url}`
          : item.url
        : `https://www.wikidata.org/wiki/${item.id}`,
      source: "wikidata",
    }));

    return NextResponse.json({ suggestions });
  } catch {
    return NextResponse.json({ suggestions: [] });
  }
}
