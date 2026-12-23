import * as cheerio from "cheerio"; import fs from "fs";
const f=process.argv[2]; const $=cheerio.load(fs.readFileSync(f,"utf8"));
$("script,style").remove();
// mark rows and links
$("a").each((_,a)=>{const h=$(a).attr("href"); if(h) $(a).append(` {${h}}`)});
$("img").each((_,a)=>{$(a).replaceWith(` [IMG ${$(a).attr("src")}] `)});
$("tr").each((_,r)=>{$(r).append("\n")}); $("td,th").each((_,c)=>{$(c).append(" | ")});
$("li").each((_,c)=>{$(c).prepend("\n• ")}); $("br,p,h1,h2,h3,h4").each((_,c)=>{$(c).append("\n")});
console.log($("body").text().replace(/[ \t ]+/g," ").replace(/\n\s*\n+/g,"\n"));
