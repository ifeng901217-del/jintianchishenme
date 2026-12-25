"use strict";
const fs = require("fs"), vm = require("vm");
const html = fs.readFileSync(__dirname + "/index.html", "utf8");
const m = html.match(/<script>([\s\S]*?)<\/script>/);
const sandbox = {}; vm.createContext(sandbox);
vm.runInContext(m[1], sandbox);
function show(items) {
  const res = sandbox.evaluate(items.map(sandbox.norm));
  const lines = res.matches.map(x =>
    x => x);
  console.log("输入: " + items.join("、"));
  res.matches.forEach(x => console.log("  " + x.r.name + " | 用上:" + x.used + " 缺:" + (x.missing.join("、") || "无")));
  if (!res.matches.length) {
    console.log("  （零匹配）最接近: " + res.nearest.slice(0, 3).map(x => x.r.name + "缺" + x.missing.length).join("；"));
  }
  console.log("");
}
[["鸡蛋", "番茄"], ["鸡蛋", "豆腐"], ["鸡蛋", "韭菜", "番茄"], ["豆腐", "青椒"],
 ["猪肉末", "豆瓣酱"], ["鸡蛋", "番茄", "土豆"], ["番茄", "鸡蛋", "葱"],
 ["西红柿", "鸡蛋", "小葱"], ["苹果", "蜂蜜"]].forEach(show);
console.log("食谱总数: " + sandbox.RECIPES.length);
