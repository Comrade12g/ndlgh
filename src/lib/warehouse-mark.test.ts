import { describe, it, expect } from "bun:test";
import { buildSupplierText } from "./warehouse-mark";
describe("supplier address", () => {
  it("air repeats mark and name after address", () => {
    expect(buildSupplierText({ code: "WP", name: "Air", mark_prefix: "WP", phones: "13428888064", address_local: "广东省广州市越秀区广园西路94号迦南地国际采购中心1楼1037铺" }, "ND0101", "Owusu Michael"))
      .toBe("【WPL-ND0101】Owusu Michael 13428888064 广东省广州市越秀区广园西路94号迦南地国际采购中心1楼1037铺 【WPL-ND0101】Owusu Michael");
  });
  it("sea uses the 进仓号 format", () => {
    const t = buildSupplierText({ code: "CN", name: "NDL Guangzhou", mark_prefix: "GHO0007", address_local: "佛山市南海区大步横三路极悦产业园2号仓伊妙仓库(导航定位:伊妙仓库) 大货车请使用货车导航,附近有限高", phones: "伊妙 18126656902 / 18126656903" }, "ND0146", "Nii Ayi Amartey");
    expect(t.split("\n\n")).toEqual([
      "进仓号：ND0146", "唛头：Nii Ayi Amartey", "电话：ND0146",
      "地址： ND0146 (Nii Ayi Amartey) 佛山市南海区大步横三路极悦产业园2号仓伊妙仓库（导航定位：伊妙仓库）",
      "！！！请务必在外箱上标明是什么产品", "！！！大货车请使用货车导航，附近有限高",
      "联系人： 伊妙 18126656902 / 18126656903",
    ]);
  });
});
