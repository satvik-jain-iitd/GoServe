// Story #933: nothing of the map shows through the Remove sheet. (Story 1052: the kitchen form has no inline map any more, so the tests of its pin and focus rectangle went with it; the shared map is tested in pin-map.spec.)
import { test, expect, type Page } from "@playwright/test";
import { setup } from "./helpers";

const KITCHEN = { id: "k-1", name: "Tau Ka Dhaba", address: "C-4, Hauz Khas", phone: "9876500011", pin_codes: ["110016"], open: true, active: true, opens_at: "11:00:00", closes_at: "22:00:00" };

