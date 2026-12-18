import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
const root=process.cwd();
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()&&e.name!==".git"?walk(p):p.endsWith(".html")?[p]:[]})}
const pages=walk(root).map(p=>path.relative(root,p).replaceAll("\\","/"));
assert(pages.length>=25,"Missing expected separate pages");
let verified=0;
for(const page of pages){
const h=fs.readFileSync(page,"utf8");
if(page!=="404.html"&&!page.startsWith("editor/")&&!page.startsWith("studio/")){assert(h.includes('<main id="main-content"'),"Missing content: "+page);assert(h.includes("<h1"),"Missing headline: "+page)}
if(page.startsWith("article/")){assert(h.includes("Sources & further reading"),"Missing sources: "+page);assert(h.includes("Editorial sample.")||h.includes("PUBLISHED"),"Article lacks disclosure: "+page)}
for(const [,href] of h.matchAll(/\b(?:href|src)="([^"]+)"/g)){
if(!href||href.startsWith("#")||href.startsWith("/Civora-News/")||/^(https?:|data:|mailto:|tel:)/i.test(href))continue;
const local=href.split(/[?#]/)[0];if(!local)continue;
const target=local.startsWith("/")?path.resolve(root,local.slice(1)+(local.endsWith("/")?"index.html":"")):path.resolve(path.dirname(path.join(root,page)),local+(local.endsWith("/")?"index.html":""));
assert(fs.existsSync(target),"Missing internal asset or page: "+page+" → "+href);verified++;
}}
assert(fs.existsSync("content/articles.json"),"Missing article library");
console.log("PASS "+pages.length+" HTML pages, "+verified+" internal links/assets.");

const home=fs.readFileSync("index.html","utf8");
assert(home.includes('class="flip-grid"'),"Cover-card homepage missing");
// A current edition needs working controls on every card. An archived-only
// edition intentionally has no cards; require both archive links instead.
function verifyCoverCollection(html){
 const cards=[...html.matchAll(/<article\b[^>]*\bdata-flip-card(?=\s|>)[^>]*>[\s\S]*?<\/article>/g)];
 if(cards.length){
  for(const [card] of cards){
   assert(card.includes("data-flip-trigger")&&card.includes("data-flip-close")&&card.includes("Read full article"),"Missing mobile preview controls");
  }
  assert(!html.includes('class="archive-empty-link"'),"Current covers must not show empty-edition fallback");
 }else{
  assert(html.includes('class="archive-empty-link"'),"Homepage must show current covers or archival navigation");
  assert(html.includes('href="./archive/"')&&html.includes('href="./deep-archive/"'),"Empty edition must link to both archive shelves");
 }
}
verifyCoverCollection(home);

// Regression coverage for both states, including a genuinely broken card.
const activeFixture='<article data-flip-card><a data-flip-trigger>Preview</a><a>Read full article</a><button data-flip-close>Close</button></article>';
const emptyFixture='<div class="archive-empty-link"><a href="./archive/">Archive</a><a href="./deep-archive/">Deep Archive</a></div>';
verifyCoverCollection(activeFixture);
verifyCoverCollection(emptyFixture);
assert.throws(()=>verifyCoverCollection(activeFixture.replace("data-flip-close","")),/Missing mobile preview controls/);
assert.throws(()=>verifyCoverCollection(activeFixture+activeFixture.replace("data-flip-close","")),/Missing mobile preview controls/);
assert.throws(()=>verifyCoverCollection(emptyFixture.replace('href="./deep-archive/"',"")),/Empty edition must link/);
assert.throws(()=>verifyCoverCollection(""),/Homepage must show/);
console.log("PASS current and archived-only homepage preview controls.");

const notFound=fs.readFileSync("404.html","utf8");
assert(notFound.includes('href="/"'),"404 must link to custom-domain homepage");
assert(notFound.includes('href="/search/"'),"404 should offer archive search");
assert(!notFound.includes("/Civora-News/"),"404 still uses old project route");
