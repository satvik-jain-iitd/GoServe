// golden v1, 11 Dec 2026, made up, 11-S14. Written by hand; never change a case to fit the rule.
// Dishes come from the sample menu only. No person, phone, or address is in any case.
import type { MenuCommentCase } from "../menuComment";

const DAL = { id: "d-dal", name: "Dal Tadka" }, RICE = { id: "d-rice", name: "Jeera Rice" }, THALI = { id: "d-thali", name: "Veg Thali" };
const PANEER = { id: "d-paneer", name: "Paneer Roll" }, RAITA = { id: "d-raita", name: "Raita" }, ROTI = { id: "d-roti", name: "Roti" };
const PARATHA = { id: "d-paratha", name: "Aloo Paratha" };

let n = 0;
const c = (comment: string, dishes: { id: string; name: string }[], wantDishId: string | null, wantTag: string, hinglish = false): MenuCommentCase =>
  ({ id: `mc${String(++n).padStart(2, "0")}`, comment, dishes, wantDishId, wantTag, hinglish, madeUp: true });

export const MENU_COMMENT_GOLDEN: { version: "menu_comment_golden@1"; cases: MenuCommentCase[] } = {
  version: "menu_comment_golden@1",
  cases: [
    // cold
    c("The dal was cold when it came", [DAL, RICE], "d-dal", "cold"),
    c("paratha ekdum thanda tha", [PARATHA, RAITA], "d-paratha", "cold", true),
    c("Everything arrived cold", [THALI], null, "cold"),
    c("rice thandi ho gayi thi", [DAL, RICE], "d-rice", "cold", true),
    c("Paneer roll was cold and chewy", [PANEER, RAITA], "d-paneer", "cold"),
    // taste
    c("Dal was way too salty", [DAL, ROTI], "d-dal", "taste"),
    c("paneer mein swad nahi tha", [PANEER], "d-paneer", "taste", true),
    c("The thali tasted bland today", [THALI], "d-thali", "taste"),
    c("raita mein namak bahut zyada", [RAITA, PARATHA], "d-raita", "taste", true),
    c("Food was tasteless, not like last time", [DAL, RICE], null, "taste"),
    // missing_item
    c("The raita was missing from the bag", [PARATHA, RAITA], "d-raita", "missing_item"),
    c("roti nahi mila, sirf dal aaya", [DAL, ROTI], "d-roti", "missing_item", true),
    c("One item was not there", [THALI, RAITA], null, "missing_item"),
    c("rice nahi tha packet mein", [DAL, RICE], "d-rice", "missing_item", true),
    c("Paneer roll missing, paid for two", [PANEER], "d-paneer", "missing_item"),
    // spilled
    c("Dal spilled all over the bag", [DAL, RICE], "d-dal", "spilled"),
    c("raita gir gaya poore bag mein", [RAITA, PARATHA], "d-raita", "spilled", true),
    c("The box leaked on the way", [THALI], null, "spilled"),
    c("dal leak ho gayi thi", [DAL, ROTI], "d-dal", "spilled", true),
    c("Gravy from the thali leaked everywhere", [THALI, ROTI], "d-thali", "spilled"),
    // small_portion
    c("Too little rice for the price", [DAL, RICE], "d-rice", "small_portion"),
    c("thali mein quantity kam thi", [THALI], "d-thali", "small_portion", true),
    c("paneer roll bahut chhota tha, kam tha", [PANEER], "d-paneer", "small_portion", true),
    c("Portion was too little this time", [DAL, ROTI], null, "small_portion"),
    c("dal kam tha aaj", [DAL, RICE], "d-dal", "small_portion", true),
    // wrong_item
    c("Got the wrong order, this is not my food", [PANEER], null, "wrong_item"),
    c("galat paratha bheja, aloo nahi tha usme", [PARATHA], "d-paratha", "wrong_item", true),
    c("Wrong dish, I asked for jeera rice", [DAL, RICE], "d-rice", "wrong_item"),
    c("roll galat aaya, paneer ki jagah kuch aur", [PANEER, RAITA], "d-paneer", "wrong_item", true),
    c("This is the wrong dish, not dal tadka", [DAL], "d-dal", "wrong_item"),
    // none
    c("All good, thanks", [DAL, RICE], null, "none"),
    c("bahut accha khana tha", [THALI], null, "none", true),
    c("Loved the paneer roll", [PANEER, RAITA], "d-paneer", "none"),
    c("dal ekdum ghar jaisi thi", [DAL, ROTI], "d-dal", "none", true),
    c("Nice and hot, will order again", [PARATHA], null, "none"),
    // other
    c("The box had a hair in it", [THALI], null, "other"),
    c("roti jali hui thi", [DAL, ROTI], "d-roti", "other", true),
    c("Paratha was raw inside", [PARATHA, RAITA], "d-paratha", "other"),
    c("packing bahut kharab thi", [DAL, RICE], null, "other", true),
    c("Rice was hard and undercooked", [DAL, RICE], "d-rice", "other"),
  ],
};
