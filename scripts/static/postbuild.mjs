// Runs after `next build` (export): GitHub Pages needs a root page and a 404 page.
import { writeFileSync } from "node:fs";

const out = "out";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const target = `${base}/ar/`;
writeFileSync(
  `${out}/index.html`,
  `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>الدليل الرقمي</title>` +
    `<meta http-equiv="refresh" content="0; url=${target}"><link rel="canonical" href="${target}">` +
    `<script>location.replace(${JSON.stringify(target)}+location.search+location.hash)</script></head>` +
    `<body><a href="${target}">${target}</a></body></html>`,
);
// Unknown URLs: GitHub Pages serves 404.html (with a 404 status). One small page in both languages.
const copy = {
  ar: ["الصفحة غير موجودة", "تعذّر العثور على الصفحة التي تبحث عنها.", "العودة إلى الصفحة الرئيسية"],
  en: ["Page not found", "We couldn't find the page you were looking for.", "Back to the home page"],
};
writeFileSync(
  `${out}/404.html`,
  `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">` +
    `<meta name="robots" content="noindex"><title>404</title>` +
    `<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100dvh;margin:0;color:#24275E;text-align:center}a{color:#3B3F96}</style></head>` +
    `<body><main><h1 id="t"></h1><p id="d"></p><p><a id="a" href="#"></a></p></main>` +
    `<script>var C=${JSON.stringify(copy)},B=${JSON.stringify(base)},p=location.pathname.slice(B.length),l=(p==="/en"||p.indexOf("/en/")===0)?"en":"ar",c=C[l];` +
    `document.documentElement.lang=l;document.documentElement.dir=l==="en"?"ltr":"rtl";document.title=c[0];` +
    `document.getElementById("t").textContent=c[0];document.getElementById("d").textContent=c[1];` +
    `var a=document.getElementById("a");a.textContent=c[2];a.href=B+"/"+l+"/";</script></body></html>`,
);
writeFileSync(`${out}/.nojekyll`, "");
console.log("postbuild: index.html, 404.html, .nojekyll written");
