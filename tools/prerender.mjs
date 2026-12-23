/* Writes the brands, campaigns and releases from app.js into index.html as plain
   HTML and structured data, for crawlers that do not run JavaScript. app.js
   replaces the lists on load. Run after editing the data in app.js, or to move
   the site to another address:

     node tools/prerender.mjs [https://new-domain.com/]                          */

import { readFileSync, writeFileSync } from "node:fs";

const at = (f) => new URL(`../${f}`, import.meta.url);
const app = readFileSync(at("app.js"), "utf8");
let html = readFileSync(at("index.html"), "utf8");

const data = (name) => {
  const m = app.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\n\\]);`));
  if (!m) throw new Error(`${name} not found in app.js`);
  return new Function(`return ${m[1]}`)();
};
const CAMPAIGNS = data("CAMPAIGNS");
const RELEASES = data("RELEASES");
const BRANDS = data("BRANDS");

const oldSite = html.match(/<link rel="canonical" href="([^"]+)"/)[1];
const site = process.argv[2] ? new URL(process.argv[2]).href.replace(/\/?$/, "/") : oldSite;
html = html.replaceAll(oldSite, site);

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
const yt = (id) => `https://www.youtube.com/watch?v=${id}`;

function fill(key, body) {
  const re = new RegExp(`(<!-- pre:${key} -->)[\\s\\S]*?(<!-- /pre:${key} -->)`);
  if (!re.test(html)) throw new Error(`marker pre:${key} missing`);
  html = html.replace(re, (_, a, b) => `${a}\n${body}\n${b}`);
}

fill("brands", BRANDS.map(([n]) => `<li><span class="wall-type">${esc(n)}</span></li>`).join("\n"));

fill("campaigns", "<ul>\n" + CAMPAIGNS.map((c) =>
  `<li>${esc(c.brand)}: ${esc(c.tag)}. ` +
  c.films.map((f) => `<a href="${yt(f.id)}">${esc(f.t)}</a>`).join(", ") + "</li>").join("\n") + "\n</ul>");

fill("releases", RELEASES.map((r) =>
  `<li class="rec-row"><a href="${yt(r.id)}">${esc(r.title)}</a> <span class="rec-sub">${esc(r.sub)}</span> ${esc(r.note)}</li>`).join("\n"));

const me = { "@id": `${site}#jishan` };
const press = "https://www.bollywoodhungama.com/news/features/exclusive-music-composer-pop-kaun-jishan-ali-thobani-reveals-first-break-bollywood-surprise-farhad-samji/";

const graph = [
  {
    "@type": "WebSite", "@id": `${site}#website`, url: site,
    name: "Jishan Ali Thobani", inLanguage: "en", about: me,
  },
  {
    "@type": "ProfilePage", "@id": `${site}#page`, url: site,
    name: "Jishan Ali Thobani | Singer & Music Director",
    isPartOf: { "@id": `${site}#website` }, mainEntity: me,
  },
  {
    "@type": "Person", ...me,
    name: "Jishan Ali Thobani", alternateName: "जिशान अली थोबानी", url: site,
    image: `${site}assets/jishan.jpg`,
    jobTitle: ["Singer", "Music Director", "Composer"],
    description: "Singer, music director and composer based in Mumbai, India, available worldwide. 250+ projects across 100+ brands, devotional music and anthems sung in 12+ languages, and composer and lyricist of a song in the Disney+ Hotstar series Pop Kaun?.",
    email: "jishanalithobani@gmail.com",
    address: { "@type": "PostalAddress", addressLocality: "Mumbai", addressCountry: "IN" },
    sameAs: [
      "https://www.instagram.com/jishanalithobani",
      "https://www.youtube.com/@jishanalithobani",
      "https://www.facebook.com/jishanalithobani/",
    ],
    subjectOf: {
      "@type": "NewsArticle", url: press, datePublished: "2023-04-10",
      headline: "Music Composer of Pop Kaun Jishan Ali Thobani reveals how his first break in Bollywood was a ‘surprise’ from Farhad Samji",
      publisher: { "@type": "Organization", name: "Bollywood Hungama" },
    },
  },
  {
    "@type": "MusicComposition", name: "Saiyan More Ban Gaye Hain Bhaiyya More",
    composer: me, lyricist: me,
    isPartOf: {
      "@type": "TVSeries", name: "Pop Kaun?", startDate: "2023-03-17",
      director: { "@type": "Person", name: "Farhad Samji" },
    },
  },
  ...RELEASES.map((r) => ({
    "@type": "MusicRecording", name: r.title, byArtist: me,
    url: yt(r.id), image: r.thumb, description: r.note,
  })),
  ...CAMPAIGNS.flatMap((c) => c.films.map((f) => ({
    "@type": "CreativeWork", name: `${c.brand}: ${f.t}`, description: c.tag,
    url: yt(f.id), contributor: me,
  }))),
];

fill("ld", `<script type="application/ld+json">\n${
  JSON.stringify({ "@context": "https://schema.org", "@graph": graph }, null, 1).replace(/</g, "\\u003c")
}\n</script>`);

writeFileSync(at("index.html"), html);
writeFileSync(at("sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${site}</loc></url>\n</urlset>\n`);
writeFileSync(at("robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
console.log(`${BRANDS.length} brands, ${CAMPAIGNS.length} campaigns, ${RELEASES.length} releases -> ${site}`);
