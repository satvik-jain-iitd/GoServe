// The twelve sample dishes of the approved menu drawings: names, one line of words, prices. The pictures are the app's own food photos; only their boxes are compared.
import type { BrowserContext, Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { setup } from "../helpers";

const NAMES = ["Veg thali", "Rajma chawal", "Chhole chawal", "Kadhi chawal", "Khichdi", "Aloo paratha", "Methi paratha", "Besan cheela", "Uttapam", "Litti chokha", "Poha", "Luchi aloo"];
const WORDS = ["Dal, sabzi, rice, 3 rotis, salad", "Slow-cooked rajma, steamed rice, onion and lemon", "Spiced chhole, steamed rice, green chutney", "Besan kadhi, rice, aloo bhujiya", "Dal khichdi with papad and ghee", "Two parathas, curd, pickle",
  "Two parathas with tamatar chutney", "Two cheelas with hari chutney", "With sambar and nariyal chutney", "Roasted litti, chokha, ghee", "Poha and jalebi, with chai", "Luchi, aloo dum, a rasgulla"];
const PRICE = [125, 110, 110, 100, 90, 80, 80, 70, 90, 90, 60, 80];
export const MENU12 = NAMES.map((name, i) => ({ id: `d${i}`, name, price_paise: PRICE[i] * 100, image_url: `https://img.test/${String(i).padStart(2, "0")}.webp`, image_credit: null, veg: true, category: i === 0 ? "Thali" : i < 5 ? "Mains" : i < 9 ? "Breakfast" : "Bihar specials", available: true, description: WORDS[i], kitchen_id: "k1" }));
const photo = readFileSync(resolve(import.meta.dirname, "../../../public/food/tray.webp"));
export const PAGE12 = { today_photo: "0a1b2c3d-0000-4000-8000-0123456789aa/0a1b2c3d-0000-4000-8000-0123456789ab.webp", banner: [{ object: "app:tadka", line: "", under: "" }, { object: "app:roti", line: "", under: "" }], top_dish: "d1",
  food: { name: "Hauz Khas Kitchen", address: "12 Sample Road, Hauz Khas", fssai: "10000000000000", allergens: ["milk", "wheat", "peanuts", "nuts", "mustard", "sesame", "soy"] } };
export async function menu12(context: BrowserContext, page: Page, o: Parameters<typeof setup>[3] = {}, orders: object[] = []) {
  const net = await setup(context, page, orders, o);
  net.state.menu = MENU12.map((d) => ({ ...d }));
  net.state.kitchenPage = PAGE12;
  for (const at of ["https://img.test/**", "https://test.supabase.co/storage/v1/object/public/**"]) await context.route(at, (r) => r.fulfill({ status: 200, contentType: "image/webp", body: photo }));
  return net;
}
