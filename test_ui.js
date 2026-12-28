// test_ui.js — 模拟浏览器 DOM，验收界面行为（v0.3）
"use strict";
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync(__dirname + "/index.html", "utf8");
const scripts = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
const code = scripts.map(s => s.replace(/<\/?script>/g, "")).join("\n");

function makeEl(id) {
  return {
    id: id, value: "", innerHTML: "", className: "", textContent: "",
    style: {},
    children: [],
    appendChild(c) { this.children.push(c); },
    addEventListener() {},
    onclick: null,
    getAttribute() { return null; },
    setAttribute(k, v) { this.attrs = this.attrs || {}; this.attrs[k] = v; },
    scrollIntoView() {},
    classList: { toggle() { return true; }, contains() { return false; } }
  };
}
const els = {};
["input", "result", "chips", "tokens", "chips-more", "search", "clear", "lucky",
 "my-name", "my-ing", "my-steps", "my-save",
 "panel", "panel-title", "panel-body", "panel-close",
 "btn-ingredients", "btn-allrecipes", "btn-favs", "rp-filter", "rp-list",
 "btn-menu", "menu-sel-date", "menu-sel-today", "menu-add-date", "menu-add-meal", "menu-recipe", "menu-addbtn",
 "menu-shop", "menu-clear", "shopsel-0", "shopsel-1", "shop-go",
 "plan-date", "plan-meal", "plan-create",
 "plan-go-20261221dinner", "plan-del-20261221dinner",
 "pick-done", "pick-cancel", "pick-manual", "pick-manual-add",
 "plan-go-20261222breakfast", "plan-del-20261222breakfast",
 "pending-bar", "pending-end",
 // v0.15.x 视频浮层＋儿童餐频道新增的 id（2026-12-29 周更补）
 "toast-host", "kidbar", "all-kids", "vbox", "vframe", "vclose", "vbili",
 "favs-kids", "fav-go", "menu-kids", "kid-ages", "kid-excl", "kid-note", "chanbar"
].forEach(id => { els[id] = makeEl(id); });

const storeData = {};
const fakeLocalStorage = {
  getItem: k => { console.log("STUB getItem(" + k + ")"); return (k in storeData ? storeData[k] : null); },
  setItem: (k, v) => { console.log("STUB setItem(" + k + ", " + JSON.stringify(String(v).slice(0, 80)) + ")"); storeData[k] = String(v); }
};

const document = {
  getElementById: id => els[id] || null,
  createElement: () => makeEl("btn"),
  addEventListener: () => {},
  querySelectorAll: () => [],
  querySelector: () => null,
  createTextNode: t => ({ nodeType: 3, textContent: t }),
  body: makeEl("body")
};

const sandbox = {
  document, localStorage: fakeLocalStorage, alert: () => {}, confirm: () => true,
  setTimeout: () => 0, clearTimeout: () => {},
  window: { localStorage: fakeLocalStorage, scrollTo: () => {}, addEventListener: () => {}, navigator: {} }
};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FAIL  " + name + (extra ? "  | " + extra : "")); }
}

const chipByName = {};
els.chips.children.forEach(c => { if (c0(c)) chipByName[c.textContent] = c; });
function c0(x) { return x && x.className !== "chips-label"; }

// 食材按钮
const btnCount = els.chips.children.filter(c => c.className === "chip").length;
check("食材按钮已生成（≥40 个）", btnCount >= 40, String(btnCount));
check("番茄按钮存在", !!chipByName["番茄"]);

// 点击即出结果
chipByName["番茄"].onclick();
check("点击番茄后输入框出现番茄", els.input.value === "番茄", els.input.value);
check("点击番茄后立即出结果", els.result.innerHTML.indexOf("番茄") >= 0, "");
check("结果页底部有自定义食谱入口", els.result.innerHTML.indexOf("自定义食谱") >= 0, "");
check("可选食材有显示", els.result.innerHTML.indexOf("可选加：葱") >= 0, "");

chipByName["鸡蛋"].onclick();
check("加选鸡蛋后结果含番茄炒鸡蛋或鸡蛋羹",
  els.result.innerHTML.indexOf("番茄炒鸡蛋") >= 0 || els.result.innerHTML.indexOf("鸡蛋羹") >= 0, "");

// 超 8 道折叠
els.input.value = "鸡蛋";
els.search.onclick();
check("超 8 道时出现折叠区", els.result.innerHTML.indexOf("道沾边的菜") >= 0, "");
check("折叠区外卡片不超过 8 张",
  (els.result.innerHTML.match(/class="card"/g) || []).length <= 8, "");

// 落空页顺序：提示 → 门 → 自定义食谱 → 查看所有食谱
els.input.value = "铅笔、恐龙";
els.search.onclick();
const h = els.result.innerHTML;
check("落空页有提示", h.indexOf("没有找到能直接做的菜") >= 0, "");
const iCustom = h.indexOf("自定义食谱");
const iAll = h.indexOf("库里全部");
check("落空页含自定义食谱入口", iCustom >= 0, "");
check("自定义食谱在'查看所有食谱'之前", iCustom >= 0 && iAll >= 0 && iCustom < iAll,
  "iCustom=" + iCustom + " iAll=" + iAll);

// 自定义食谱保存流程
els["my-name"].value = "我的测试私房菜";
els["my-ing"].value = "测试甲、测试乙";
els["my-steps"].value = "第一步\n第二步";
els["my-save"].onclick();
console.log("DEBUG storeData keys: " + JSON.stringify(Object.keys(storeData)));
console.log("DEBUG stored value: " + JSON.stringify(storeData["my_recipes_v1"]));
check("保存后出现私房菜结果", els.result.innerHTML.indexOf("我的测试私房菜") >= 0,
  els.result.innerHTML.slice(0, 120));
check("存储里写入了自定义数据", String(storeData["my_recipes_v1"] || "").indexOf("我的测试私房菜") >= 0, "");

// 清空
els.clear.onclick();
check("清空后输入框为空", els.input.value === "");
check("清空后无选中态", els.chips.children.every(b => b.className !== "chip on"));

// ===== v0.4 底部常驻入口 =====
check("食材库按钮已接线", typeof els["btn-ingredients"].onclick === "function");
check("全部菜谱按钮已接线", typeof els["btn-allrecipes"].onclick === "function");
els["btn-ingredients"].onclick();
check("食材库面板打开", els["panel"].className === "open", els["panel"].className);
check("食材库列出鸡蛋", els["panel-body"].innerHTML.indexOf("鸡蛋") >= 0, "");
check("食材库列出做法用量", /道菜用到/.test(els["panel-body"].innerHTML), "");
els["panel-close"].onclick();
check("面板可关闭", els["panel"].className === "", els["panel"].className);
els["btn-allrecipes"].onclick();
check("全部菜谱面板打开", els["panel"].className === "open");
check("全部菜谱面板含搜索框", els["panel-body"].innerHTML.indexOf("rp-filter") >= 0, "");
check("全部菜谱列表已填充", els["rp-list"].innerHTML.indexOf("番茄炒鸡蛋") >= 0, "");
els["rp-filter"].value = "豆腐";
els["rp-filter"].oninput();
check("搜索豆腐过滤出生肖…不对，过滤出含豆腐的菜", els["rp-list"].innerHTML.indexOf("麻婆豆腐") >= 0, "");
check("搜索后不含无关菜", els["rp-list"].innerHTML.indexOf("可乐鸡翅") < 0, "");

// ===== 菜单功能（界面层，计划优先版）=====
check("菜单按钮已接线", typeof els["btn-menu"].onclick === "function");
els["btn-menu"].onclick();
const pbody0 = els["panel-body"].innerHTML;
check("菜单面板打开", els["panel"].className === "open" && els["panel-title"].textContent.indexOf("我的菜单") === 0,
  els["panel-title"].textContent);
const curMeal = sandbox.mealForHour(new Date().getHours());
const curMealName = { breakfast: "早餐", lunch: "午餐", dinner: "晚餐" }[curMeal];
check("显示当前饭点时间条", pbody0.indexOf("现在：") >= 0 && pbody0.indexOf(curMealName) >= 0, curMealName);
check("有排饭计划入口", pbody0.indexOf("plan-create") >= 0 && pbody0.indexOf("排这顿饭") >= 0, "");
check("没计划时有引导", pbody0.indexOf("还没有饭计划") >= 0, "");
els["plan-date"].value = "2026-12-21";
els["plan-meal"].value = "dinner";
els["plan-create"].onclick();
const pbody1 = els["panel-body"].innerHTML;
check("计划卡片出现", pbody1.indexOf("2026-12-21") >= 0 && pbody1.indexOf("加菜") >= 0, pbody1.slice(0, 150));
check("计划里有去点菜入口", pbody1.indexOf("plan-go-20261221dinner") >= 0, "");
els["plan-go-20261221dinner"].onclick();
check("点去点菜后出现待加菜条", String(els["pending-bar"].innerHTML).indexOf("加菜") >= 0 &&
  els["pending-bar"].style.display === "", String(els["pending-bar"].innerHTML).slice(0, 80));
check("待加菜计划已记录", sandbox.menuPendingPlan === "2026-12-21|dinner", String(sandbox.menuPendingPlan));
check("只有一顿时报菜直接进那顿", sandbox.quickAddDish("鸡蛋羹") === true, "");
check("鸡蛋羹进那顿饭", String(storeData["my_menu_v1"] || "").indexOf("鸡蛋羹") >= 0, "");
check("同一道再点一次成功", sandbox.quickAddDish("鸡蛋羹") === true, "");
const ent = sandbox.loadMenu(sandbox.localStorage).filter(function (it) { return it.recipe === "鸡蛋羹"; });
check("同顿同菜合并成数量2", ent.length === 1 && ent[0].qty === 2, JSON.stringify(ent));
check("结果卡片出现步进器", (function () {
  sandbox.render(sandbox.parseInput("鸡蛋"));
  return els["result"].innerHTML.indexOf("qminus") >= 0 && els["result"].innerHTML.indexOf("qplus") >= 0;
})(), els["result"].innerHTML.slice(0, 200));

// ===== 自定义食谱：从食材库选食材 =====
check("自定义表单有选食材按钮", els["result"].innerHTML.indexOf('id="my-pick"') >= 0, "");
sandbox.ingPickMode = true;
sandbox.togglePickSel("带鱼");
sandbox.renderIngPanel();
check("勾选状态显示在面板", els["panel-body"].innerHTML.indexOf("已选：带鱼") >= 0, "");
check("已选条目按钮变已选", els["panel-body"].innerHTML.indexOf("ingadd sel") >= 0, "");
els["pick-done"].onclick();
check("选好的食材写进食材框", String(els["my-ing"].value).indexOf("带鱼") >= 0, els["my-ing"].value);
check("完成后退出勾选模式", sandbox.ingPickMode === false, String(sandbox.ingPickMode));
sandbox.ingPickMode = true;
sandbox.renderIngPanel();
els["pick-manual"].value = "龙利鱼柳";
els["pick-manual-add"].onclick();
check("手动食材进自加库", sandbox.loadMyIngs(sandbox.localStorage).indexOf("龙利鱼柳") >= 0, "");
check("手动食材同时被勾选", sandbox.pickSelList().indexOf("龙利鱼柳") >= 0, "");
els["pick-cancel"].onclick();
els["pending-end"].onclick();
check("结束后待加菜条收起", els["pending-bar"].style.display === "none", String(els["pending-bar"].style.display));
els["plan-date"].value = "2026-12-22";
els["plan-meal"].value = "breakfast";
els["plan-create"].onclick();
sandbox.addToMenu(sandbox.localStorage, "番茄炒鸡蛋", "2026-12-22", "breakfast");
els["menu-shop"].onclick();
const pbody2 = els["panel-body"].innerHTML;
check("多计划时出现勾选界面", pbody2.indexOf("shopsel-0") >= 0 && pbody2.indexOf("shopsel-1") >= 0, pbody2.slice(0, 150));
els["shopsel-0"].checked = true;
els["shopsel-1"].checked = false;
els["shop-go"].onclick();
const pbody3 = els["panel-body"].innerHTML;
check("只汇总勾选的计划且按数量乘", pbody3.indexOf("鸡蛋 240克（1 道菜）") >= 0, pbody3.slice(0, 200));
els["btn-menu"].onclick();
els["plan-del-20261221dinner"].onclick();
check("删除这顿后计划消失", els["panel-body"].innerHTML.indexOf('id="plan-sec-20261221dinner"') < 0,
  els["panel-body"].innerHTML.slice(0, 120));
els["btn-allrecipes"].onclick();
check("全部菜谱里有加菜控件", els["rp-list"].innerHTML.indexOf('class="addmenu"') >= 0 ||
  els["rp-list"].innerHTML.indexOf("qminus") >= 0, "");

// ===== 收藏（v0.10.0）=====
els["btn-favs"].onclick();
check("收藏空面板给提示", els["panel-body"].innerHTML.indexOf("还没有收藏") >= 0,
  els["panel-body"].innerHTML.slice(0, 120));
sandbox.toggleFav("麻婆豆腐");
els["btn-favs"].onclick();
check("收藏后面板列出该菜", els["panel-body"].innerHTML.indexOf("麻婆豆腐") >= 0 &&
  els["panel-body"].innerHTML.indexOf('class="favbtn fav"') >= 0,
  els["panel-body"].innerHTML.slice(0, 160));
check("面板标题带数量", (els["panel-title"].textContent || "").indexOf("收藏（1 道）") >= 0,
  els["panel-title"].textContent);
check("收藏写入本机存储", (JSON.parse(storeData["favs_v1"] || "{}"))["麻婆豆腐"] === 1);
check("收藏面板含做法/教程入口", els["panel-body"].innerHTML.indexOf("点开看做法") >= 0, "");
sandbox.toggleFav("麻婆豆腐");
els["btn-favs"].onclick();
check("取消收藏后面板回空", els["panel-body"].innerHTML.indexOf("还没有收藏") >= 0,
  els["panel-body"].innerHTML.slice(0, 120));

console.log("\n结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);
