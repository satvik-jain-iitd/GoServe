// Story 2052 (CR-0101, zp-022): the new price and the space after it are one piece of text, as in the approved drawing.
// renderToString marks every seam between two text nodes with <!-- -->, so the markup below is the node structure.
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { AskPanel } from "../../src/screens/BillScreen";

const price = (discount_paise: number) => {
  const a = { id: "d1", name: "Rajma chawal", at: 1, of: 1, out_paise: 12500, with_paise: 32300, alternative: { id: "d2", name: "Chhole chawal", price_paise: 11000, discount_paise } };
  const html = renderToString(createElement(AskPanel, { a: a as never, onAnswer: () => undefined, onPickAnother: () => undefined }));
  return /<i class="mono">.*?<\/i>/.exec(html)?.[0];
};

describe("the price of the dish offered instead (story 2052)", () => {
  it("Given a discount, when the question shows, then the new price and its space are one text node before the struck old price", () => {
    expect(price(1100)).toBe('<i class="mono">₹99 <s>₹110</s></i>');
  });
  it("Given no discount, when the question shows, then only the price stands, with no space and no struck price", () => {
    expect(price(0)).toBe('<i class="mono">₹110</i>');
  });
});
