// Home page parser -> data/profile.json
import { page, clean, linksIn, resolveHref, canonicalPath, isAssetUrl } from "./lib.ts";

export interface HomeData {
  profile: {
    name: string;
    title: string;
    department: string;
    institute: string;
    address: string;
    office: string;
    phone: string;
    email: string; // plain in the DB; the public site obfuscates it
    emailRaw: string; // original obfuscated text from the old page
    introText: string;
    labName: string;
    labUrl: string;
    portraitLegacyPath: string;
    logoLegacyPath: string;
    newsLastUpdatedRaw: string;
  };
  researchAreas: { seedKey: string; title: string; order: number }[];
  externalProfiles: { seedKey: string; label: string; url: string; kind: string; order: number; legacyPath?: string }[];
  education: { seedKey: string; degree: string; institution: string; institutionUrl: string | null; location: string; links: { text: string; url: string }[]; yearsText: string; startYear: number | null; endYear: number | null; order: number }[];
  experience: { seedKey: string; role: string; organisation: string; organisationUrl: string | null; location: string; periodText: string; order: number }[];
}

const KIND: [RegExp, string][] = [
  [/dblp/i, "DBLP"],
  [/scholar\.google/i, "GOOGLE_SCHOLAR"],
  [/scopus/i, "SCOPUS"],
  [/irins/i, "IRINS"],
  [/marslab/i, "LAB"],
  [/tinyurl|youtu/i, "VIDEO"],
  [/\.pdf$/i, "CV"],
];

export function parseHome(): HomeData {
  const pg = page("");
  const { $ } = pg;
  const base = pg.url;

  // Header block
  const firstTable = $("table").first();
  const nameBlock = firstTable.find("td").eq(1);
  const lines = nameBlock.text().split("\n").map(clean).filter(Boolean);
  const name = clean($("h2").first().text());
  const title = lines.find((l) => /professor/i.test(l)) ?? "";
  const department = lines.find((l) => /department/i.test(l)) ?? "";
  const institute = lines.find((l) => /institute of technology/i.test(l)) ?? "";
  const address = lines.find((l) => /guwahati\s*-/i.test(l)) ?? "";

  const contactText = clean(firstTable.find("td").eq(2).text());
  const office = clean((contactText.match(/Office:\s*(.*?)\s*Phone:/i) || [])[1]);
  const phone = clean((contactText.match(/Phone:\s*(.*?)\s*Email:/i) || [])[1]);
  const emailRaw = clean((contactText.match(/Email:\s*(.*)$/i) || [])[1]);
  const email = emailRaw.replace(/\s*\[AT\]\s*/i, "@").replace(/\s*\[DOT\]\s*/gi, ".").replace(/\s+/g, "");

  const imgs = firstTable.find("img").map((_, i) => $(i).attr("src") ?? "").get();
  const portrait = imgs.find((s) => /John_/i.test(s)) ?? "";
  const logo = imgs.find((s) => /logo/i.test(s)) ?? "";

  // Intro paragraph + research areas
  const introBox = $("font[size='4']").filter((_, e) => /works in the domain/i.test($(e).text())).first();
  const introText = clean(introBox.clone().children("ul, ul *").remove().end().text()).replace(/\s+/g, " ");
  const areas = introBox.find("ul > li").map((_, li) => clean($(li).text())).get();

  const labLink = introBox.find("a").filter((_, a) => /marslab/i.test($(a).attr("href") ?? "")).first();
  const labUrl = resolveHref(labLink.attr("href"), base) ?? "";

  // External profiles: the CV/profile strip + nav "MARS Lab Video" + lab link
  const stripLinks = $("table").eq(2).find("a[href]").toArray();
  const externalProfiles: HomeData["externalProfiles"] = [];
  const seen = new Set<string>();
  const add = (label: string, url: string) => {
    if (!url || seen.has(url)) return;
    seen.add(url);
    const kind = KIND.find(([re]) => re.test(url))?.[1] ?? "OTHER";
    externalProfiles.push({
      seedKey: `profile-link-${kind.toLowerCase()}-${externalProfiles.length + 1}`,
      label,
      url,
      kind,
      order: externalProfiles.length + 1,
      legacyPath: isAssetUrl(url) ? canonicalPath(url) : undefined,
    });
  };
  for (const a of stripLinks) {
    const url = resolveHref($(a).attr("href"), base);
    if (url) add(clean($(a).text()), url);
  }
  add("MARS Lab", labUrl);
  const video = linksIn($, $("body"), base).find((l) => /MARS Lab Video/i.test(l.text));
  if (video) add("MARS Lab Video", video.url);

  // Education + Experience tables: two <table border=1> blocks in order
  const bordered = $("table[border='1']").toArray();
  const education: HomeData["education"] = [];
  $(bordered[0]).find("tr").each((i, tr) => {
    const td = $(tr).children("td");
    const instLink = td.eq(1).find("a").first();
    const instName = clean(instLink.text() || td.eq(1).text());
    const location = clean(td.eq(1).text().replace(instName, "")).replace(/^,\s*/, "");
    const yearsText = clean(td.eq(2).text());
    const ym = yearsText.match(/(\d{4})\D+(\d{4})/);
    education.push({
      seedKey: `edu-${i + 1}`,
      degree: clean(td.eq(0).text()),
      institution: instName,
      institutionUrl: resolveHref(instLink.attr("href"), base),
      location,
      links: linksIn($, td.eq(1), base),
      yearsText,
      startYear: ym ? Number(ym[1]) : null,
      endYear: ym ? Number(ym[2]) : null,
      order: i + 1,
    });
  });

  const experience: HomeData["experience"] = [];
  $(bordered[1]).find("tr").each((i, tr) => {
    const td = $(tr).children("td");
    const cell = td.eq(0);
    const a = cell.find("a").first();
    const full = clean(cell.text());
    const role = clean((full.match(/^([^,]+?),/) || [])[1] ?? full);
    experience.push({
      seedKey: `exp-${i + 1}`,
      role,
      organisation: full.slice(role.length).replace(/^,\s*/, "").replace(/\.$/, ""),
      organisationUrl: resolveHref(a.attr("href"), base),
      location: "",
      periodText: clean(td.eq(1).text()),
      order: i + 1,
    });
  });

  return {
    profile: {
      name,
      title,
      department,
      institute,
      address,
      office,
      phone,
      email,
      emailRaw,
      introText,
      labName: "MARS Lab (Multicore ARchitecture and Systems)",
      labUrl,
      portraitLegacyPath: portrait,
      logoLegacyPath: logo,
      newsLastUpdatedRaw: clean($("font[color='brown']").first().text()),
    },
    researchAreas: areas.map((title, i) => ({ seedKey: `area-${i + 1}`, title, order: i + 1 })),
    externalProfiles,
    education,
    experience,
  };
}
