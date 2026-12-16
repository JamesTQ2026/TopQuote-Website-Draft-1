// Generates vercel.json, sitemap.xml and robots.txt for the TopQuote static site.
// Run from the repo root:  node tools/build-url-layer.js   (idempotent, re-run after every re-export)
//
// Why: the Claude Design export names pages "About Us.dc.html" etc, but Google has the old
// WordPress URLs indexed (/about/, /life-insurance/, /blog/<category>/<slug>/). This script
// makes every page answer on its clean URL and 301s the old URLs that moved.
//
// "/" is rewritten to Home Page.dc.html, and /Home Page.dc.html is 301'd to "/" so the homepage
// has one address. That redirect would LOOP if index.html (the export's JS bounce page to
// "Home Page.dc.html") were present, because "/" would then serve index.html instead of the
// rewrite. So this script refuses to run while index.html exists: delete it after each re-export.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const ORIGIN = 'https://www.top-quote.co.uk';

if (fs.existsSync(path.join(ROOT, 'index.html'))) {
  throw new Error('index.html exists (the Claude Design bounce page). With the /Home Page.dc.html -> / redirect ' +
    'it would make the homepage loop forever. Delete it first:  git rm index.html');
}

// clean URL  ->  file in the repo root
const PAGES = {
  '/about': 'About Us.dc.html',
  '/blog': 'Blog.dc.html',
  '/careers': 'Careers.dc.html',
  '/consumer-duty': 'Consumer Duty.dc.html',
  '/contact': 'Contact.dc.html',
  '/life-insurance-macclesfield': 'Contact Macclesfield.dc.html',
  '/critical-illness': 'Critical Illness.dc.html',
  '/family-life-insurance': 'Family Life Insurance.dc.html',
  '/find-us': 'Find Us.dc.html',
  '/get-a-quote': 'Get a Quote.dc.html',
  '/income-protection': 'Income Protection.dc.html',
  '/life-insurance': 'Life Insurance.dc.html',
  '/life-insurance-after-divorce': 'Life Insurance After Divorce.dc.html',
  '/life-insurance-when-pregnant': 'Life Insurance When Pregnant.dc.html',
  '/life-insurance-for-dads': 'Life Insurance for Dads.dc.html',
  '/life-insurance-for-mums': 'Life Insurance for Mums.dc.html',
  '/life-insurance-for-parents': 'Life Insurance for Parents.dc.html',
  '/reconnect': 'Reconnect.dc.html',
  '/accessibility-statement': 'Accessibility Statement.html',
  '/complaints': 'Complaints.html',
  '/cookie-policy': 'Cookie Policy.html',
  '/privacy-notice': 'Privacy Notice.html',
  '/terms-of-use': 'Terms of Use.html',
  '/kids-pass': 'kids-pass.html',
};

// Location pages folded into two (15 Dec 2026, James, option 2): the 8 town pages were 94-95% the same
// text, so Google indexed none of them. Manchester and Macclesfield stay; Greater Manchester towns go to
// Manchester, Cheshire towns to Macclesfield. Same day, James: keep only Macclesfield (the real office),
// so Manchester goes there too. The page files stay in the repo for a later local rewrite.
const RETIRED_LOCATIONS = {
  '/life-insurance-manchester': ['Contact Manchester.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-altrincham': ['Contact Altrincham.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-salford': ['Contact Salford.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-stockport': ['Contact Stockport.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-cheshire-east': ['Contact Cheshire East.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-knutsford': ['Contact Knutsford.dc.html', '/life-insurance-macclesfield'],
  '/life-insurance-wilmslow': ['Contact Wilmslow.dc.html', '/life-insurance-macclesfield'],
};

// old WordPress URL -> clean URL, for pages whose slug changed or no longer exist
const MOVED = {
  '/home': '/',
  '/home-page': '/',
  '/home-2': '/',
  '/about-us': '/about',
  '/contact-us': '/contact',
  '/locational-page': '/find-us',
  '/topquote-privacy-policy': '/privacy-notice',
  '/privacy-policy': '/privacy-notice',
  '/privacy': '/privacy-notice',
  '/critical-illness-cover': '/critical-illness',
  '/life-insurance-parents': '/life-insurance-for-parents',
  '/life-insurance-mums': '/life-insurance-for-mums',
  '/life-insurance-dads': '/life-insurance-for-dads',
  '/life-insurance-pregnant': '/life-insurance-when-pregnant',
  '/life-insurance-divorce': '/life-insurance-after-divorce',
  '/heart-attack-critical-illness-cover': '/critical-illness',
  '/life-insurance-medical-conditions': '/life-insurance',
  '/over-50s-life-insurance': '/life-insurance',
  '/relevant-life-insurance': '/life-insurance',
  '/update-your-details': '/reconnect',
  '/home-insurance': '/',
  '/kids-pass-terms-and-conditions': '/kids-pass',
  '/referral-form': '/contact',
  '/contact-altrincham': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-cheshire-east': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-knutsford': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-macclesfield': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-manchester': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-salford': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-stockport': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  '/contact-wilmslow': '/life-insurance-macclesfield',   // renamed 9 Nov 2026 (targets 'life insurance <town>')
  // Search Console export 17 Nov 2026: old addresses still shown in Google that 404'd
  '/trust-faq': '/blog-is-life-insurance-part-of-your-estate',
  '/privacy-policies': '/privacy-notice',
  '/graduate-sales-executive': '/careers',
  '/graduate-sales-executive-2': '/careers',
  '/life-insurance-macclesfield-local-fca-advisers': '/life-insurance-macclesfield',
  '/life-insurance/life-insurance-when-pregnant': '/life-insurance-when-pregnant',
};

// Older-generation URLs Google may still know (found via the Internet Archive, 25 Sep 2026).
// 2016 WordPress put posts at the root or under /charity/ and /donations/, and the
// 2009-2014 site used .html pages. Specific entries first; the :path* catch-alls last.
// Deliberately NOT redirected (a 404 is correct): /test, /esigndocuments,
// /forwardable-message-page, /get-a-quote-claude-test-test (test/utility pages).
const LEGACY = {
  // 2016 posts that still exist
  '/a-life-of-worry-2': '/blog-a-life-of-worry',
  '/acceptance': '/blog-acceptance',
  '/anger': '/blog-anger',
  '/bargaining-stage-of-grief': '/blog-bargaining-stage-of-grief',
  '/denial': '/blog-denial',
  '/depression': '/blog-depression',
  '/do-you-think-you-overthink': '/blog-do-you-think-you-overthink',
  '/expecting-expectations': '/blog-expecting-expectations',
  '/family-always-comes-first': '/blog-family-always-comes-first',
  '/holidays-are-coming': '/blog-holidays-are-coming',
  '/janes-experience-unexpected-death': '/blog-janes-experience-unexpected-death',
  '/mindfulness-mumbo-jumbo': '/blog-mindfulness-mumbo-jumbo',
  '/self-esteem': '/blog-self-esteem',
  '/six-weeks-of-sun-sea-sand-or-stress': '/blog-six-weeks-of-sun-sea-sand-or-stress',
  '/stress': '/blog-stress',
  '/this-doesnt-happen-to-me': '/blog-this-doesnt-happen-to-me',
  '/charity/2015-christmas-toy-drop': '/blog-2015-christmas-toy-drop',
  '/charity/charity-update': '/blog-charity-update',
  '/charity/charity-video': '/blog-charity-video',
  '/charity/easter-2016': '/blog-easter-2016',
  '/charity/francis-house-childrens-hospice': '/blog-francis-house-childrens-hospice',
  '/charity/marathon-des-sables-2012': '/blog-marathon-des-sables-2012',
  '/charity/toy-drop': '/blog-toy-drop',
  '/charity/wood-street-mission': '/blog-wood-street-mission',
  '/donations/francis-house-childrens-hospice': '/blog-francis-house-childrens-hospice',
  '/donations/francis-house-childrens-hospice-2': '/blog-francis-house-childrens-hospice',
  '/donations/wood-st-mission': '/blog-wood-street-mission',
  '/to-blog-or-not-to-blog-that-is-the-question': '/blog',
  // older site sections / pages -> nearest current page
  '/news': '/blog',
  '/charity': '/blog',
  '/awards': '/about',
  '/life-assurance': '/life-insurance',
  '/services/life-assurance': '/life-insurance',
  '/services/critical-illness': '/critical-illness',
  '/services/income-insurance': '/income-protection',
  '/services/home-insurance': '/',
  '/terms-and-conditions': '/terms-of-use',
  '/terms-conditions': '/terms-of-use',
  '/wp/cookie-policy': '/cookie-policy',
  '/sitemap': '/',
  '/useful-links': '/',
  '/skyman': '/',
  '/enquiry/1': '/contact',
  '/enquiry/5': '/contact',
  '/Referral-scheme/1.html': '/contact',
  // 2009-2011 .html site
  '/index.html': '/',
  '/home.html': '/',
  '/building.html': '/',
  '/notice.html': '/',
  '/products.html': '/',
  '/careers.html': '/careers',
  '/contact.html': '/contact',
  '/quote.html': '/get-a-quote',
  '/life.html': '/life-insurance',
  '/lifeAssurance.html': '/life-insurance',
  '/level.html': '/life-insurance',
  '/decreasing.html': '/blog-decreasing-term-vs-level-term-life-insurance-what-is-the-difference',
  '/decreasingFaq.html': '/blog-decreasing-term-vs-level-term-life-insurance-what-is-the-difference',
  '/decreasingMore.html': '/blog-decreasing-term-vs-level-term-life-insurance-what-is-the-difference',
  '/mortgage.html': '/life-insurance',
  // catch-alls for the rest of those old sections (must stay last)
  '/award/:path*': '/about',
  '/charity/:path*': '/blog',
  '/donations/:path*': '/blog',
};

const enc = (f) => '/' + encodeURIComponent(f).replace(/%2F/g, '/');

for (const f of Object.values(PAGES)) {
  if (!fs.existsSync(path.join(ROOT, f))) throw new Error('Missing page file: ' + f);
}

const blogSlugs = fs.readdirSync(ROOT)
  .filter((f) => /^blog-.+\.html$/.test(f))
  .map((f) => f.replace(/^blog-/, '').replace(/\.html$/, ''))
  .sort();

// posts awaiting Openwork approval (tools/pending-approval.txt): kept off the live site
const pending = new Set(
  (fs.existsSync(path.join(__dirname, 'pending-approval.txt')) ? fs.readFileSync(path.join(__dirname, 'pending-approval.txt'), 'utf8') : '')
    .split(/\r?\n/).map((l) => l.replace(/#.*/, '').trim()).filter(Boolean));
for (const s of pending) if (!blogSlugs.includes(s)) throw new Error('pending-approval.txt lists a post that does not exist: ' + s);

// posts whose own date has not arrived yet: held back exactly like an unapproved one, so
// writing a post ahead of time cannot put it live early. The date the post displays is the
// only thing that decides this. Blog.dc.html gates its cards on the same test, in the browser.
const MONTH = 'January February March April May June July August September October November December'.split(' ');
// A post goes live at 7am UK time on its date (James, 3 Dec 2026: every post at the same time of day);
// .github/workflows/daily-release.yml runs just after 7am. TQ_TODAY=YYYY-MM-DD builds the site as it
// will look at midday that day (testing a release). Never set on a real build.
const nowMs = process.env.TQ_TODAY ? Date.parse(process.env.TQ_TODAY + 'T12:00:00Z') : Date.now();
if (isNaN(nowMs)) throw new Error('TQ_TODAY must be YYYY-MM-DD');
const ukHour = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', hour: 'numeric', hourCycle: 'h23' });
const releaseMs = (y, mo, d) => { const g = Date.UTC(y, mo, d, 7); return g - (Number(ukHour.format(new Date(g))) - 7) * 3600e3; };
const scheduled = new Set();
for (const slug of blogSlugs) {
  if (pending.has(slug)) continue;
  const m = fs.readFileSync(path.join(ROOT, `blog-${slug}.html`), 'utf8')
    .match(/data-lucide="calendar"[^>]*><\/i>\s*(\d{1,2}) ([A-Z][a-z]+) (\d{4})/);
  if (!m || MONTH.indexOf(m[2]) < 0) continue;
  if (releaseMs(+m[3], MONTH.indexOf(m[2]), +m[1]) > nowMs) scheduled.add(slug);
}

// the two reasons a post is not served, treated identically from here on
const held = new Set([...pending, ...scheduled]);
// Posts taken down because a newer, longer Openwork-approved guide covers the same search
// (27 Nov 2026, James: "take the worse versions down so there is no more competition").
// The file stays in the repo; every address of the old post 301s to the guide that replaced it.
const MERGED = {
  'family-life-insurance-2': '/blog-family-life-insurance',
  'life-insurance-after-divorce': '/blog-life-insurance-after-divorce-guide',
  'single-vs-joint-life-insurance': '/blog-joint-life-insurance-vs-two-single-policies-which-is-better',
  'joint-life-insurance-vs-single-a-uk-guide': '/blog-joint-life-insurance-vs-two-single-policies-which-is-better',   // merged 16 Dec 2026 (James): duplicate of the 'Which Is Better?' post
  // 8 Dec 2026 (James's merge table): keep the address Google already ranks, approved copy on it
  'how-much-life-insurance-do-i-need-a-uk-guide': '/blog-how-much-life-insurance-do-you-need',      // post 04's copy now lives there
  'how-much-life-insurance-do-i-need-uk': '/blog-how-much-life-insurance-do-you-need',              // post 48: do not publish
  'can-you-have-two-life-insurance-policies-in-the-uk': '/blog-can-you-have-more-than-one-life-insurance-policy', // post 30's copy now lives there
  'how-much-life-insurance-do-parents-really-need': '/blog-life-insurance-for-parents',             // into post 11
  'do-you-need-income-protection': '/blog-is-income-protection-insurance-worth-it',
};
// Merges that switch on by themselves the day the target post is live (approved and due),
// so the old posts keep serving until then (8 Dec 2026 merge table, rows 7 and 8).
const MERGE_WHEN_LIVE = {
  // reviewing cover: the six old review posts -> the review checklist hub (post 101)
  '8-times-you-should-review-your-life-cover': '/blog-life-insurance-review-checklist',
  'always-check-your-changes': '/blog-life-insurance-review-checklist',
  'renewing-your-life-insurance-policy-understanding-the-importance': '/blog-life-insurance-review-checklist',
  'sum-assured': '/blog-life-insurance-review-checklist',
  'the-importance-of-periodic-life-insurance-coverage-reviews-protecting-your-financial-future': '/blog-life-insurance-review-checklist',
  'why-is-it-important-to-review-life-cover': '/blog-life-insurance-review-checklist',
};
{
  const preLive = blogSlugs.filter((s) => !held.has(s) && !(s in MERGED));
  for (const [slug, to] of Object.entries(MERGE_WHEN_LIVE)) {
    if (blogSlugs.includes(slug) && !(slug in MERGED) && preLive.includes(to.replace(/^\/blog-/, ''))) MERGED[slug] = to;
  }
}
const liveSlugs = blogSlugs.filter((s) => !held.has(s) && !(s in MERGED));

const redirects = [];
const rewrites = [];
// '{/}?' lets each rule match with or without a trailing slash in ONE hop. Vercel's own
// trailingSlash setting would strip the slash first (a second hop), so it is off and a
// catch-all at the end strips slashes from everything else.
const slashOpt = (src) => (/[/?*+)]$/.test(src) || src.endsWith('}') ? src : src + '{/}?');
const r301 = (source, destination) => redirects.push({ source: slashOpt(source), destination, statusCode: 301 });

// 0. unapproved posts: temporary redirect (302, so they can go live later) to the blog index,
//    or to the closest live page for held posts Google still sends people to (Search Console, 17 Nov 2026)
const HELD_FALLBACK = {
  'how-long-does-a-life-insurance-claim-take-to-pay-out-in-the-uk': '/blog-claiming',
  'how-are-life-insurance-premiums-calculated-in-the-uk': '/blog-what-factors-affect-a-life-insurance-quote',
  'life-insurance-for-high-risk-occupations-what-uk-workers-need-to-know': '/blog-what-factors-affect-a-life-insurance-quote',
  'waiver-of-premium-what-it-is-and-whether-you-need-it': '/life-insurance',
  'over-50s-life-insurance': '/life-insurance',
};
for (const slug of held) {
  if (slug in MERGED) continue;   // merged posts get the permanent redirect below instead
  const to = HELD_FALLBACK[slug] || '/blog';
  const post = to.match(/^\/blog-(.+)$/);
  if (post && !liveSlugs.includes(post[1])) throw new Error(`HELD_FALLBACK ${slug} points at a missing or unapproved post: ${to}`);
  for (const src of [`/blog-${slug}`, `/blog-${slug}.html`, `/blog/:cat/${slug}`, `/blog/${slug}`]) {
    redirects.push({ source: slashOpt(src), destination: to, statusCode: 302 });
  }
}

// 0b. posts taken down in favour of a better guide (MERGED): permanent redirect
for (const [slug, to] of Object.entries(MERGED)) {
  const post = to.match(/^\/blog-(.+)$/);
  if (!post || !liveSlugs.includes(post[1])) throw new Error(`MERGED ${slug} points at a missing or unapproved post: ${to}`);
  for (const src of [`/blog-${slug}`, `/blog-${slug}.html`, `/blog/:cat/${slug}`, `/blog/${slug}`]) r301(src, to);
}

// 1. old WP pages that moved, then older-generation URLs
for (const [from, to] of Object.entries(MOVED)) r301(from, to);
for (const [from, [file, to]] of Object.entries(RETIRED_LOCATIONS)) {
  if (!PAGES[to]) throw new Error(`RETIRED_LOCATIONS ${from}: ${to} is not a page`);
  r301(from, to); r301(enc(file), to); r301('/' + file, to);
}
for (const [from, to] of Object.entries(LEGACY)) {
  const post = to.match(/^\/blog-(.+)$/);
  if (post && !liveSlugs.includes(post[1])) throw new Error(`LEGACY ${from} points at a missing or unapproved post: ${to}`);
  r301(from, to);
}

// 2. export filenames -> clean URL, so internal links ("About Us.dc.html") land on /about.
//    Both the raw and the %20 form are listed because the match is done on the request path.
for (const [clean, file] of Object.entries(PAGES).concat([['/', 'Home Page.dc.html']])) {
  r301(enc(file), clean);
  if (file.includes(' ')) r301('/' + file, clean);
}
r301('/(blog-[^/.]+)\\.html', '/$1');

// 3. old blog posts: /blog/<category>/<slug>/ (and /blog/<slug>/) -> /blog-<slug>
for (const slug of liveSlugs) {
  r301(`/blog/:cat/${slug}`, `/blog-${slug}`);
  r301(`/blog/${slug}`, `/blog-${slug}`);
}
// 3b. posts that were live on the old WordPress site but were not carried over.
//     Google still knows them (Search Console "Page with redirect", 9 Nov 2026), so each
//     goes to the closest live page instead of the blog index.
const RETIRED = {
  'life-insurance-for-diabetics': '/blog-life-insurance-with-pre-existing-conditions',
  'life-insurance-for-high-blood-pressure': '/blog-life-insurance-with-pre-existing-conditions',
  'putting-life-insurance-in-trust-a-uk-guide': '/blog-is-life-insurance-part-of-your-estate',
  'life-insurance-beneficiary-rules': '/blog-is-life-insurance-part-of-your-estate',
  'do-you-need-a-medical-for-life-insurance': '/blog-how-do-life-insurance-companies-obtain-your-medical-information',
  'how-is-life-insurance-paid-out-a-plain-english-uk-guide': '/blog-how-long-does-a-life-insurance-claim-take-to-pay-out-in-the-uk',  // approved post 44 (OW 8342), live 8 Dec 2026
  'how-long-does-a-life-insurance-claim-take-to-pay-out-in-the-uk-refresh': '/blog-how-long-does-a-life-insurance-claim-take-to-pay-out-in-the-uk',  // approved post 44 (OW 8342), live 8 Dec 2026
  'critical-illness-cover-for-cancer-what-it-covers': '/blog-what-is-critical-illness-cover-and-why-you-might-need-it',
  'can-you-have-more-than-one-life-insurance-policy-2': '/blog-can-you-have-more-than-one-life-insurance-policy',
  'life-insurance-and-dangerous-hobbies-what-uk-insurers-ask': '/blog-what-factors-affect-a-life-insurance-quote',
  'do-you-need-life-insurance-if-you-have-no-children': '/blog-do-i-need-life-insurance-if-im-single',
  'life-insurance-in-your-40s-what-to-think-about': '/blog-when-should-i-get-life-insurance',
  'what-happens-to-life-insurance-when-the-mortgage-is-paid-off': '/blog-what-happens-if-you-outlive-your-life-insurance-term',
  'can-you-cancel-life-insurance-what-happens-when-you-do': '/blog-why-is-it-important-to-review-life-cover',
  'life-insurance-vs-income-protection-which-do-you-need': '/blog-is-income-protection-insurance-worth-it',
  'family-income-benefit-explained-how-it-works': '/family-life-insurance',
  'life-insurance-for-over-60s-what-to-know-in-your-sixties': '/life-insurance',
  'increasing-term-life-insurance-explained': '/life-insurance',
  'is-death-in-service-enough': '/life-insurance',
  // Search Console 17 Nov 2026: still shown for "joint life insurance for unmarried couples" / "couples insurance"
  'life-insurance-for-unmarried-couples-what-you-need-to-know': '/blog-cohabiting-couples-and-life-insurance-uk-what-you-need-to-know',
  // Search Console export 17 Nov 2026 (3 months): renamed WordPress posts still getting impressions
  'life-insurance-for-smokers-a-uk-guide': '/blog-life-insurance-for-smokers',
  'life-insurance-after-quitting-smoking-what-ex-smokers-should-know': '/blog-life-insurance-for-smokers',
  'do-you-need-life-insurance-for-a-mortgage-2': '/blog-do-you-need-life-insurance-for-a-mortgage',
  'do-i-need-life-insurance-for-a-mortgage-2': '/blog-do-you-need-life-insurance-for-a-mortgage',
  'what-happens-if-you-stop-paying-life-insurance': '/blog-why-is-it-important-to-review-life-cover',
  'life-insurance-and-divorce-what-happens-to-your-cover': '/blog-life-insurance-after-divorce-guide',
  'waiver-of-premium-explained-how-the-benefit-works': '/life-insurance',
  'level-term-life-insurance-how-a-fixed-sum-works': '/life-insurance',
  'relevant-life-insurance-a-plain-english-guide-for-directors-and-small-companies': '/blog-protecting-your-business-and-loved-ones-the-benefits-of-life-insurance-for-uk-business-owners',
  'relevant-life-insurance-for-directors-and-small-companies': '/blog-protecting-your-business-and-loved-ones-the-benefits-of-life-insurance-for-uk-business-owners',
  'childrens-critical-illness-cover-how-it-works': '/blog-what-is-critical-illness-cover-and-why-you-might-need-it',
  'life-insurance-vs-critical-illness-whats-the-difference': '/blog-what-is-critical-illness-cover-and-why-you-might-need-it',
  'terminal-illness-cover-explained': '/blog-whats-the-difference-between-critical-illness-and-terminal-illness',
  'life-insurance-for-the-self-employed': '/blog-self-employed-life-insurance',
  'life-insurance-underwriting-explained-how-uk-insurers-assess-your-application': '/blog-life-insurance-with-pre-existing-conditions',
  'life-insurance-for-the-armed-forces': '/blog-what-factors-affect-a-life-insurance-quote',
  'life-insurance-for-landlords-what-uk-buy-to-let-owners-should-know': '/life-insurance',
  'life-insurance-for-landlords-what-buy-to-let-owners-should-know': '/life-insurance',
  'key-person-insurance-what-it-is-and-how-it-protects-a-business': '/blog-protecting-your-business-and-loved-ones-the-benefits-of-life-insurance-for-uk-business-owners',
  'business-loan-protection-what-it-covers-and-how-it-works': '/blog-protecting-your-business-and-loved-ones-the-benefits-of-life-insurance-for-uk-business-owners',
  'shareholder-protection-explained-for-uk-business-owners': '/blog-protecting-your-business-and-loved-ones-the-benefits-of-life-insurance-for-uk-business-owners',
  'decreasing-term-life-insurance-a-uk-guide': '/blog-decreasing-term-vs-level-term-life-insurance-what-is-the-difference',
  'life-insurance-for-unmarried-couples': '/blog-cohabiting-couples-and-life-insurance-uk-what-you-need-to-know',
  'life-insurance-for-unmarried-couples-what-to-know': '/blog-cohabiting-couples-and-life-insurance-uk-what-you-need-to-know',
};
// stopping payments -> the cancel spoke (post 98) the day it is live; until then the stand-in above
const RETIRED_WHEN_LIVE = {
  'what-happens-if-you-stop-paying-life-insurance': '/blog-what-happens-if-you-cancel-life-insurance',
  'can-you-cancel-life-insurance-what-happens-when-you-do': '/blog-can-you-cancel-life-insurance',   // old cancel post -> post 96
};
for (const [slug, to] of Object.entries(RETIRED_WHEN_LIVE)) if (liveSlugs.includes(to.replace(/^\/blog-/, ''))) RETIRED[slug] = to;
for (let [slug, to] of Object.entries(RETIRED)) {
  const m0 = to.match(/^\/blog-(.+)$/);
  if (m0 && m0[1] in MERGED) to = MERGED[m0[1]];   // the stand-in itself was merged: go straight to where it went
  const post = to.match(/^\/blog-(.+)$/);
  if (post && !liveSlugs.includes(post[1])) throw new Error(`RETIRED ${slug} points at a missing or unapproved post: ${to}`);
  if (liveSlugs.includes(slug) || held.has?.(slug) || (Array.isArray(held) && held.includes(slug))) throw new Error(`RETIRED ${slug} is a current post; remove it from RETIRED`);
  r301(`/blog/:cat/${slug}`, to);
  r301(`/blog/${slug}`, to);
}
// 3c. some old WordPress posts lived at the top level (/life-insurance-for-smokers/).
//     Each live post's bare slug -> its post, unless the slug is also a page or an
//     existing rule (e.g. /life-insurance-for-parents is a service page).
{
  const taken = new Set(Object.keys(PAGES).concat(Object.keys(MOVED), Object.keys(LEGACY), ['/blog', '/']));
  for (const slug of liveSlugs) {
    const src = '/' + slug;
    if (taken.has(src)) continue;
    r301(src, `/blog-${slug}`);
  }
}
// 3d. template placeholders sit in the raw HTML until the page script fills them in,
//     and crawlers that read the raw HTML request them as URLs. Send those somewhere useful.
for (const [ph, to] of [['a.href', '/blog'], ['area.href', '/find-us'], ['s.poster', '/']]) {
  // (the literal '{{ }}' form is left out: Vercel reads braces as pattern syntax)
  r301('/%7B%7B%20' + ph + '%20%7D%7D', to);
}
// anything else under /blog/ (categories, pagination, date archives, retired posts) -> blog index
r301('/blog/:path+', '/blog');
// old WordPress archives outside /blog/: categories, tags, authors, paging, date archives, feeds
for (const p of ['/category/:path*', '/tag/:path*', '/author/:path*', '/page/:path*', '/feed/:path*', '/comments/:path*']) r301(p, '/blog');
r301('/:year(\\d{4})/:path*', '/blog');
// last: any other address with a trailing slash -> the same address without it (one hop)
redirects.push({ source: '/:path+/', destination: '/:path+', statusCode: 308 });

// rewrites: clean URL -> actual file
rewrites.push({ source: '/', destination: '/Home%20Page.dc.html' });
for (const [clean, file] of Object.entries(PAGES)) rewrites.push({ source: clean, destination: enc(file) });
rewrites.push({ source: '/(blog-[^/.]+)', destination: '/$1.html' });

if (redirects.length > 1000) throw new Error('Too many redirects for Vercel (limit 1024): ' + redirects.length);

// Browser caching (Lighthouse "Use efficient cache lifetimes").
//  - /vendor and /fonts: file names carry the version, contents never change -> one year
//  - /assets (images, video): 30 days. If an image is REPLACED under the same name, returning
//    visitors may see the old one for up to 30 days: give a replacement a new file name.
//  - the site's own scripts/styles: pages ask for them as name?v=<content hash> (set below), so a
//    changed file has a new address. Only those versioned requests get the one-year cache.
const YEAR = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];
const headers = [
  { source: '/vendor/(.*)', headers: YEAR },
  { source: '/fonts/(.*)', headers: YEAR },
  { source: '/assets/(.*)', headers: [{ key: 'Cache-Control', value: 'public, max-age=2592000' }] },
];
const OWN = fs.readdirSync(ROOT).filter((f) => /\.(js|css)$/.test(f) && !/\.min\.css$/.test(f));
for (const f of OWN) {
  const served = f === 'mobile-responsive.css' ? 'mobile-responsive.min.css' : f;
  headers.push({ source: '/' + served, has: [{ type: 'query', key: 'v' }], headers: YEAR });
}


// Footer "Areas we cover" (15 Dec 2026, James): the 8 location pages were only linked from Find Us, so
// Search Console had them as "Discovered - currently not indexed". Every footer now links to them,
// just above the regulatory text. Markers: <!-- AREAS:START --> ... <!-- AREAS:END -->. Quote Experience.html is never touched.
{
  const TOWNS = [['macclesfield', 'Manchester'], ['macclesfield', 'Stockport'], ['macclesfield', 'Salford'], ['macclesfield', 'Altrincham'],
    ['macclesfield', 'Macclesfield'], ['macclesfield', 'Wilmslow'], ['macclesfield', 'Knutsford'], ['macclesfield', 'Cheshire East']];
  for (const [t] of TOWNS) if (!PAGES['/life-insurance-' + t]) throw new Error('areas: /life-insurance-' + t + ' is not a page');
  const ANCHOR = 'is registered in England &amp; Wales, company number';
  const RE = /[ \t]*<!-- AREAS:START[\s\S]*?<!-- AREAS:END -->\r?\n?/g;
  const nav = '<!-- AREAS:START (generated by tools/build-url-layer.js, do not edit by hand) -->\n' +
    '      <nav aria-label="Areas we cover" style="margin:30px 0 0;padding-top:22px;border-top:1px solid #D7DCEF;display:flex;flex-wrap:wrap;align-items:baseline;gap:8px 18px;font-size:14px;line-height:1.6;">' +
    '<span style="color:#173B33;font-weight:700;">Areas we cover</span>' +
    TOWNS.map(([t, n]) => n === 'Macclesfield' ? `<a href="/life-insurance-macclesfield" class="nav-link" style="color:#6B7280;text-decoration:none;">${n}</a>` : `<span style="color:#6B7280;">${n}</span>`).join('') +
    '</nav>\n      <!-- AREAS:END -->\n';
  let n = 0, changed = 0;
  for (const file of fs.readdirSync(ROOT).filter((x) => x.endsWith('.html') && x !== 'Quote Experience.html')) {
    const fp = path.join(ROOT, file);
    const before = fs.readFileSync(fp, 'utf8');
    if (!before.includes('<footer')) continue;
    let html = before.replace(RE, '');
    const i = html.indexOf(ANCHOR, html.indexOf('<footer'));
    if (i < 0) throw new Error(`areas: ${file} footer has no company-number text to place the list above`);
    const d = html.lastIndexOf('<div', i);
    const lineStart = html.lastIndexOf('\n', d) + 1;
    html = html.slice(0, lineStart) + '      ' + nav + html.slice(lineStart);
    n++;
    if (html !== before) { fs.writeFileSync(fp, html); changed++; }
  }
  console.log(`areas we cover: ${n} footers list ${TOWNS.length} towns, linking the Macclesfield page (${changed} files changed)`);
}

const vercel = { redirects, rewrites, headers };   // trailingSlash handled above, in one hop
fs.writeFileSync(path.join(ROOT, 'vercel.json'), JSON.stringify(vercel, null, 1) + '\n');

// Legal pages still marked "Draft, pending legal & compliance review": kept noindex and out of
// the sitemap. Once a page's wording is signed off (draft notice + date placeholder removed),
// delete it from this list and re-run the script.
// Service pages Openwork has not approved (James, 15 Dec 2026): same treatment as the draft legal pages,
// noindex and kept out of sitemap.xml and llms.txt. Delete a line once Openwork approves that page.
const UNAPPROVED_PAGES = ['/family-life-insurance', '/life-insurance-for-mums', '/life-insurance-for-dads', '/life-insurance-after-divorce'];
const DRAFT_PAGES = ['/complaints', '/privacy-notice', '/terms-of-use', '/accessibility-statement', ...UNAPPROVED_PAGES];
const NOINDEX = '<meta name="robots" content="noindex">';
for (const clean of Object.keys(PAGES)) {
  const fp = path.join(ROOT, PAGES[clean]);
  let html = fs.readFileSync(fp, 'utf8');
  const has = html.includes(NOINDEX);
  if (DRAFT_PAGES.includes(clean) && !has) html = html.replace(/<head>/i, '<head>\n' + NOINDEX);
  else if (!DRAFT_PAGES.includes(clean) && has) html = html.replace(NOINDEX + '\n', '').replace(NOINDEX, '');
  else continue;
  fs.writeFileSync(fp, html);
}

// sitemap
let manifest = [];
try { manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'blog-data', 'manifest.json'), 'utf8')); } catch (e) {}
const dateBySlug = Object.fromEntries(manifest.map((p) => [p.slug, p.updated || p.date]));
let pageDates = {};
try { pageDates = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools', 'page-dates.json'), 'utf8')); } catch (e) {}
const urls = [{ loc: '/', pri: '1.0' }]
  .concat(Object.keys(PAGES).filter((p) => !DRAFT_PAGES.includes(p)).map((p) => ({ loc: p, pri: '0.8' })))
  .concat(liveSlugs.map((s) => ({ loc: '/blog-' + s, pri: '0.5', lastmod: dateBySlug[s] })));
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  urls.map((u) => `<url><loc>${ORIGIN}${u.loc}</loc>${(u.lastmod || pageDates[u.loc]) ? `<lastmod>${u.lastmod || pageDates[u.loc]}</lastmod>` : ''}<priority>${u.pri}</priority></url>`).join('\n') +
  '\n</urlset>\n';
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), xml);

fs.writeFileSync(path.join(ROOT, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);

// llms.txt (1 Dec 2026, James): a plain-text map of the site for AI assistants (llmstxt.org format).
// Every word in it is already published on the site (page titles, meta descriptions, footer text),
// and it lists only live pages and approved posts, so it follows approvals exactly like the sitemap.
{
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const dec = (t) => String(t).replace(/&amp;/g, '&').replace(/&#0?39;|&rsquo;|&#8217;/g, "'").replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  const meta = (html) => ({
    title: dec((/<title>([^<]*)<\/title>/i.exec(html) || [, ''])[1]).replace(/\s*\|\s*TopQuote\s*$/i, ''),
    desc: dec((/<meta\s+name="description"\s+content="([^"]*)"/i.exec(html) || [, ''])[1]),
  });
  const item = (url, html, title) => {
    const m = meta(html);
    // many live meta descriptions are cut off mid-sentence (or end in an ellipsis): keep whole sentences only
    const cut = (m.desc.replace(/\s*(…|\.\.\.)$/, '').match(/^.*[.!?](?=\s)/) || [''])[0];
    const desc = (/[.!?]$/.test(m.desc) ? m.desc : cut).replace(/\s+[–—]\s+/g, ', ').replace(/[–—]/g, '-');
    // no en/em dashes (house style): a spaced dash in an old post title becomes a colon
    const t = (title || m.title).replace(/\s+[–—]\s+/g, ': ').replace(/[–—]/g, '-');
    return `- [${t}](${ORIGIN}${url})${desc ? ': ' + desc : ''}`;
  };
  const page = (url) => {
    if (!PAGES[url] || DRAFT_PAGES.includes(url)) throw new Error(`llms.txt: ${url} is not a live page`);
    return item(url, read(PAGES[url]));
  };
  const home = read('Home Page.dc.html');
  const reg = dec((/Top Quote Limited is an appointed representative[^<]*?Financial Conduct Authority\./i.exec(home) || [''])[0]);
  const co = dec((/Top Quote Limited is registered in England[^<]*/i.exec(home) || [''])[0]);
  const tel = dec((/href="tel:[^"]*"[^>]*>([^<]+)</i.exec(home) || [, ''])[1]);
  if (!reg || !co || !tel) throw new Error('llms.txt: footer regulatory, company or phone text not found on Home Page.dc.html');

  const bySlug = Object.fromEntries(manifest.map((p) => [p.slug, p]));
  const guides = [], other = [];
  for (const s of liveSlugs) {
    const html = read(`blog-${s}.html`);
    const card = html.slice(html.indexOf('class="tq-ac"'), html.indexOf('</article>', html.indexOf('class="tq-ac"')));
    const entry = { date: (bySlug[s] && bySlug[s].date) || '', line: item('/blog-' + s, html, bySlug[s] && dec(bySlug[s].title)) };
    (/line-height:1\.15;">Tanweer Hussain</.test(card) ? guides : other).push(entry);
  }
  const newest = (a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0);
  const SERVICES = ['/life-insurance', '/critical-illness', '/income-protection', '/family-life-insurance',
    '/life-insurance-for-parents', '/life-insurance-for-mums', '/life-insurance-for-dads',
    '/life-insurance-when-pregnant', '/life-insurance-after-divorce'];
  const LOCAL = Object.keys(PAGES).filter((p) => /^\/life-insurance-(altrincham|cheshire-east|knutsford|macclesfield|manchester|salford|stockport|wilmslow)$/.test(p));
  const txt = [
    '# TopQuote',
    '',
    `> ${meta(home).desc}`,
    '',
    `${reg} ${co} Phone: ${tel}.`,
    '',
    '## Cover we arrange',
    ...SERVICES.filter((u) => !DRAFT_PAGES.includes(u)).map(page),
    '',
    '## Get a quote or talk to us',
    page('/get-a-quote'), page('/contact'), page('/find-us'),
    ...LOCAL.map(page),
    '',
    '## About TopQuote',
    item('/', home), page('/about'), page('/consumer-duty'), page('/reconnect'), page('/careers'),
    '',
    '## Guides',
    ...guides.sort(newest).map((g) => g.line),
    '',
    '## Optional',
    page('/blog'),
    ...other.sort(newest).map((g) => g.line),
    page('/cookie-policy'),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), txt);
  const banned = txt.split('\n').filter((l) => /\bindependent\b|whole of (the )?market|(?<!tax-)\bfree\b|income replacement/i.test(l));
  if (banned.length) console.warn(`llms.txt: ${banned.length} line(s) use a word on the TopQuote banned list (wording comes from the live page, check it):\n  ` + banned.join('\n  '));
  console.log(`llms.txt: ${SERVICES.length} services, ${guides.length} guides, ${other.length} other articles`);
}

// canonical tags: tell Google the clean URL is the official one for each file
let tagged = 0;
const canon = Object.entries(PAGES).map(([clean, file]) => [file, clean])
  .concat([['Home Page.dc.html', '/']])
  .concat(blogSlugs.map((s) => [`blog-${s}.html`, '/blog-' + s]));
for (const [file, clean] of canon) {
  const fp = path.join(ROOT, file);
  let html = fs.readFileSync(fp, 'utf8');
  if (/<link[^>]+rel=["']canonical["']/i.test(html) || !/<\/head>/i.test(html)) continue;
  html = html.replace(/<\/head>/i, `<link rel="canonical" href="${ORIGIN}${clean}">
</head>`);
  fs.writeFileSync(fp, html);
  tagged++;
}

// "All articles" list on the blog index: plain <a> links to every approved post, so each one is
// reachable by a crawlable link (the paged grid above it is JavaScript-only). Pending posts never appear.
{
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const fmt = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}` : ''; };
  const bySlug = Object.fromEntries(manifest.map((p) => [p.slug, p]));
  const posts = liveSlugs.map((s) => ({ slug: s, title: (bySlug[s] && bySlug[s].title) || s, date: (bySlug[s] && bySlug[s].date) || '' }))
    .sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  const items = posts.map((p) =>
    `        <li style="break-inside:avoid;padding:9px 0;border-bottom:1px solid #E7EAF2;"><a href="/blog-${p.slug}" style="color:#173B33;font-weight:600;font-size:15px;line-height:1.45;text-decoration:none;">${esc(p.title)}</a>` +
    (p.date ? `<span style="display:block;color:#8A94A6;font-size:12.5px;margin-top:2px;">${fmt(p.date)}</span>` : '') + `</li>`).join('\n');
  const block = `<!-- ALL-POSTS:START (generated by tools/build-url-layer.js, do not edit by hand) -->
  <section id="all-articles" style="background:#fff;padding:70px clamp(24px,5vw,40px) 80px;">
    <div style="max-width:1320px;margin:0 auto;text-align:center;">
      <h2 class="arva-h" style="font-size:clamp(24px,2.6vw,34px);font-weight:700;color:#173B33;margin-bottom:8px;">All articles</h2>
      <p style="color:#7A867F;font-size:15px;margin-bottom:22px;">Every guide and article from the TopQuote team, newest first.</p>
      <details>
        <summary style="display:inline-flex;align-items:center;gap:8px;cursor:pointer;background:#1EBABB;color:#fff;font-weight:700;font-size:15px;padding:13px 24px;border-radius:8px;list-style:none;">Browse all ${posts.length} articles</summary>
        <ul style="list-style:none;margin:26px 0 0;padding:0;columns:3 300px;column-gap:44px;text-align:left;">
${items}
        </ul>
      </details>
    </div>
  </section>
  <!-- ALL-POSTS:END -->`;
  const bf = path.join(ROOT, 'Blog.dc.html');
  const bh = fs.readFileSync(bf, 'utf8');
  const re = /<!-- ALL-POSTS:START[\s\S]*?<!-- ALL-POSTS:END -->/;
  if (!re.test(bh)) throw new Error('Blog.dc.html is missing the ALL-POSTS markers (re-add them under the article grid after a re-export)');
  fs.writeFileSync(bf, bh.replace(re, () => block));
  console.log(`blog index: ${posts.length} approved posts listed as plain links`);
}


// Related guides (27 Nov 2026): approved guides had almost no internal links (Search Console /
// James), so each post gets up to 4 topic-matched LIVE insurance guides after the author card, and
// the service pages get a "Helpful guides" list above the footer. Generated here so the links
// follow approvals and schedules automatically; nothing inside the approved article copy changes.
// Markers: <!-- RELATED:START --> ... <!-- RELATED:END -->. Quote Experience.html is never touched.
{
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const bySlug = Object.fromEntries(manifest.map((p) => [p.slug, p]));
  const TOPICS = {
    ip: /income[- ]protection|sick pay|deferred period/,
    ci: /critical[- ]illness|terminal[- ]illness|cancer|heart attack|stroke/,
    family: /famil|parent|child|mum|dad|baby|pregnan|stay[- ]at[- ]home|new[- ]born/,
    couples: /couple|married|marriage|cohabit|joint|divorce|separat|partner|wedding|newlywed/,
    estate: /estate|trust|inheritance|beneficiar|probate|\bwills?\b|tax/,
    mortgage: /mortgage|home[- ]?buyer|first[- ]time|decreasing/,
    health: /pre[- ]existing|health|smok|bmi|diabet|medical|underwrit|condition/,
    cover: /how much|level[- ]term|term life|decreasing|buying|cost|premium|policy|policies|claim|pay ?out/,
    business: /business|director|key[- ]person|relevant[- ]life|shareholder|self[- ]employed|employer|death in service/,
  };
  const info = {};
  for (const slug of blogSlugs) {
    const file = path.join(ROOT, `blog-${slug}.html`);
    const html = fs.readFileSync(file, 'utf8');
    const title = (bySlug[slug] && bySlug[slug].title) || (/<title>([^<|]*)/.exec(html) || [, slug])[1].trim();
    const text = `${slug.replace(/-/g, ' ')} ${title}`.toLowerCase();
    const card = html.slice(html.indexOf('class="tq-ac"'), html.indexOf('</article>', html.indexOf('class="tq-ac"')));
    info[slug] = {
      file, html, title,
      date: (bySlug[slug] && bySlug[slug].date) || '',
      readMin: (bySlug[slug] && bySlug[slug].readMin) || 0,
      excerpt: (bySlug[slug] && bySlug[slug].excerpt) || ((/<meta name="description" content="([^"]*)"/.exec(html) || [, ''])[1]),
      topics: new Set(Object.keys(TOPICS).filter((k) => TOPICS[k].test(text))),
      guide: /line-height:1\.15;">Tanweer Hussain</.test(card),
      fresh: /Approved by The Openwork Partnership on \d\d\/\d\d\/2026/.test(html),
    };
  }
  const INSURANCE = /insurance|cover|protection|polic|claim|trust|estate|underwrit|premium|beneficiar|death in service|income benefit/;
  const targets = liveSlugs.filter((s) => info[s] && info[s].guide && INSURANCE.test(`${s.replace(/-/g, ' ')} ${info[s].title}`.toLowerCase()));
  const rank = (topics, exclude) => targets.filter((t) => t !== exclude).map((t) => {
    let shared = 0; for (const k of info[t].topics) if (topics.has(k)) shared++;
    return { t, shared, score: shared * 3 + (info[t].fresh ? 2 : 0) };
  }).filter((r) => r.shared > 0)
    .sort((a, b) => b.score - a.score || (info[b.t].date > info[a.t].date ? 1 : info[b.t].date < info[a.t].date ? -1 : 0) || (a.t < b.t ? -1 : 1));
  // cards match the Blog page article grid (title, teal rule, excerpt, author, read time + date)
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const nice = (d) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(d || ''); return m ? `${+m[3]} ${MON[+m[2] - 1]} ${m[1]}` : ''; };
  const ICON_CLOCK = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#1EBABB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>';
  const ICON_CAL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1EBABB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>';
  const RG_CSS = '<style>.tq-rg{list-style:none;margin:0;padding:0;display:grid;gap:22px;grid-template-columns:repeat(var(--rg-c,2),minmax(0,1fr))}.tq-rg a{display:flex;flex-direction:column;height:100%;box-sizing:border-box;background:#fff;border-radius:16px;padding:28px 28px 24px;box-shadow:0 8px 24px rgba(20,40,35,.05);text-decoration:none;transition:transform .2s ease,box-shadow .2s ease}.tq-rg a:hover,.tq-rg a:focus-visible{transform:translateY(-3px);box-shadow:0 14px 32px rgba(20,40,35,.10)}.tq-rg a:hover .tq-rg-go{text-decoration:underline}.tq-rg-m{display:none}@media (max-width:900px){.tq-rg{--rg-c:2!important}}@media (max-width:640px){.tq-rg{--rg-c:1!important;gap:14px}.tq-rg a{padding:18px 20px;border:1px solid #DCE1EC;border-radius:12px;box-shadow:none;transform:none!important}.tq-rg .tq-rg-x{display:none!important}.tq-rg .tq-rg-t{font-family:\'Mulish\',-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif!important;font-size:16px!important;line-height:1.4!important;margin:0!important}.tq-rg .tq-rg-m{display:block!important}}@media (prefers-reduced-motion:reduce){.tq-rg a{transition:none}.tq-rg a:hover{transform:none}}</style>';
  const card = (t) => {
    const p = info[t];
    const meta = [p.readMin ? `<span style="display:flex;align-items:center;gap:6px;color:#173B33;font-size:13.5px;font-weight:700;white-space:nowrap;">${ICON_CLOCK} ${p.readMin} min read</span>` : '',
      nice(p.date) ? `<span style="display:flex;align-items:center;gap:6px;color:#8A94A6;font-size:13.5px;white-space:nowrap;">${ICON_CAL} ${nice(p.date)}</span>` : ''].join('');
    return `<li><a href="/blog-${t}">` +
      `<span class="arva-h tq-rg-t" style="display:block;font-size:20px;font-weight:700;color:#173B33;line-height:1.25;margin:0 0 14px;">${esc(p.title)}</span>` +
      `<span class="tq-rg-x" style="display:block;width:46px;height:3px;background:#1EBABB;border-radius:2px;margin:0 0 16px;"></span>` +
      (p.excerpt ? `<span class="tq-rg-x" style="display:block;color:#7A867F;font-size:14.5px;line-height:1.65;margin:0 0 20px;flex:1;">${esc(p.excerpt)}</span>` : '<span class="tq-rg-x" style="flex:1;"></span>') +
      `<span class="tq-rg-x" style="display:flex;align-items:center;gap:12px;margin:0 0 18px;"><span style="width:42px;height:42px;border-radius:50%;background:#1EBABB;flex:none;display:flex;align-items:center;justify-content:center;color:#fff;font-family:'Playfair Display',Georgia,serif;font-size:20px;font-weight:700;">T</span><span style="display:block;"><span class="arva-h" style="display:block;font-size:15.5px;font-weight:700;color:#173B33;">Tanweer Hussain</span><span style="display:block;color:#8A94A6;font-size:13px;">Protection Expert</span></span></span>` +
      `<span class="tq-rg-x" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;"><span style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">${meta}</span><span class="tq-rg-go" style="color:#159A9B;font-weight:700;font-size:14.5px;white-space:nowrap;">Read now &rsaquo;</span></span>` +
      `<span class="tq-rg-m" style="margin-top:8px;color:#159a9b;font-size:13.5px;font-weight:700;">Read the guide &rsaquo;</span></a></li>`;
  };
  const list = (picks, cols) => `${RG_CSS}\n<ul class="tq-rg" style="--rg-c:${cols};">\n` + picks.map(card).join('\n') + `\n</ul>`;
  // \r? : a Windows checkout (core.autocrlf) turns the block's line ends into CRLF; without it the old
  // block is not found and a second copy gets added on every local run
  const RE = /[ \t]*<!-- RELATED:START[\s\S]*?<!-- RELATED:END -->\r?\n/g;
  const save = (file, before, after) => { if (after !== before) { fs.writeFileSync(file, after); return 1; } return 0; };
  let postsWith = 0, changed = 0;
  for (const slug of blogSlugs) {
    const p = info[slug];
    const picks = rank(p.topics, slug).slice(0, 4).map((r) => r.t);
    let html = p.html.replace(RE, '');
    if (picks.length >= 2) {
      const block = `<!-- RELATED:START (generated by tools/build-url-layer.js, do not edit by hand) -->
  <nav class="tq-related" aria-label="Related guides" style="max-width:900px;margin:40px auto 8px;font-family:'Mulish',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <h2 class="arva-h" style="font-size:clamp(24px,2.6vw,30px);font-weight:700;color:#173B33;margin:0 0 20px;">Related guides</h2>
  ${list(picks, picks.length === 3 ? 3 : 2)}
  </nav>
  <!-- RELATED:END -->`;
      const i = html.indexOf('</article>', html.indexOf('class="tq-ac"'));
      html = html.slice(0, i) + block + '\n  ' + html.slice(i);
      postsWith++;
    }
    changed += save(p.file, p.html, html);
  }
  // service pages: topics they serve -> up to 6 guides
  const SERVICE = {
    'Life Insurance.dc.html': ['cover', 'mortgage', 'health'],
    'Critical Illness.dc.html': ['ci'],
    'Income Protection.dc.html': ['ip'],
    'Family Life Insurance.dc.html': ['family'],
    'Life Insurance for Parents.dc.html': ['family'],
    'Life Insurance for Mums.dc.html': ['family'],
    'Life Insurance for Dads.dc.html': ['family'],
    'Life Insurance When Pregnant.dc.html': ['family'],
    'Life Insurance After Divorce.dc.html': ['couples'],
  };
  let svc = 0;
  for (const [file, topics] of Object.entries(SERVICE)) {
    const f = path.join(ROOT, file);
    const before = fs.readFileSync(f, 'utf8');
    let html = before.replace(RE, '');
    const picks = rank(new Set(topics), null).slice(0, 6).map((r) => r.t);
    const at = html.indexOf('<footer');
    if (at < 0) throw new Error(`${file}: no <footer> to place the guides list above`);
    if (picks.length) {
      const block = `<!-- RELATED:START (generated by tools/build-url-layer.js, do not edit by hand) -->
  <section class="tq-related" aria-label="Helpful guides" style="background:#F6F7FB;padding:56px clamp(24px,5vw,40px);">
  <div style="max-width:1100px;margin:0 auto;">
  <h2 class="arva-h" style="font-size:clamp(24px,2.6vw,32px);font-weight:700;color:#173B33;margin:0 0 20px;">Helpful guides</h2>
  ${list(picks, 3)}
  </div>
  </section>
  <!-- RELATED:END -->`;
      const lineStart = html.lastIndexOf('\n', at) + 1;
      html = html.slice(0, lineStart) + '  ' + block + '\n' + html.slice(lineStart);
      svc++;
    }
    changed += save(f, before, html);
  }
  console.log(`related guides: ${postsWith} posts and ${svc} service pages link to ${targets.length} live guides (${changed} files changed)`);
}

// The site stylesheet is served minified (Lighthouse "Minify CSS"); mobile-responsive.css stays
// the readable file to edit. Every page then points at each own script/style with ?v=<hash of its
// contents>, so browsers can keep it a year and still get a changed file at once.
// Quote Experience.html is left alone (hand-edit only: bulk changes broke the quote form before).
{
  const crypto = require('crypto');
  const src = fs.readFileSync(path.join(ROOT, 'mobile-responsive.css'), 'utf8');
  // quoted text (e.g. [style*="gap: 28px"]) must keep its exact spacing: set it aside first
  const strs = [];
  const min = src
    .replace(/\/\*[\s\S]*?\*\//g, '')          // comments
    .replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, (s) => `\u0000${strs.push(s) - 1}\u0000`)
    .replace(/\s+/g, ' ')                       // runs of whitespace
    .replace(/\s*([{};,>])\s*/g, '$1')          // around braces, semicolons, commas, child combinator
    .replace(/;}/g, '}')
    .replace(/\u0000(\d+)\u0000/g, (m, i) => strs[+i])
    .trim() + '\n';
  fs.writeFileSync(path.join(ROOT, 'mobile-responsive.min.css'), min);
  const ver = {};
  for (const f of OWN) {
    const served = f === 'mobile-responsive.css' ? 'mobile-responsive.min.css' : f;
    // line endings ignored, so Windows checkouts and the GitHub job compute the same tag
    const text = fs.readFileSync(path.join(ROOT, served), 'utf8').replace(/\r\n/g, '\n');
    ver[f] = { served, v: crypto.createHash('sha1').update(text).digest('hex').slice(0, 10) };
  }
  const names = OWN.map((f) => f.replace(/\./g, '\\.').replace('mobile-responsive\\.css', 'mobile-responsive(?:\\.min)?\\.css')).join('|');
  const ref = new RegExp(`((?:src|href)=")((?:\\./|/)?)(${names})(?:\\?v=[0-9a-f]+)?"`, 'g');
  let pages = 0;
  for (const file of fs.readdirSync(ROOT).filter((f) => f.endsWith('.html') && f !== 'Quote Experience.html')) {
    const fp = path.join(ROOT, file);
    const html = fs.readFileSync(fp, 'utf8');
    const out = html.replace(ref, (m, attr, pre, name) => {
      const key = /^mobile-responsive/.test(name) ? 'mobile-responsive.css' : name;
      return `${attr}${pre}${ver[key].served}?v=${ver[key].v}"`;
    });
    if (out !== html) { fs.writeFileSync(fp, out); pages++; }
  }
  console.log(`assets: mobile-responsive.min.css ${src.length} -> ${min.length} bytes; ${OWN.length} own files versioned, ${pages} pages updated`);
}

console.log(`canonical tags added: ${tagged}`);
console.log(`vercel.json: ${redirects.length} redirects, ${rewrites.length} rewrites | sitemap: ${urls.length} urls | hidden: ${pending.size} awaiting approval, ${scheduled.size} not due yet`);
