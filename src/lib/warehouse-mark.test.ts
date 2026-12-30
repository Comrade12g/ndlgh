import { describe, it, expect } from "bun:test";
import { buildSupplierText, isCurrentSupplierWarehouse } from "./warehouse-mark";
describe("supplier address", () => {
  it("excludes the retired air address while retaining express and sea addresses", () => {
    expect(isCurrentSupplierWarehouse({ code: "WP", mark_prefix: "WP" })).toBe(false);
    expect(isCurrentSupplierWarehouse({ code: "legacy", mark_prefix: "WP" })).toBe(false);
    expect(isCurrentSupplierWarehouse({ code: "BCL", mark_prefix: "BCL" })).toBe(true);
    expect(isCurrentSupplierWarehouse({ code: "CN", mark_prefix: "GHO0007" })).toBe(true);
  });
  it("air repeats mark and name after address", () => {
    expect(buildSupplierText({ code: "WP", name: "Air", mark_prefix: "WP", phones: "13428888064", address_local: "广东省广州市越秀区广园西路94号迦南地国际采购中心1楼1037铺" }, "ND0101", "Owusu Michael"))
      .toBe("【WPL-ND0101】Owusu Michael 13428888064 广东省广州市越秀区广园西路94号迦南地国际采购中心1楼1037铺 【WPL-ND0101】Owusu Michael");
  });
  it("express air changes only the entry code and name", () => {
    const bcl = { code: "BCL", name: "Express", mark_prefix: "BCL", phones: "13600075611", address_local: "广州省广州市花都区花东镇凤岗村五队六巷3号本杰明线 BCL 7013" };
    expect(buildSupplierText(bcl, "ND0068", "Robert").split("\n")).toEqual([
      "收件人: BCL 7013", "电话: 13600075611", "广州省广州市花都区花东镇凤岗村五队六巷3号本杰明线 BCL 7013", "",
      "Shipping Mark 唛头:", "BCL - Express 快件", "Name: ND0068 Robert", "Country: Accra", "Code: BCL 7013",
      "Phone number: +233 50 022 9352", "Email: cephas@sustainagh.com",
    ]);
    expect(buildSupplierText(bcl, "ND0005", "Kwame")).toBe(buildSupplierText(bcl, "ND0068", "Robert").replace("ND0068 Robert", "ND0005 Kwame"));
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
