// test.js — v0.3 验收：101 道菜库 + 自定义食谱 + R0–R6 规则
// 运行方式：在本目录执行 node test.js
"use strict";
const fs = require("fs");
const vm = require("vm");

const html = fs.readFileSync(__dirname + "/index.html", "utf8");
const scriptBlocks = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
if (!scriptBlocks.length) { console.error("找不到脚本"); process.exit(1); }
const code = scriptBlocks.map(s => s.replace(/<\/?script>/g, "")).join("\n");

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(code, sandbox);

let pass = 0, fail = 0;
function check(name, actual, expected) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) { pass++; console.log("PASS  " + name); }
  else { fail++; console.log("FAIL  " + name + "\n  实际: " + a + "\n  期望: " + e); }
}
function top(items, n) {
  return sandbox.evaluate(items).matches.slice(0, n).map(x => x.r.name);
}

// 库规模
check("食谱库规模 ≥ 250 道", sandbox.RECIPES.length >= 250, true);

// 一菜多做法（alts）结构：每个 alt 必须有 p/u/label/steps
let altCount = 0, altBad = [];
sandbox.RECIPES.forEach(function (r) {
  (r.alts || []).forEach(function (a, i) {
    altCount++;
    if (!a.p || !a.u || !a.label || !a.steps || !a.steps.length) altBad.push(r.name + "#" + i);
  });
});
check("多做法结构完整", altBad, []);
check("至少一道菜有多做法", altCount >= 1, true);

// 货架零缺口：每种食材至少有一道菜用到
const catAll = [];
sandbox.INGREDIENT_CATALOG.forEach(function (g) { g[1].forEach(function (n) { catAll.push(n); }); });
const usedSet = {};
sandbox.RECIPES.forEach(function (r) {
  sandbox.reqOf(r).forEach(function (x) { usedSet[sandbox.norm(x)] = 1; });
});
check("货架上每种食材都有菜用到", catAll.filter(function (n) { return !usedSet[sandbox.norm(n)]; }), []);

// ===== 超市食材目录 =====
const cat = sandbox.INGREDIENT_CATALOG;
check("食材目录 ≥ 12 个分区", cat.length >= 12, true);
const totalItems = cat.reduce((s, g) => s + g[1].length, 0);
check("食材目录 ≥ 150 种", totalItems >= 150, true);
check("猪肉分区有部位细分", ["五花肉", "排骨", "猪肝", "猪腰"].every(x => cat[0][1].indexOf(x) >= 0), true);
const allNames = cat.reduce((a, g) => a.concat(g[1]), []);
check("目录无重复项", allNames.filter((v, i, a) => a.indexOf(v) !== i).length, 0);
check("锅包肉已入库", sandbox.RECIPES.some(r => r.name === "锅包肉"), true);
const gb = sandbox.evaluate(["猪肉里脊", "淀粉", "醋", "糖", "胡萝卜"]);
check("锅包肉完整匹配置顶", gb.matches[0].r.name, "锅包肉");

// R1 完整匹配置顶：鸡蛋羹（只需鸡蛋）在"鸡蛋+番茄"时排第一——这是用户定的规则
check("卡1 前三（葱改可选后番茄炒鸡蛋也是完整匹配）", top(["鸡蛋", "番茄"], 3),
  ["番茄炒鸡蛋", "西红柿鸡蛋汤", "蛋黄泥"]);
check("卡2 前三", top(["鸡蛋", "韭菜", "番茄"], 3),
  ["番茄炒鸡蛋", "韭菜炒鸡蛋", "西红柿鸡蛋汤"]);
check("卡3 前三（锅塌豆腐完整匹配置顶）", top(["鸡蛋", "豆腐"], 3),
  ["锅塌豆腐", "蛋黄泥", "鸡蛋羹"]);
check("卡5 前三（家常豆腐用上2样）", top(["豆腐", "青椒"], 3),
  ["家常豆腐", "白菜豆腐汤", "白菜炖豆腐"]);
check("卡9 前三", top(["鸡蛋", "番茄", "土豆"], 3),
  ["番茄炒鸡蛋", "西红柿鸡蛋汤", "蛋黄泥"]);

// ===== 可选食材机制 =====
const fcd = sandbox.evaluate(["鸡蛋", "番茄"]).matches[0];
check("番茄炒鸡蛋葱为可选", fcd.r.optional && fcd.r.optional.indexOf("葱") >= 0, true);
check("番茄炒鸡蛋完整匹配", fcd.complete, true);
const jiYu = sandbox.evaluate(["鲫鱼", "豆腐"]).matches[0];
check("鲫鱼豆腐汤完整匹配置顶", jiYu.r.name, "鲫鱼豆腐汤");
check("新菜已入库", ["锅包肉", "珍珠丸子", "咸肉焖饭", "芝士焗玉米"].every(
  n => sandbox.RECIPES.some(r => r.name === n)), true);

// 卡8 落空流程（2026-12-29 周更：苹果入库后"苹果"不再落空，落空改用铅笔/恐龙，另加苹果命中断言）
const r8 = sandbox.evaluate(["铅笔", "恐龙"]);
check("卡8 零匹配", r8.matches.length, 0);
const r8b = sandbox.evaluate(["苹果", "铅笔"]);
check("卡8b 苹果命中苹果酸奶布丁（部分匹配）", r8b.matches.map(x => x.r.name), ["苹果酸奶布丁"]);

// 卡10（2026-12-24 对齐视频改写后的库：麻婆豆腐用牛肉末/花椒面，猪肉末不再顶替）
const r10 = sandbox.evaluate(["猪肉末", "豆瓣酱"]);
check("卡10 前两名", r10.matches.slice(0, 2).map(x => x.r.name), ["干煸豆角", "鱼香茄子"]);
const mp10 = r10.matches.find(x => x.r.name === "麻婆豆腐");
check("卡10 麻婆豆腐差三样", mp10 && mp10.missing, ["豆腐", "牛肉末", "花椒面"]);

// 完整匹配组内按利用率排
const rc = sandbox.evaluate(["番茄", "鸡蛋", "葱"]);
check("完整匹配：番茄炒鸡蛋第一且完整", [rc.matches[0].r.name, rc.matches[0].complete],
  ["番茄炒鸡蛋", true]);

// 同义词
check("同义词 西红柿+鸡蛋+小葱", top(["西红柿", "鸡蛋", "小葱"], 2),
  ["番茄炒鸡蛋", "西红柿鸡蛋汤"]);

// 免费食材 / 分隔符
check("免费食材解析", sandbox.parseInput("油、盐、水、鸡蛋"), ["鸡蛋"]);
check("分隔符解析", sandbox.parseInput("鸡蛋，番茄 土豆\n土豆"), ["鸡蛋", "番茄", "土豆"]);

// ===== v0.4 食材库索引 =====
const idx = sandbox.ingredientIndex(null);
check("食材库索引非空", idx.length > 20, true);
const jiDan = idx.filter(x => x.name === "鸡蛋")[0];
const manualCount = sandbox.RECIPES.filter(r => r.required.indexOf("鸡蛋") >= 0).length;
check("鸡蛋计数与人工核对一致", jiDan && jiDan.count === manualCount, true);
check("索引无重复项", idx.map(x => x.name).filter((v, i, a) => a.indexOf(v) !== i).length, 0);

// ===== 自定义食谱（假存储）=====
const fake = (() => {
  const d = {};
  return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, _d: d };
})();
check("初始无自定义", sandbox.loadCustom(fake).length, 0);
const saved = sandbox.saveCustom(fake, "测试菜", "测试甲、测试乙", "步骤一\n第二步");
check("保存成功", saved.ok, true);
check("存储中有 1 条", sandbox.loadCustom(fake).length, 1);
const rc2 = sandbox.evaluate(["测试甲"], fake);
check("自定义菜参与匹配", rc2.matches.length >= 1 && rc2.matches[0].r.name, "测试菜");
check("自定义菜带步骤", rc2.matches[0].r.steps, ["步骤一", "第二步"]);
const bad = sandbox.saveCustom(fake, "", "测试甲");
check("缺菜名被拒", bad.ok, false);
const bad2 = sandbox.saveCustom(fake, "光杆菜", "");
check("缺食材被拒", bad2.ok, false);
sandbox.deleteCustom(fake, 0);
check("删除后为空", sandbox.loadCustom(fake).length, 0);

// ===== 菜单功能 =====
const mstore = (() => {
  const d = {};
  return { getItem: k => (k in d ? d[k] : null), setItem: (k, v) => { d[k] = String(v); }, _d: d };
})();
check("WEIGHTS 有番茄克数", sandbox.WEIGHTS["番茄"] > 0, true);
check("fmtGrams 克→千克", [sandbox.fmtGrams(200), sandbox.fmtGrams(1000)], ["200克", "1千克"]);
const d0 = new Date("2026-12-21T00:00:00");
check("weekdayLabel 与日历一致", sandbox.weekdayLabel("2026-12-21"), sandbox.WEEKDAYS[d0.getDay()]);
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21");
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-22");
sandbox.addToMenu(mstore, "西红柿鸡蛋汤", "2026-12-22");
const groups = sandbox.menuGroups(mstore);
check("菜单按日期分组", groups.map(g => g.date), ["2026-12-21", "2026-12-22"]);
check("分组内条数", groups.map(g => g.items.length), [1, 2]);
sandbox.setMenuDate(mstore, 2, "2026-12-23");
check("改日期生效", sandbox.menuGroups(mstore).map(g => g.date), ["2026-12-21", "2026-12-22", "2026-12-23"]);
const shop = sandbox.shoppingList(mstore);
const fanqie = shop.filter(x => x.name === "番茄")[0];
check("购物清单汇总番茄", [fanqie.g, fanqie.n], [600, 3]);
sandbox.removeFromMenu(mstore, 0);
check("删除菜单项", sandbox.loadMenu(mstore).length, 2);
sandbox.clearMenu(mstore);
check("清空菜单", sandbox.loadMenu(mstore).length, 0);

// ===== 早中晚餐段 =====
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-25", "breakfast");
sandbox.addToMenu(mstore, "鸡蛋羹", "2026-12-25");
const day25 = sandbox.menuDay(mstore, "2026-12-25");
check("早中晚分栏", [day25.breakfast.length, day25.lunch.length, day25.dinner.length], [1, 1, 0]);
check("不填餐段默认午餐", day25.lunch[0].it.recipe, "鸡蛋羹");
sandbox.setMenuMeal(mstore, day25.lunch[0].i, "dinner");
const day25b = sandbox.menuDay(mstore, "2026-12-25");
check("改餐段生效", [day25b.lunch.length, day25b.dinner.length], [0, 1]);
const otherDay = sandbox.menuDay(mstore, "2026-12-26");
check("别的日子不受影响", [otherDay.breakfast.length, otherDay.lunch.length, otherDay.dinner.length], [0, 0, 0]);

// ===== 当前餐段 / 时段分组 / 按范围汇总 =====
check("mealForHour 时段边界",
  [sandbox.mealForHour(8), sandbox.mealForHour(12), sandbox.mealForHour(18), sandbox.mealForHour(23)],
  ["breakfast", "lunch", "dinner", "breakfast"]);
sandbox.clearMenu(mstore);
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21", "dinner");
sandbox.addToMenu(mstore, "鸡蛋羹", "2026-12-22", "breakfast");
const slots = sandbox.menuSlots(mstore);
check("时段分组与排序", slots.map(s => s.date + "|" + s.meal),
  ["2026-12-21|dinner", "2026-12-22|breakfast"]);
const shop2 = sandbox.shoppingFromItems(mstore, slots[0].items);
check("按指定时段汇总购物清单", [shop2[0].name, shop2[0].g], ["番茄", 200]);
check("全量汇总仍可用", sandbox.shoppingList(mstore).length, 2);

// ===== 菜名解析与拖动移动（改日期＋改餐段） =====
check("resolveRecipeName 找得到", (sandbox.resolveRecipeName(null, "番茄炒鸡蛋") || {}).name, "番茄炒鸡蛋");
check("resolveRecipeName 找不到", sandbox.resolveRecipeName(null, "不存在的菜"), null);
check("resolveRecipeName 去首尾空格", (sandbox.resolveRecipeName(null, "  鸡蛋羹  ") || {}).name, "鸡蛋羹");
sandbox.clearMenu(mstore);
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch");
sandbox.setMenuDate(mstore, 0, "2026-12-22");
sandbox.setMenuMeal(mstore, 0, "breakfast");
const mv = sandbox.menuDay(mstore, "2026-12-22");
check("拖到别天别餐段生效", [mv.breakfast.length, mv.lunch.length], [1, 0]);

// ===== 饭计划 =====
sandbox.savePlans(mstore, []);
check("ensurePlan 新建", sandbox.ensurePlan(mstore, "2026-12-21", "lunch"), true);
check("ensurePlan 不重复建", sandbox.ensurePlan(mstore, "2026-12-21", "lunch"), false);
sandbox.addToMenu(mstore, "鸡蛋羹", "2026-12-23", "dinner");
const ap = sandbox.allPlans(mstore);
check("allPlans 合并菜单隐含计划并排序", ap.map(p => sandbox.planKey(p.date, p.meal)),
  ["2026-12-21|lunch", "2026-12-22|breakfast", "2026-12-23|dinner"]);
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch");
sandbox.removePlan(mstore, "2026-12-21", "lunch");
const ap2 = sandbox.allPlans(mstore);
check("removePlan 删计划", ap2.map(p => sandbox.planKey(p.date, p.meal)).indexOf("2026-12-21|lunch") < 0, true);
check("removePlan 删该顿的菜", sandbox.loadMenu(mstore).filter(it => it.date === "2026-12-21").length, 0);

// ===== 数量合并与增减 =====
sandbox.savePlans(mstore, []);
sandbox.saveMenu(mstore, []);
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch");
sandbox.addToMenu(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch");
const m1 = sandbox.loadMenu(mstore);
check("同顿同菜合并加数量", [m1.length, m1[0].qty], [1, 2]);
check("减1成功", sandbox.changeQty(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch", -1), 1);
check("再减到0删除", sandbox.changeQty(mstore, "番茄炒鸡蛋", "2026-12-21", "lunch", -1), 0);
check("删后菜单空", sandbox.loadMenu(mstore).length, 0);
sandbox.addToMenu(mstore, "鸡蛋羹", "2026-12-22", "dinner");
sandbox.changeQty(mstore, "鸡蛋羹", "2026-12-22", "dinner", 1);
const shopQ = sandbox.shoppingList(mstore);
check("购物清单按数量乘", shopQ.filter(function (x) { return x.name === "鸡蛋"; })[0].g, 240);

// ===== 自加食材库与勾选选择 =====
sandbox.saveMyIngs(mstore, []);
check("addMyIng 新增", sandbox.addMyIng(mstore, "带鱼"), true);
check("addMyIng 去重", sandbox.addMyIng(mstore, "带鱼"), false);
check("addMyIng 空名拒绝", sandbox.addMyIng(mstore, "  "), false);
check("loadMyIngs", sandbox.loadMyIngs(mstore), ["带鱼"]);
sandbox.togglePickSel("带鱼");
check("pickSelList", sandbox.pickSelList(), ["带鱼"]);
sandbox.togglePickSel("带鱼");
check("再点取消", sandbox.pickSelList(), []);
sandbox.clearPickSel();

console.log("\n结果: " + pass + " 通过, " + fail + " 失败");
process.exit(fail ? 1 : 0);
