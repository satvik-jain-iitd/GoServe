// The customer flow in one place: menu, cart, bill, placed (story #48). No router yet: four steps in state.
import { useEffect, useMemo, useRef, useState } from "react";
import { billOf } from "./lib/bill";
import { fetchDoorMethods, type DoorMethod } from "./lib/doorMethods";
import { onBackScreen, screenStep, useBackCloses, reloadPage } from "./lib/back";
import { readRiderQr } from "./lib/payMethods";
import { addDish, BILL_CLEARED_LINE, cartLines, cartTotal, changeQty, kitchenChangedBill, KITCHEN_CHANGED_MENU, moveCart, notMadeLine, reorderCart, toOrderItems, type Cart, type Held } from "./lib/cart";
import { mergeOrder, riderOrders, cancelKind, shortId, statusLabel, type Order, type RiderAction, deliveredAt, isCash } from "./lib/kitchen";
import { clientPlatform } from "./lib/platform";
import { savePlatform, tapCall } from "./lib/signals";
import { useLiveOrders } from "./lib/useLiveOrders";
import { loadMenu, MENU_KEY, type Dish } from "./lib/menu";
import { chooseKitchen, fetchKitchens, loadArea, closedCopy, openingText, resolveArea, shownArea, isPin, type Area } from "./lib/area";
import { clearPlace, HERE, herePlace, isHere, loadPlace, pointOf, savePlace, type StoredPlace } from "./lib/place";
import { AreaScreen } from "./screens/AreaScreen";
import { fetchKitchenPage, fetchWelcome, NO_PAGE, savedPage, savedWelcome, type KitchenPage } from "./lib/kitchenPage";
import { AboutFood } from "./screens/AboutFood";
import { AlertsAsk } from "./screens/AlertsAsk";
import { Opening } from "./ui/Opening";
import { LocationOffSheet } from "./screens/LocationOffSheet";
import { WhereToDeliver } from "./screens/WhereToDeliver";
import { tooRough } from "./lib/geo";
import { reloadedForBuild } from "./lib/updates";
import { inTime } from "./lib/inTime";
import { orderAnswered, orderKey } from "./lib/orderKey";
import { inHistory, unpaidOnline } from "./lib/unpaid";
import { answered, loadSpots, MOVING_MPS, ROUGH_M, saveSpots, withSpot } from "./lib/asked";
import { NoKitchen } from "./screens/NoKitchen";
import { OrdersScreen } from "./screens/OrdersScreen";
import { RiderGate } from "./screens/RiderGate";
import { sayNotDelivered } from "./lib/riderDay";
import { readRates, type Rates } from "./lib/incentive";
import { readPastDays } from "./lib/pastDays";
import { readSupportPhone } from "./lib/supportPhone";
import { fetchKitchen, fetchOnlyKitchen, LOCATION_EVERY_MS, riderChangePaid, type KitchenCard, type RiderGateState } from "./lib/rider";
import { KitchenGate, type KitchenGateState } from "./screens/KitchenGate";
import { takeReturn } from "./lib/auth";
import { alertsState, readOff, turnAlertsOff, writeOff, type Alerts, needsHomeScreen } from "./lib/alerts";
import { isPhone, loadProfile, markPlace, placeMark, saveProfile } from "./lib/profile";
import { capture } from "./lib/analytics";
import { actDeps, addEvent, changeStatus, declineOrder, PlaceError, sendFeedback, type PlacedOrder } from "./lib/orders";
import { fetchOrders } from "./lib/live";
import { pushTrail } from "./lib/trail";
import { trace } from "./lib/trace";
import { cancelLine, customerLine, NO_INTERNET, NOT_SAVED } from "./lib/errorLines";
import { FeedbackSheet } from "./screens/FeedbackSheet";
import { ensureCustomerSession, ensureSession, fetchDishVeg, fetchMenuRows, fetchRiderCard, getClient, isLeaving, markLeaving, SessionEnded, signOutHere, unreachable, type RiderCard } from "./lib/supabase";
import { wasSignedIn } from "./lib/deviceOwner";
import { AccountScreen } from "./screens/AccountScreen";
import { DeliverToScreen } from "./screens/DeliverToScreen";
import { placeSearch, type PlaceHit } from "./lib/placeSearch";
import { PinMapScreen, type Saved } from "./screens/PinMapScreen";
import { keepRecent, listRecents, recentAt, recentWords, RECENTS_MAX, touchRecent, type Recent, type Searched } from "./lib/recents";
import { distanceM, FAR_M, NEAR_M, addAddress, editAddress, hasHouse, hasPoint, hereRow, listAddresses, lastUsed, nearM, nearSaved, removeAddress, touchAddress, type SavedAddress } from "./lib/addresses";
import { boxWhy, findAddress, findPhone, nearestPin, readNearestPin, type LocWhy, type Phone, type Place } from "./lib/locate";
import { currentSession, scopeFor } from "./lib/session";
import { MenuScreen } from "./screens/MenuScreen";
import { BillScreen, CONFIRM_PLACE_LINE } from "./screens/BillScreen";
import { OFFERS_ON } from "./lib/quote";
import { watchMenu } from "./lib/liveMenu";
import { keepAnswer, keepOffer, laterOf, readOffer, type Later } from "./lib/later";
import { placeDeps, placeOrderV2, PriceChanged, renewSession } from "./lib/ordersV2";
import { useOffers } from "./lib/useOffers";
import { useLoadedFee } from "./lib/feeLoaded";
import { openOrderToResume } from "./lib/resume";
import { SignIn } from "./screens/SignIn";
import { LOST_NOTE, OtpSheet } from "./screens/OtpSheet";
import { readMobileReady } from "./lib/otp";
import { Sheet, Waiting } from "./ui";
import { introSeen, markIntroSeen, useStart } from "./lib/start";
import { OfflineEmpty } from "./screens/OfflineEmpty";
import { emailLoginOn, googleLoginOn, otpLoginOn, rememberEmailSetting, rememberGoogleSetting, rememberOtpSetting } from "./lib/otpGate";
import { watchStatus } from "./lib/appStatus";
import { checkPaid, createPayment, switchToCash } from "./lib/payments";
import { openGateway, readyGateway } from "./lib/payGateway";
import { PayRun, type PayState } from "./lib/payRun";
import { chosen, fetchWays, isOnline, lastWay, seenWays, usedWay, type Way, type Ways } from "./lib/payWays";
import { alertsOffNative, appAlertsPermission, appToken, askAppAlerts, registerNative, resaveAlerts, wrapperToken } from "./lib/pushNative";
import { appWorker, forgetPhone, keepAlerts, webAlerts } from "./lib/phone";
import { leavePhone, saveThisPhone, useAlertLink } from "./lib/useAlerts";
import { inAppAgent } from "./lib/shellBridge";
import { AdminScreen } from "./screens/AdminScreen";
import { loadDraft, saveDraft } from "./lib/draft";
import { PlacedScreen, type Track } from "./screens/PlacedScreen";
import { readRider, watchRider, type Tracked } from "./lib/riderTrack";
import { readEta, type Eta } from "./lib/eta";
import { CHECKING_LINE, capsuleOrder, capsuleView, declinedSeen, markDeclinedSeen, useCapsuleLine } from "./lib/capsule";
import { OrderCapsule } from "./ui/OrderCapsule";
import { noteLost } from "./lib/lostDemand";
import { askMeHow, readChoices, wishDish, type AlertChoices } from "./lib/alertChoices";
import { readArriving, readStepTimes, riderArrivingAt, riderComingAt, riderAtDoor, watchArriving, type StepTimes } from "./lib/arriving";
import type { Point } from "./lib/riderMap";
import { customerReads, sayNo, type NoCode } from "./lib/kitchenDay";
import { KitchenScreen } from "./screens/KitchenScreen";
import { RiderScreen } from "./screens/RiderScreen";
import { useOps } from "./lib/useOps";
import { OpsScreen } from "./screens/OpsScreen";
import { DemoBar } from "./screens/DemoBar";
import { AUTOPILOT_MS, demoDecisions, demoOrder, nextAutoAction } from "./lib/autopilot";

type Step = "menu" | "bill" | "placed" | "orders" | "account" | "deliver";
type Role = "customer" | "kitchen" | "rider" | "split" | "ops" | "admin";

const CITY_CENTRE: Place = { lat: 28.6139, lng: 77.209 };   // story 1573: where the map opens when nothing else says; a guess, so the address search never uses it as its centre

// `lock` makes this one of the role apps (story #83): that role only, no role tabs, no demo tools. Without it, this is the demo console.
export function App({ lock }: { lock?: Exclude<Role, "split"> } = {}) {
  const [menu, setMenu] = useState<{ dishes: Dish[]; fromCache: boolean; slow?: boolean; kitchen?: string } | null>(null);   // kitchen (story 1540): whose menu this is, in the customer app
  // The customer app asks for a pin code and shows the menu of the kitchen that serves it (story B2). The demo console and the other apps keep the plain menu.
  // Story 1532: the one delivery place (point, words, postal code, house, confirmed mark), kept in the phone as one thing (lib/place.ts). The postal code, the words and the point are read from it.
  const [where, setPlaceNow] = useState<StoredPlace | null>(loadPlace);
  const whereNow = useRef(where);   // the latest place, for code that runs after a wait (the find on open, a delete after its Undo)
  whereNow.current = where;
  const setPlace = (next: StoredPlace | null) => { whereNow.current = next; setPlaceNow(next); if (next) savePlace(next); else clearPlace(); };
  const pin = lock === "customer" ? where?.pin ?? null : null;
  const address = where?.address ?? "";
  const selectedId = where?.id ?? null;
  const lat = where?.lat ?? null;
  const lng = where?.lng ?? null;
  const from = useMemo(() => (lat !== null && lng !== null ? { lat, lng } : null), [lat, lng]);   // where the food goes, confirmed or not: it picks the nearest kitchen
  const [area, setArea] = useState<Area | null>(() => (lock === "customer" ? loadArea() : null));   // #242 D15: a saved kitchen opens the menu before the network answers
  const [areaError, setAreaError] = useState<string | null>(null);
  const [clock, setClock] = useState(() => new Date());   // #321: the kitchen's hours are checked against this, so the menu closes at closing time without a reload
  useEffect(() => {
    if (lock !== "customer") return;
    const t = setInterval(() => setClock(new Date()), 30_000);
    return () => clearInterval(t);
  }, [lock]);
  const shown = shownArea(area, clock);
  const [looking, setLooking] = useState(false);
  const retrying = useRef(false);   // CR-0033: the next kitchens read is a Try again
  const readAgain = () => { retrying.current = true; setMenuTry((n) => n + 1); };
  const [menuError, setMenuError] = useState<string | null>(null);
  const [menuTry, setMenuTry] = useState(0);   // story #637: Try again and the phone coming back online read the menu again
  useEffect(() => {
    const again = () => setMenuTry((n) => n + 1);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, []);
  // The customer app keeps an unfinished order across a refresh (story B1); the demo console and the other apps start fresh.
  const [draft0] = useState(() => (lock === "customer" ? loadDraft() : null));
  const [step, setStep] = useState<Step>(lock === "customer" && takeReturn() ? "account" : draft0 && draft0.step !== "placed" && draft0.step !== "orders" ? draft0.step === "cart" ? "bill" : (draft0.step as Step) : "menu");   // an older draft may hold the cart step: the bill replaced it (H10c)
  // Story 1396, 1415: every screen but the menu (the bill, the tracker, orders, You, Deliver to) adds a Back step, so the phone's Back shows the screen under them; on the menu Back leaves the app (lib/back.ts).
  const stepNow = useRef(step);
  stepNow.current = step;
  const fromBack = useRef<Step | null>(null);
  const lastStep = useRef(step);
  useEffect(() => {
    if (lock !== "customer") return;
    onBackScreen((sc) => { if (sc === stepNow.current) return; fromBack.current = sc as Step; setStep(sc as Step); });
  }, []);
  useEffect(() => {
    if (lock !== "customer") return;
    const stepped = step !== "menu";
    const was = lastStep.current;
    lastStep.current = step;
    if (fromBack.current === step) { fromBack.current = null; return; }
    screenStep(step, stepped, was === "bill" && step === "placed");   // a placed order: Back from the tracker shows the menu, never the bill again
  }, [step]);
  const [cart, setCart] = useState<Cart>(draft0?.cart ?? {});
  const [later, setLater] = useState<Later | null>(null), [forLater, setForLater] = useState(false);   // CR-0147, part 7: a busy kitchen offers a later half hour on the bill; the customer chooses
  const [note, setNote] = useState("");   // story #935: the note for the kitchen is for this order only, never kept
  const [name, setName] = useState(draft0?.name ?? "");
  const [phone, setPhone] = useState(draft0?.phone ?? "");
  const [savedPhone, setSavedPhone] = useState<string | null>(null);   // story 1417 (board BF2): the phone kept on the account; the bill shows it on one line
  const [signInName, setSignInName] = useState("");   // story 1417: the Bill never asks the name; the order takes this one when none is saved
  // Story #551: the phone code at checkout. verified = this user already has a phone linked.
  // Story 829: the phone code is a switch the admin flips (settings row otp_login_on), off until an SMS provider is live. The login wall (Google, or the code) shows to
  // a signed-out customer either way. otpSetting: undefined = not read yet, null = could not be read (then VITE_OTP_GATE, then off).
  const [startTry, setStartTry] = useState(0);   // Try again on the opening or the no-internet screen: the login and both switches are asked afresh
  const [otpSetting, setOtpSetting] = useState<boolean | null | undefined>(undefined);
  useEffect(() => {
    if (lock !== "customer") return;
    const giveUp = setTimeout(() => setOtpSetting((cur) => (cur === undefined ? null : cur)), 4000);   // a slow network never holds the first screen
    const stop = watchStatus(getClient(), "customer", (a) => {   // story #1106: the last read is kept for offline
      if (a) { rememberOtpSetting(a.login.otp); rememberEmailSetting(a.login.email); rememberGoogleSetting(a.login.google); setEmailSetting(a.login.email); setGoogleSetting(a.login.google); }
      setOtpSetting((cur) => a?.login.otp ?? (cur === undefined ? null : cur));
    });
    return () => { clearTimeout(giveUp); stop(); };
  }, [lock, startTry]);
  // Story #1961: the email sign-in switch (settings row email_login_on). It never holds the first screen: until it is read, the last value this phone read stands in.
  const [emailSetting, setEmailSetting] = useState<boolean | null>(null);
  const emailWay = lock === "customer" && emailLoginOn(emailSetting, window.localStorage);
  // CR-0052: Google has its own switch (settings row google_login_on, off by default). Read the same way; with no other way ready the welcome shows Google all the same.
  const [googleSetting, setGoogleSetting] = useState<boolean | null>(null);
  const googleWay = lock === "customer" && googleLoginOn(googleSetting, window.localStorage);
  const wall = lock === "customer";   // the customer app's front door: a signed-out customer meets Google (or the phone code) before the menu
  const gate = lock === "customer" && otpSetting !== undefined && otpLoginOn(otpSetting, import.meta.env, window.localStorage);
  // Story #1959: the mobile way shows only when a code can reach a number (a real sender, or the fixed test code). Asked once when the switch is on; a slow answer never holds the screen.
  const [mobileReady, setMobileReady] = useState<boolean | null | undefined>(undefined);
  // Epic #1953 (emulator on dev, 6 Dec 2026): a failure inside the first wait is asked once more. Once the welcome shows, a late answer waits for the page to
  // come back to the front, and the page asks again while it is hidden, so no button moves while the person looks (rule 23). Gap: a cold start over 4 s.
  useEffect(() => {
    if (!gate) return;
    let done = false, open = false, tries = 0;
    let late: boolean | null = null;
    const finish = (r: boolean) => { done = true; clearTimeout(giveUp); document.removeEventListener("visibilitychange", onShow); setMobileReady(r); };
    const ask = () => {
      tries++;
      void readMobileReady().then((r) => {
        if (done) return;
        if (r === null) { if (!open && tries < 2) ask(); return; }
        if (open) late = r; else finish(r);
      });
    };
    const onShow = () => {
      if (done) return;
      if (document.visibilityState === "hidden") ask();
      else if (late !== null) finish(late);
    };
    const giveUp = setTimeout(() => { open = true; setMobileReady((cur) => (cur === undefined ? null : cur)); }, 4000);
    document.addEventListener("visibilitychange", onShow);
    ask();
    return () => { done = true; clearTimeout(giveUp); document.removeEventListener("visibilitychange", onShow); };
  }, [gate, startTry]);
  const [verified, setVerified] = useState(false);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);   // story #667: null = not asked yet; the first screen waits so a returning customer never sees it flash
  const [email, setEmail] = useState<string | null>(null);
  const [photo, setPhoto] = useState<string | null>(null);   // story #975: the Google photo in the profile circle; none for a phone or guest account
  const [toast, setToast] = useState<string | null>(null);
  // CR-0076: how you pay. The ways that are on, read when the bill opens (what this phone was told last shows until then); the way that was tapped, else the last used one, else cash at the door.
  const [ways, setWays] = useState<Ways | null>(seenWays);
  const [wayPick, setWayPick] = useState<Way | null>(null);
  const [wayLast, setWayLast] = useState<Way | null>(lastWay);
  const way = chosen(ways, wayPick, wayLast);
  const readWays = () => void fetchWays(getClient()).then((w) => { if (w) setWays(w); });
  useEffect(() => { if ((step === "bill" || step === "placed") && lock === "customer") readWays(); }, [step, lock]);   // eslint-disable-line react-hooks/exhaustive-deps
  const pickWay = (w: Way) => { setWayPick(w); if (isOnline(w)) readyGateway(w); };
  // CR-0075: paying for an order that stands. The run opens the app or the payment page and asks our server; "paid" is only ever the order's own word.
  const [payState, setPayState] = useState<PayState | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const payRun = useRef<PayRun | null>(null);
  useEffect(() => {
    if (lock === "customer") saveDraft({ step: step === "account" || step === "deliver" ? "menu" : step, cart, address, name, phone });
  }, [lock, step, cart, address, name, phone]);
  // Saved details come back on the next visit (story B3); what the customer already typed this time is kept.
  useEffect(() => {
    if (lock !== "customer") return;
    ensureSession().then(() => loadProfile(getClient())).then((p) => {
      if (!p) return;
      setName((v) => p.name || v);   // story 1417: a name saved on You wins over the sign-in name
      setPhone((v) => v || p.phone);
      if (isPhone(p.phone)) setSavedPhone(p.phone);
    }).catch(() => {});
  }, [lock]);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [role, setRole] = useState<Role>(lock ?? "customer");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [arrived, setArrived] = useState<Map<string, string>>(new Map());   // story 1182: order id to when Arriving was sent
  // The live list runs for the kitchen, the rider, and the customer while the tracker is on screen.
  // Autopilot (story #53): 'demo' is the offline story played from local data; 'auto' is the autopilot moving a real order.
  const [auto, setAuto] = useState(false);
  const [demo, setDemo] = useState(false);
  const [autoNote, setAutoNote] = useState<string | null>(null);
  const [resumed, setResumed] = useState(false);   // only the customer app (not the demo console) looks once, at load, for an order that is still open
  const live = useLiveOrders(!demo && (auto || role === "kitchen" || role === "rider" || role === "split" || role === "ops" || (role === "customer" && (step === "placed" || step === "orders" || (lock === "customer" && (!resumed || step === "menu"))))), lock === "kitchen" || lock === "rider" ? lock : undefined);
  const { orders, setOrders } = live;
  const sawLoading = useRef(false);
  useEffect(() => {
    if (resumed || lock !== "customer" || demo) return;
    if (live.loading) return void (sawLoading.current = true);
    if (!sawLoading.current) return;   // the first render comes before the load starts
    setResumed(true);
    const open = openOrderToResume(orders);
    if (open && step === "menu" && !placed) {
      setPlaced({ id: open.id, status: open.status, total_paise: open.total_paise, updated_at: open.updated_at, paid_by: open.paid_by ?? null, bill: open.bill ?? null });
      setPlacedAt(open.created_at);
      setStep("placed");
    }
  }, [live.loading, orders, resumed, lock, demo, step, placed]);
  const ops = useOps(!demo && role === "ops", orders);   // the offline story never asks the server
  const [cancelError, setCancelError] = useState<string | null>(null);   // the cancel line under the slip
  const [placedAt, setPlacedAt] = useState(() => new Date().toISOString());
  const [placedLines, setPlacedLines] = useState<{ name: string; qty: number; paise: number }[]>([]);   // what the bill showed, for the slip until the live copy arrives
  // Story #484: a line in order_trace for what this phone did, on the newest order. Fire and forget.
  const track = (event: string, result?: string, text?: string) => {
    try {
      void trace(getClient(), placed?.id ?? orders[0]?.id ?? null, event, result, text);
    } catch { /* no database address (the offline story): no line */ }
  };
  const trackRef = useRef(track);
  trackRef.current = track;
  useEffect(() => {
    if (live.loading) return;
    trackRef.current("app_open", document.visibilityState);
    const seen = () => document.visibilityState === "visible" && trackRef.current("app_visible");
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [live.loading]);
  const inApp = inAppAgent(navigator.userAgent);   // epic 1986: the Play app's WebView has no Notification API; it answers through the bridge
  const [reminder, setReminder] = useState<Alerts>(() => alertsState(inApp ? "default" : typeof Notification === "undefined" ? undefined : Notification.permission, readOff(window.localStorage)));   // story #609: on, off (by the customer), ask, or none (blocked)
  // Epic 1986, W5 and story 1992: in the Play app the switch follows the app's real state, read at start and again each time the page is shown (back from Settings).
  useEffect(() => {
    if (!inApp) return;
    const read = () => { if (document.visibilityState === "visible") void appAlertsPermission().then((p) => setReminder(alertsState(p, readOff(window.localStorage)))); };
    read();
    document.addEventListener("visibilitychange", read);
    return () => document.removeEventListener("visibilitychange", read);
  }, [inApp]);
  // The tracker goes back to the menu when the order it showed has left the list (the other device reset the demo).
  const trackedSeen = useRef(false);
  useEffect(() => {
    if (!placed) return void (trackedSeen.current = false);
    if (orders.some((o) => o.id === placed.id)) trackedSeen.current = true;
    else if (trackedSeen.current && lock !== "customer") {   // story #1014: only the demo console leaves a vanished order; a customer leaves the placed screen by their own tap
      trackedSeen.current = false;
      setPlaced(null);
      setStep("menu");
    }
  }, [orders, placed]);

  const tracked = placed ? orders.find((o) => o.id === placed.id) ?? { status: placed.status, created_at: placedAt, updated_at: placed.updated_at, paid_by: placed.paid_by ?? null } : null;
  // Story #552: paid when the order row says so; a waiting payment that the database moved back to cash (it expired) is failed; a refresh of an online order waits without a clock.
  const trackedPay = tracked as { payment_method?: string | null; paid_at?: string | null } | null;
  const paidNow = !!trackedPay?.paid_at;
  const resumedOnline = payState === null && trackedPay?.payment_method === "online" && !paidNow;
  useEffect(() => {
    if (payState === "waiting" && trackedPay?.payment_method === "cod") setPayState("failed");
  }, [payState, trackedPay?.payment_method]);
  const payWay = wayPick && isOnline(wayPick) ? wayPick : wayLast && isOnline(wayLast) ? wayLast : "upi";   // the way of the order that is being paid
  const checkKey = (order: string) => `gs-checking:${order}`;
  function newRun(order: string, by: Way) {
    payRun.current?.stop();
    return payRun.current = new PayRun(order, {
      create: createPayment, open: (made) => openGateway(made, by, { phone, name: name.trim() || signInName }), wait: (ms) => new Promise((go) => setTimeout(go, ms)),
      check: (id) => Promise.race([checkPaid(id), new Promise<null>((go) => setTimeout(go, 10_000, null))]),   // a call that never answers must not hold the check open
      say: (state, error) => { setPayState(state); setPayError(error); }, paid: () => { setPayError(null); live.again(); },
      now: Date.now, mark: (since) => { try { if (since) localStorage.setItem(checkKey(order), String(since)); else localStorage.removeItem(checkKey(order)); } catch { /* blocked: the check is not kept */ } },
    });
  }
  useEffect(() => {   // the order is paid or over: its check is not kept
    if (placed && tracked && (paidNow || tracked.status !== "placed")) try { localStorage.removeItem(checkKey(placed.id)); } catch { /* blocked */ }
  }, [placed?.id, tracked?.status, paidNow]);
  const payFor = (order: string, by: Way, from: PayState = "ready") => newRun(order, by).pay(from);
  useEffect(() => {   // CR-0196: the app was closed while we asked the bank
    if (!placed || !resumedOnline) return;
    let since = 0;
    try { since = Number(localStorage.getItem(checkKey(placed.id))); } catch { /* blocked */ }
    if (since) void newRun(placed.id, payWay).resume(since);
  }, [placed?.id, resumedOnline]);
  const payNow = () => { if (placed) void payFor(placed.id, payWay, payState ?? "ready"); };
  useEffect(() => {   // back from the UPI app: our server looks in the payment company's books at once
    if ((payState !== "waiting" && payState !== "unsure") || paidNow) return;
    const seen = () => { if (document.visibilityState === "visible") void payRun.current?.back(); };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [payState, paidNow]);
  useEffect(() => {   // another order is on the screen, or none: the old run says nothing more
    if (payRun.current && payRun.current.order !== placed?.id) { payRun.current.stop(); payRun.current = null; setPayState(null); setPayError(null); }
  }, [placed?.id]);
  useEffect(() => () => payRun.current?.stop(), []);
  async function payCash() {
    if (!placed) return;
    setPayError(null);
    const r = await switchToCash(placed.id);
    if (!r.ok) return void setPayError(r.message);
    payRun.current?.stop();
    setPayState(null);
  }
  // One tap allows the local reminder and, where the phone can, the web push (story A7), so the customer hears about placed, ready and delivered with the app closed.
  const [alertsError, setAlertsError] = useState<string | null>(null);
  const ALERTS_FAILED = "Could not turn alerts on. Try again in a minute.";
  const reminderFailed = useRef(false);   // card CR-0028: the last allowReminder() ended in a set-up that did not work (not a no)
  const failAlerts = () => { reminderFailed.current = true; setAlertsError(ALERTS_FAILED); };
  async function allowReminder() {
    let ok = false;
    reminderFailed.current = false;
    setAlertsError(null);
    writeOff(window.localStorage, false);
    const native = inApp ? await appToken(window) : await wrapperToken(window);   // story #554: a phone wrapper registers its native device token and skips Chrome web push
    if (native || inApp) {
      // Review of the train (story 1846): the phone must allow notifications first. In the app this raises the Android popup, or says no at once when it is blocked.
      // Only then is the device token registered and the web push dropped; otherwise the row says Off, nothing is registered and the web subscription stays.
      // Epic 1986, W5: in the Play app the tap asks Android through the bridge (the only ask; none at launch, story 1990).
      const p: NotificationPermission = inApp ? await askAppAlerts() : typeof Notification === "undefined" ? "denied" : await Notification.requestPermission().catch(() => "denied" as NotificationPermission);
      track("push_subscribe", `native_${p}`, typeof Notification === "undefined" ? "no_notification_api" : Notification.permission);
      if (p !== "granted") { setReminder("none"); return false; }
      const device = native ?? (await appToken(window));   // Firebase may hand the token over a moment after the yes
      if (!device || !(await registerNative(device))) return void failAlerts();
      setReminder("on");
      return true;
    }
    await webAlerts("customer", true).then((r) => {
      track("push_subscribe", r, typeof Notification === "undefined" ? "no_notification_api" : Notification.permission);
      if (r === "denied") return setReminder("none");
      if (r === "unsupported") return void Notification.requestPermission().then((p) => setReminder(p === "granted" ? "on" : "none"), () => setReminder("none"));
      if (r === "not_set_up") return void Notification.requestPermission().then((p) => (p === "granted" ? failAlerts() : setReminder("none")), () => setReminder("none"));   // story #661: permission given but the set-up did not work: say so, the switch stays off
      if (r === "failed") return failAlerts();
      ok = true;
      setReminder("on");
    });
    return ok;
  }
  // Story #1049 part 2 (board N0): first open, after the number and before the location, alerts are asked once. Turn on asks the phone's permission and moves on either way; Not now moves on.
  const ASKED_KEY = "gs_alerts_asked";
  const [alertsAsked, setAlertsAsked] = useState(() => { try { return window.localStorage.getItem(ASKED_KEY) === "1"; } catch { return false; } });
  const [askingAlerts, setAskingAlerts] = useState(false);
  const markAsked = () => { try { window.localStorage.setItem(ASKED_KEY, "1"); } catch { /* asked again next visit */ } setAlertsAsked(true); };
  // Story #1116: moves on either way. A permission call that never settles (iPhone Safari outside the home-screen app) must not hold the screen: after 8 s it goes on.
  const ALERTS_WAIT_MS = 8000;
  // Card CR-0028 (review 10 Dec): a set-up that fails after Allow keeps the step, with the line in walnut; Turn on alerts tries again, I'll check the app myself moves on.
  const [firstAlertsFailed, setFirstAlertsFailed] = useState(false);
  async function turnOnFirst() {
    setAskingAlerts(true);
    setFirstAlertsFailed(false);
    reminderFailed.current = false;
    let failed = false;
    try { await Promise.race([allowReminder(), new Promise((go) => setTimeout(go, ALERTS_WAIT_MS))]); failed = reminderFailed.current; } finally { setAskingAlerts(false); if (failed) setFirstAlertsFailed(true); else markAsked(); }
  }
  // Story #1049 part 3 (board NK-A): no kitchen serves this pin. One stored ask per person and pin (area_request_add_v2); nothing is sent from here.
  const [areaAsk, setAreaAsk] = useState<"idle" | "busy" | "done">("idle");
  const [areaAskError, setAreaAskError] = useState<string | null>(null);
  const [focusSearch, setFocusSearch] = useState(false);   // story 1133: Search for my address opens the search with the cursor in it. Story 1530: with the pin map open it is the one search, shown in place of the map until a pick or Back
  const [farPick, setFarPick] = useState<null | { at: Place; pin: string; address: string }>(null);   // story #1128 (board C6b): Confirm on a pin no kitchen reaches; NK-A shows for it, C7 never opens
  const [areaOffer, setAreaOffer] = useState<number | null>(null);   // story #1129: the promise the stored row holds; the letter shows it only when the server said so
  // One ask: the stored row for this account and pin (area_request_add_v2). Answers an error in words, or null. The Rs 100 promise comes back in the answer and the letter shows it only then.
  async function askArea(askPin: string, at: { lat: number; lng: number } | null): Promise<string | null> {
    const { data, error } = await getClient().rpc("area_request_add_v2", { p_pin: askPin, p_lat: at?.lat ?? null, p_lng: at?.lng ?? null });
    const ans = data as { ok?: boolean; message?: string; offer_paise?: number } | null;
    if (!error && ans?.ok) { setAreaOffer(ans.offer_paise && ans.offer_paise > 0 ? ans.offer_paise : null); return null; }
    return ans?.message ?? "Could not set that up. Try again.";
  }
  async function tellMeWhenWeCome() {
    if (!pin) return;
    if (navigator.onLine === false) return setAreaAskError("No internet. Connect and tap again.");
    setAreaAsk("busy");
    setAreaAskError(null);
    const err = await askArea(pin, from);
    if (!err) return setAreaAsk("done");
    setAreaAsk("idle");
    setAreaAskError(err);
  }
  useEffect(() => { setAreaAsk("idle"); setAreaAskError(null); }, [pin]);
  // Story #718 (board L1): a closed kitchen offers one push when it opens. Alerts are allowed first when they are not on yet.
  const [tellMe, setTellMe] = useState<"idle" | "busy" | "done">("idle");
  const [tellMeError, setTellMeError] = useState<string | null>(null);
  async function tellMeWhenOpen() {
    if (shown?.kind === "closed") noteLost(getClient(), { code: "kitchen_closed", stage: "ask", kitchen: shown.id, pin });
    const kitchenId = shown?.kind === "closed" ? shown.id : (menu?.dishes.length === 0 && areaKitchenId) || null;   // closed kitchen (#718), or an open one with no dishes yet (#891, board M7)
    if (!kitchenId) return;
    setTellMe("busy");
    setTellMeError(null);
    const allowed = reminder === "on" || (await allowReminder());
    const { data, error } = allowed ? await getClient().rpc("open_alert_add_v2", { p_kitchen: kitchenId }) : { data: null, error: null };
    const ans = data as { ok?: boolean; message?: string } | null;
    if (allowed && !error && ans?.ok) return setTellMe("done");
    setTellMe("idle");
    setTellMeError(ans?.message ?? (allowed ? "Could not set that up. Try again." : "Allow alerts first."));
  }
  // CR-0174: the question after a meal has its own switch, and a dish that is sold out today can be waited for. Read when it can be seen: on You, and on a menu with a sold-out dish.
  const [choices, setChoices] = useState<AlertChoices | null>(null), [wishError, setWishError] = useState<{ id: string; line: string } | null>(null);
  const soldOut = !!menu?.dishes.some((d) => d.available === false), needChoices = lock === "customer" && !demo && (step === "account" || (step === "menu" && soldOut));
  useEffect(() => { if (needChoices) void readChoices(getClient()).then((c) => { if (c) setChoices(c); }, () => undefined); }, [needChoices]);
  async function setAskHow(on: boolean) {
    const was = choices;
    setAlertsError(null); setChoices((c) => c && { ...c, how: on });
    const no = await askMeHow(getClient(), on).catch(() => "Could not save. Try again.");
    if (no) { setChoices(was); setAlertsError(no); }
  }
  async function setWish(id: string, on: boolean) {
    const put = (yes: boolean) => setChoices((c) => ({ how: c?.how ?? true, dishes: [...(c?.dishes ?? []).filter((x) => x !== id), ...(yes ? [id] : [])] }));
    setWishError(null);
    if (on && reminder !== "on" && !(await allowReminder())) return setWishError({ id, line: "Allow alerts first." });
    put(on);
    const no = await wishDish(getClient(), id, on).catch(() => "Could not save. Try again.");
    if (no) { put(!on); setWishError({ id, line: no }); }
  }
  // Story #609: the switch on You always works. Off: the server row and the browser subscription go and "off" is remembered. On again: subscribe with no prompt (the permission is still granted).
  async function toggleAlerts() {
    if (!inApp && needsHomeScreen(window)) return window.location.assign("/get/");   // CR-0152: an iPhone in Safari adds GoServe to the Home Screen first
    if (reminder === "ask" || reminder === "none") return allowReminder();
    setAlertsError(null);
    if (reminder === "on") {
      const app = await alertsOffNative(window);   // story 1991: in the Android app only its device row goes; it has no web push
      if (app === "failed") return setAlertsError("Could not turn off alerts. Try again.");
      if (app === "off") { writeOff(window.localStorage, true); return setReminder("off"); }
      const r = await turnAlertsOff({
        subscription: async () => (await appWorker("customer")).pushManager.getSubscription(),
        remove: async (endpoint) => ((await forgetPhone("customer", endpoint)) === null ? "failed" : null),
        setOff: (off) => writeOff(window.localStorage, off),
      });
      return r === "off" ? setReminder("off") : setAlertsError("Could not turn off alerts. Try again.");
    }
    writeOff(window.localStorage, false);
    const native = inApp ? await appToken(window) : await wrapperToken(window);   // story 1991: on again in the Android app saves its device row, not a web push
    if (native || inApp) {
      if (!native || !(await registerNative(native))) { writeOff(window.localStorage, true); return setAlertsError(ALERTS_FAILED); }
      return setReminder("on");
    }
    const r = await webAlerts("customer", false);
    if (r === "failed") { writeOff(window.localStorage, true); return setAlertsError(ALERTS_FAILED); }
    setReminder("on");
  }
  // Story #613: alerts already allowed on this phone: at app start and after every sign in or sign out this phone is saved for the current session, so it hears of its orders. Never asks. A save that did not work is tried again (keepAlerts).
  useEffect(() => {
    if (lock !== "customer" || (typeof Notification === "undefined" && !inApp)) return;
    // Epic 1986, W5: in the Play app the re-save is only the device row, read from the app; the WebView has no web push.
    const save = async () => {
      if (inApp) return await saveThisPhone("customer", false);
      let r: Awaited<ReturnType<typeof webAlerts>> = "failed";
      await resaveAlerts(window, async (d) => { const ok = await registerNative(d); r = ok ? "on" : "failed"; return ok; }, async () => { r = await webAlerts("customer", false); });
      return r;
    };
    return keepAlerts("customer", () => !readOff(window.localStorage) && (inApp || Notification.permission === "granted"), () => undefined, save);
  }, [lock]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (lock && lock !== "customer") return;   // story H2: the kitchen, rider and admin apps have nothing to sell
    if (!lock) return void loadMenu(() => fetchMenuRows(), window.localStorage, MENU_KEY, { onLater: setMenu }).then((m) => { setMenu(m); setMenuError(null); }, (e: Error) => setMenuError(e.message));
    if (!pin) return;
    let alive = true;
    setLooking(true);
    if (!retrying.current) setAreaError(null);   // CR-0033 (review 10 Dec): Try again keeps the step and its line while it reads again; a new place starts clean
    retrying.current = false;
    resolveArea(pin, () => fetchKitchens(getClient()), window.localStorage, from ?? undefined)
      .then((found) => { if (alive) { setAreaError(null); setArea(found); } }, () => { if (alive) setAreaError(NO_INTERNET); })
      .finally(() => { if (alive) setLooking(false); });
    return () => { alive = false; };
  }, [lock, pin, from, menuTry]);
  // The menu of the kitchen that serves the pin; a closed kitchen still shows its menu (board 02c). Reads as soon as the kitchen is known,
  // so a saved kitchen (D15, #242) shows its menu before the kitchens read answers.
  useEffect(() => { if (menu?.fromCache) capture("error_shown", { line_key: menu.slow ? "menu_slow" : "menu_offline" }); }, [menu?.fromCache, menu?.slow]);   // story #930: how often the banner shows
  const areaKitchenId = area?.kind === "ok" ? area.kitchen.id : area?.kind === "closed" ? area.id : null;
  // CR-0147, part 7: asked when the bill opens and every 5 minutes while it stands (a half hour does not wait). A choice for a time that is gone falls back to now.
  const offered = useRef<string | null>(null), [offerTick, setOfferTick] = useState(0);
  useEffect(() => {
    if (lock !== "customer" || step !== "bill" || area?.kind !== "ok" || !areaKitchenId) { setLater(null); setForLater(false); return; }
    let on = true;
    const read = () => void readOffer(getClient(), areaKitchenId).then((a) => {
      if (!on) return;
      const l = a && laterOf(a, areaKitchenId);
      setLater((was) => { if (was?.from !== l?.from) setForLater(false); return l && was?.from === l.from ? { ...l, line: was.line } : l ?? null; });
      if (l?.line && offered.current !== `${areaKitchenId}:${l.from}`) { offered.current = `${areaKitchenId}:${l.from}`; keepOffer(getClient(), l.line); }
    }, () => undefined);
    read(); const t = window.setInterval(read, 300_000);
    return () => { on = false; window.clearInterval(t); };
  }, [lock, step, area?.kind, areaKitchenId, offerTick]);
  useEffect(() => {
    if (lock !== "customer" || !areaKitchenId) return;
    let alive = true;
    loadMenu(() => fetchMenuRows(areaKitchenId), window.localStorage, `${MENU_KEY}.${areaKitchenId}`, { onLater: (m) => { if (alive) setMenu({ ...m, kitchen: areaKitchenId }); } })   // story 930: a second read lands, or fails, after the first
      .then((loaded) => { if (alive) { setMenu({ ...loaded, kitchen: areaKitchenId }); setMenuError(null); } }, (e: Error) => { if (alive) setMenuError(e.message); });
    return () => { alive = false; };
  }, [lock, areaKitchenId, menuTry]);
  // Story #619: the kitchen's switch, its hours and its dishes follow live. Any change reads the kitchen and the menu again, quietly (no loading screen).
  const [liveTick, setLiveTick] = useState(0);
  useEffect(() => {
    if (lock !== "customer" || !areaKitchenId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = watchMenu(getClient(), areaKitchenId, () => { clearTimeout(timer); timer = setTimeout(() => setLiveTick((n) => n + 1), 300); });   // one change often writes two rows
    return () => { clearTimeout(timer); stop(); };
  }, [lock, areaKitchenId]);
  useEffect(() => {
    if (liveTick === 0 || lock !== "customer" || !pin || !areaKitchenId) return;
    let alive = true;
    resolveArea(pin, () => fetchKitchens(getClient()), window.localStorage, from ?? undefined).then((found) => { if (alive) setArea(found); }, () => undefined);
    loadMenu(() => fetchMenuRows(areaKitchenId), window.localStorage, `${MENU_KEY}.${areaKitchenId}`, { onLater: (m) => { if (alive) setMenu({ ...m, kitchen: areaKitchenId }); } }).then((loaded) => { if (alive) { setMenu({ ...loaded, kitchen: areaKitchenId }); setMenuError(null); } }, () => undefined);
    return () => { alive = false; };
  }, [liveTick]);   // eslint-disable-line react-hooks/exhaustive-deps
  function choosePlace(next: StoredPlace) {   // a new postal code finds the kitchen again; the same one only moves the point
    openRun.current++; setOpeningMenu(false); setHereError(null);   // a place is chosen: a find that still runs, or one that failed, is over
    if (lock === "customer" && next.pin !== whereNow.current?.pin) {
      capture("address_set", { from: next.lat !== null ? "location" : "typed" });
      setArea(null);
      setMenu(null);
      setMenuError(null);
      ensureSession().then((uid) => getClient().from("customers").upsert({ user_id: uid, pin_code: next.pin, updated_at: new Date().toISOString() }, { onConflict: "user_id" })).catch(() => {});
    }
    const q = askNow.current;
    if (q) {   // story 1548: a place was chosen or confirmed, so the box is answered. A place away from this spot: the spot is remembered for the day (a place at it is a known place by itself)
      if (next.lat === null || next.lng === null || distanceM(q.at, { lat: next.lat, lng: next.lng }) > q.near) saveSpots(withSpot(loadSpots(), q.at, q.moving, new Date()));
      endAsk();
    }
    setPlace(next);
  }
  // Story 976, changed by 1529: the saved addresses. On open the place follows the phone: the saved address it is at, else "Where you are now"; not found, the place stays; the sheet asks only when this phone held no place (story 1547).
  const [saved, setSaved] = useState<SavedAddress[] | null>(null);
  const [addrTried, setAddrTried] = useState(false);   // story #1112: the open is over (the addresses answered or failed, the phone was looked for): until then a signed-in phone with no pin is loading, not new
  const [here, setHere] = useState<Phone | null>(null);
  const [why, setWhy] = useState<LocWhy | null>(null);   // bug 1526: why the phone was not found; null when it was found or not looked for yet
  const [finding, setFinding] = useState(false);   // a tap's find is running: the tapped button says so
  const [sheet, setSheet] = useState(false);   // story #1056, board LO-V1: the sheet "Where to bring your food?", once per app open
  const [known, setKnown] = useState(false);   // story 1529: this customer has confirmed a place once (the mark on the server, a saved address, or a place on this phone): never the first-open screen again
  const marked = useRef(false);
  const savedNow = useRef(saved); savedNow.current = saved;
  const [recents, setRecents] = useState<Recent[]>([]);   // story 1530: "Recently searched", the customer's own rows
  const recentsNow = useRef(recents); recentsNow.current = recents;
  const tapWrite = useRef<Promise<Recent | null>>(Promise.resolve(null));   // story 1609: the write of the last tap in search
  const hereNow = useRef(here); hereNow.current = here;
  const whyNow = useRef(why); whyNow.current = why;
  const [whyTap, setWhyTap] = useState(false);   // story 1610: the cause came from a tap. Too slow, or no cause, shows a box on Deliver to only then
  const cartNow = useRef(cart); cartNow.current = cart;
  // Story 1548: the box "Where should we deliver?". Set while the phone is far from every saved address and every place confirmed before, until a place is chosen.
  // at: the phone's place it asks about. served: a kitchen of ours serves it. moving: the fix said the phone moves fast. near: the near distance used.
  const [ask, setAsk] = useState<null | { at: Place; served: boolean; moving: boolean; near: number }>(null);
  const askNow = useRef(ask); askNow.current = ask;
  const endAsk = () => { askNow.current = null; setAsk(null); };
  const nearGot = useRef<Promise<number> | null>(null);   // the setting address_near_m, read once per app open
  const [near, setNear] = useState(NEAR_M);   // story 1608: the same value for the Deliver to list (its one "here" row)
  const readNear = () => (nearGot.current ??= nearM(getClient()).then((n) => { setNear(n); return n; }));
  // CR-0149 (24 Dec 2026): the kitchen closes under a customer who has not ordered yet. The bill is kept: on the bill one line says when it opens and Place order sleeps, on the menu the closed card
  // stands there. Before (story #1162) the bag was emptied and the customer began again.
  const [closedNote, setClosedNote] = useState<string | null>(null);
  const [pinMap, setPinMap] = useState<null | { center: Place; edit?: SavedAddress; follow?: boolean; guess?: boolean; recent?: Searched; fromAsk?: boolean }>(null);   // fromAsk (CR-0037): opened by Search for my address on the location step   // recent (story 1530): the map was opened from search, so Confirm makes a recent, not a saved address   // story 1037: the one full-screen map, the door for Add new address, Use current location and a tapped search result
  const [settingUp, setSettingUp] = useState(false);   // story 1384 (board A1e): the first Save address; the location slip waits with the rider until the kitchen is found
  useEffect(() => { if (areaError || area?.kind === "none") setSettingUp(false); }, [areaError, area]);   // a failed read or no kitchen here ends it, so a later change of place never shows it again
  useEffect(() => {
    if (!closedNote) return;
    const off = () => { if (document.querySelector(".ui-told-band")) setClosedNote(null); };   // story 1540: only a tap while the line is on screen (the menu) uses it up; a line set on Deliver to waits for the menu
    window.addEventListener("pointerdown", off, { capture: true });
    return () => window.removeEventListener("pointerdown", off, { capture: true });
  }, [closedNote]);
  // Where the map opens when nothing says otherwise: the phone, else the picked address, else the kitchen whose menu shows (story 1502), else the city centre.
  // Story 1994: the last two are guesses (a Kota customer confirmed a Delhi kitchen's point), so the map does not confirm them until the customer moves it.
  const mapStart = (): { center: Place; guess: boolean } => {
    const row = (saved ?? []).find((r) => r.id === selectedId);
    const k = area?.kind === "ok" ? area.kitchen : null;
    if (here) return { center: here, guess: false };
    if (row && row.lat !== null && row.lng !== null) return { center: { lat: row.lat, lng: row.lng }, guess: false };
    return { center: k && typeof k.lat === "number" && typeof k.lng === "number" ? { lat: k.lat, lng: k.lng } : CITY_CENTRE, guess: true };
  };
  // CR-0081 (owner, 24 Dec 2026), menu first: the phone's place, or a search result, opens the menu at that point. It is not confirmed and not saved: the bill asks for the map
  // and the house line before an order. The postal code is our own table's; a point outside it takes the code of the address that was read; with neither, the map asks.
  const hereAt = useRef<{ at: Place; hit?: PlaceHit } | null>(null);
  // "Where you are now" is said only while the phone is still there. A week later, or in another part of the city, the held point is only an address.
  const stillHere = isHere(where) && !!here && !!from && distanceM(here, from) - Math.min(here.accuracy ?? 0, ROUGH_M) <= Math.max(near, NEAR_M);
  const hereNear = where?.near?.split(",")[0].trim() ?? "", billPlace = stillHere ? [HERE, hereNear].filter(Boolean).join(" · ") : where?.near || HERE;   // on the bill the same point says both: where, and that it is not yet confirmed
  const mapNow = useRef(pinMap); mapNow.current = pinMap;
  const searched = useRef<{ typed: string; hit: PlaceHit } | null>(null);   // the search result this phone's place came from
  const [hereError, setHereError] = useState<string | null>(null);
  const ADDRESS_MS = 4000;   // the address service gets four seconds; then our own table's answer, or the map, goes on
  const openRun = useRef(0);   // only the newest tap counts: a slow postal code never takes the place of what the customer picked after it
  const [openingMenu, setOpeningMenu] = useState(false);
  // CR-0081. A place picked from the search is a point; the phone's own reading is one only when it is fine enough. A rough one ("Approximate") can lie in another kitchen's area,
  // so it opens the map there and the customer sets the pin.
  async function openMenuAt(at: Place & { accuracy?: number | null }, hit?: PlaceHit) {
    const me = ++openRun.current;
    if (!hit) setHere({ speed: null, accuracy: null, ...at });   // the phone was just found: the menu may say "Where you are now"
    if (!hit && tooRough(at.accuracy)) return setPinMap({ center: at });
    hereAt.current = { at, hit };
    setHereError(null);
    setOpeningMenu(true);
    const looked = hit ? null : inTime(findAddress(at.lat, at.lng), ADDRESS_MS, null);
    const near = hit?.pin || (await readNearestPin(at, undefined));
    const pin = near || (near === null && !hit ? "" : (await looked)?.pin) || "";
    if (me !== openRun.current) return;
    setOpeningMenu(false);
    if (!pin && near === null) return setHereError(NO_INTERNET);   // our own table could not be read: the same tap tries again
    setHereError(null);
    if (!pin) return setPinMap({ center: at });
    setSettingUp(true);
    hereAt.current = null;
    if (hit) return choosePlace({ address: [hit.name, hit.address].filter(Boolean).join(", "), pin, lat: at.lat, lng: at.lng, house: "", landmark: "", confirmed: false, id: null });
    choosePlace(herePlace(at, pin));
    const words = (await looked)?.address;   // the words come after the menu, so the menu never waits for a map service
    const cur = whereNow.current;
    if (words && cur && isHere(cur) && cur.lat === at.lat && cur.lng === at.lng) setPlace({ ...cur, near: words });
  }
  const openAtStart = (edit?: SavedAddress) => setPinMap({ ...mapStart(), edit, follow: true });   // story 1502: an open the person did not aim follows the phone's place once
  const confirmOnMap = () => {   // story 1532: the Bill's "Confirm on the map". An old saved row with no pin gets its pin; any other place opens the map at its point
    const row = (saved ?? []).find((r) => r.id === selectedId);
    if (row) return hasPoint(row) ? setPinMap({ center: { lat: row.lat!, lng: row.lng! }, edit: row }) : openAtStart(row);
    if (from) setPinMap({ center: from, recent: searched.current && distanceM(from, searched.current.hit) < 1 ? searched.current : undefined }); else openAtStart();   // a searched place stays a searched place: it becomes a recent, never "Home"
  };
  const opened = useRef(false);
  const held = () => stepNow.current === "bill" || stepNow.current === "placed" || stepNow.current === "orders";   // story #1014: a customer on the Bill or the tracker is never pulled
  function useSaved(a: SavedAddress, touch: boolean) {   // story 1532: a saved address with its pin is a confirmed place; an old row with no pin must be confirmed on the map
    choosePlace({ address: a.address, pin: a.pin, lat: a.lat, lng: a.lng, house: a.house ?? "", landmark: a.landmark ?? "", confirmed: hasPoint(a) && hasHouse(a), id: a.id });   // no house line: the rider would stand at a gate. The bill asks for it, with the old words in the field
    if (touch) {
      const at = new Date().toISOString();
      setSaved((cur) => (cur ?? []).map((r) => (r.id === a.id ? { ...r, last_used_at: at } : r)));
      void touchAddress(getClient(), a.id);
    }
  }
  const pickRow = (a: SavedAddress) => { if (!hasPoint(a)) return openAtStart(a); useSaved(a, true); setSheet(false); setStep("menu"); };   // a row with no pin cannot be picked: the tap sets its pin
  function markOnce() {   // story 1529: the mark on the server, set once
    setKnown(true);
    if (marked.current) return;
    marked.current = true;
    ensureSession().then((uid) => markPlace(getClient(), uid)).catch(() => {});
  }
  // Stories 1529 and 1526: look for the phone. By itself the app uses only a permission given before; a tap asks. Not found: the cause is kept, for the true line.
  async function find(tap: boolean): Promise<Phone | null> {
    if (tap) setFinding(true);
    const r = await findPhone(tap, whyNow.current);
    if (tap) setFinding(false);
    if (typeof r === "string") { setHere(null); setWhy(r); setWhyTap(tap); return null; }
    setHere(r); setWhy(null); setSheet(false); void readNear();
    return r;
  }
  // Story 1529, changed by 1548: the place follows the phone only to a saved address. Inside the near distance of one: that address, with no word. A cart in progress
  // never moves to another kitchen by itself. Away from every known place the place stays and the box asks (story 1548): it never becomes "Where you are now" by itself.
  // pick false (a return to the app after a find that worked): the place is not moved, only the box is looked at.
  // tap (the customer tapped "Use my current location" on the sheet): he has chosen, so far from every known place the pin map opens at once, never the box (no second ask).
  async function follow(at: Phone, pick = true, tap = false) {
    if (held()) return;
    const c = getClient();
    const near = await readNear(), was = whereNow.current;
    const row = hereRow(savedNow.current ?? [], at, near);   // story 1608: the same row the Deliver to list calls "here"
    if (row) {
      endAsk();   // the phone is at a saved address: nothing to ask
      const next: StoredPlace = { address: row.address, pin: row.pin, lat: row.lat, lng: row.lng, house: row.house ?? "", landmark: row.landmark ?? "", confirmed: hasHouse(row), id: row.id };
      if (!pick || was?.id === row.id || (was && !(await cartFits(was, next)))) return;
      if (!held()) choosePlace(next);
      return;
    }
    if (!was) {   // this phone holds no place (the last address was deleted, a new phone): where the phone is, as before, so there is a menu. Not confirmed and not saved: the order waits for the map
      const pin = pick ? await nearestPin(at, undefined) : "";
      if (pin && !held() && !whereNow.current) choosePlace(herePlace(at, pin));
      return;
    }
    // Story 1548. A rough fix raises no box, and a known place the fix could be at counts as near: a saved address, a confirmed recent, or the confirmed place this phone holds (story 1530).
    const slack = at.accuracy ?? 0;
    const close = (p: { lat: number | null; lng: number | null }) => p.lat !== null && p.lng !== null && distanceM(at, { lat: p.lat, lng: p.lng }) - slack <= near;
    const known = !!nearSaved(savedNow.current ?? [], at, near, slack) || recentsNow.current.filter((r) => r.confirmed).some(close) || close(was);   // CR-0081: the held place counts, confirmed or not yet: the box stays quiet while the phone is still there with or without an id: the saved rows may not have been read (a bad network)
    if (tap && !known) { endAsk(); return void setPinMap({ center: { lat: at.lat, lng: at.lng } }); }
    if (slack > ROUGH_M) return;   // a rough read raises no box and ends none
    if (known || answered(loadSpots(), at, near, new Date(), slack)) return endAsk();
    if (askNow.current && distanceM(askNow.current.at, at) <= near) return;   // the box is already up for this spot: nothing is read again
    // Do we deliver there? Our own postal code table and our own kitchens: no map service. A read that fails (a bad network), of the kitchens or of the postal code,
    // counts as served: the button is greyed only on a true "no"; the pin map then says what is true.
    const [pin, all] = await Promise.all([readNearestPin(at, undefined), fetchKitchens(c).catch(() => null)]);
    const served = !all || pin === null || chooseKitchen(all, pin, at).kind !== "none";
    if (!held() && whereNow.current === was) setAsk({ at: { lat: at.lat, lng: at.lng }, served, moving: (at.speed ?? 0) >= MOVING_MPS, near });
  }
  // A cart belongs to one kitchen. True when there is no cart, or both places are served by the same kitchen. A lookup that fails is "no".
  async function cartFits(cur: StoredPlace, next: StoredPlace): Promise<boolean> {
    if (!Object.values(cartNow.current).some((q) => q > 0)) return true;
    const all = await fetchKitchens(getClient()).catch(() => null);
    const kitchenOf = (p: StoredPlace) => { const a = chooseKitchen(all ?? [], p.pin, p.lat !== null && p.lng !== null ? { lat: p.lat, lng: p.lng } : undefined); return a.kind === "ok" ? a.kitchen.id : a.kind === "closed" ? a.id : null; };
    return !!all && kitchenOf(cur) === kitchenOf(next);
  }
  const lookAgain = useRef(() => {});
  lookAgain.current = () => {
    if (document.visibilityState !== "visible" || finding || !opened.current || !addrTried) return;
    if (whyNow.current) return void find(false).then((at) => at && follow(at));
    // Story 1548: a find that worked is made again too, with no ask: the customer may be somewhere new. The place is not moved; a read that fails keeps the last known place.
    void findPhone(false).then((at) => { if (typeof at !== "string") { setHere(at); void follow(at, false); } });
  };
  useEffect(() => {   // back in the app (from the phone's settings, from another app): the phone is looked for again, with no tap and no ask.
    if (lock !== "customer") return;
    const back = () => lookAgain.current();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [lock]);
  useEffect(() => {
    if (lock !== "customer" || signedIn !== true || opened.current) return;
    opened.current = true;
    (async () => {
      const c = getClient();
      const [list, mark] = await Promise.all([listAddresses(c), placeMark(c).catch(() => false), listRecents(c).then((r) => { recentsNow.current = r; setRecents(r); }, () => undefined)]);   // the ref at once (story 1548): the find below looks at the recents before the next render
      const rows = list ?? [];
      if (list) { setSaved(list); savedNow.current = list; }
      marked.current = mark;
      if (rows.length > 0) markOnce();   // a saved address is a place confirmed once (customers from before the mark)
      else if (mark || whereNow.current) setKnown(true);
      if (!mark && rows.length === 0 && !whereNow.current) return;   // a new customer: the first-open screen, and the phone is asked on the tap
      // Story 1530: the screen does not wait for the find (up to 5 s). What is known shows now: the place on this phone, else the address used last (a row with no pin is skipped).
      const chosen = !!whereNow.current;   // story 1547: this phone holds a place at the open. Then the sheet never opens by itself: the place stays and nothing is shown
      const row = chosen || held() ? null : lastUsed(rows.filter(hasPoint));
      if (row) useSaved(row, false);
      setAddrTried(true);
      const at = await find(false);   // one find by itself per app open; found, the place follows the phone
      if (at) return await follow(at);
      if (!held() && rows.length > 0 && !chosen) setSheet(true);   // only a phone with no place (a new phone: the address used last is offered, the customer says where)
    })().catch(() => undefined).finally(() => setAddrTried(true));
  }, [signedIn]);   // eslint-disable-line react-hooks/exhaustive-deps
  async function saveNew(pl: { pin: string; address: string; label?: string; from?: Place; house?: string; landmark?: string }, open: () => boolean = () => true): Promise<null> {
    const row = await addAddress(getClient(), { label: pl.label || "Home", address: pl.address, pin: pl.pin, lat: pl.from?.lat ?? null, lng: pl.from?.lng ?? null, house: pl.house, landmark: pl.landmark });
    markOnce();   // story 1529: "Confirm & proceed" was tapped; the first-open screen never shows again
    if (row) setSaved((cur) => [row, ...(cur ?? [])]);
    if (!open()) return null;   // he went back while it was being saved: the address is in his list, and what he does now stays as it is
    if (row) useSaved(row, false);
    else choosePlace({ address: pl.address, pin: pl.pin, lat: pl.from?.lat ?? null, lng: pl.from?.lng ?? null, house: pl.house ?? "", landmark: pl.landmark ?? "", confirmed: !!pl.from, id: null });   // story 1532: the save failed; the place the customer confirmed stays, with its point
    setStep((s) => (s === "bill" ? "bill" : "menu"));   // "Confirm on the map" from the Bill comes back to the Bill
    return null;
  }
  // Story 1530 (owner, 15 Nov 2026): a place picked from search and confirmed on the pin map is the place now and becomes a recent, never a saved address.
  // The recent holds the tapped result's own name and address, the confirmed point and a postal code (the result's, ours from nearest_pin, or the one typed on the sheet). Owner, 17 Nov 2026; loan: undo recent_drop_ola().
  function useSearched(a: Saved, s: Searched) {
    markOnce();
    choosePlace({ address: a.address, pin: a.pin, lat: a.from.lat, lng: a.from.lng, house: a.house, landmark: a.landmark, confirmed: true, id: null });
    setStep((st) => (st === "bill" ? "bill" : "menu"));
    void (async () => {
      const tapped = s.row ?? (await tapWrite.current);   // the row he tapped: from the recent list, or the search tap just made
      const list = tapped ? [tapped, ...recentsNow.current.filter((r) => r.id !== tapped.id)] : recentsNow.current;
      const pin = a.pinTyped && isPin(a.pin) ? a.pin : ((await nearestPin(a.from, undefined)) || (isPin(a.pin) ? a.pin : ""));   // the pin the customer typed wins; else our table's; else the geocode's pin for the point (the place's own pin)
      const row = await keepRecent(getClient(), list, { ...recentWords(s.typed, s.hit, a, tapped ?? undefined), pin, lat: a.from.lat, lng: a.from.lng, house: a.house, landmark: a.landmark, source: tapped?.source ?? (s.hit ? (s.hit.from === "own" ? "own" : "ola") : null) }, true, tapped?.id);
      if (row) setRecents((cur) => [row, ...cur.filter((r) => r.id !== row.id)].slice(0, RECENTS_MAX));
    })().catch(() => undefined);
  }
  // Story 1609 (owner, 17 Nov 2026): a tap on a search result is kept as the customer's own recent at once, marked not confirmed; Confirm on the map updates that row.
  // The tap's write is kept in tapWrite: a Confirm made fast waits for it, so Confirm updates the tapped row and never adds a second one (reviewer, #1615).
  function tapRecent(h: PlaceHit, typed: string) {
    tapWrite.current = (async () => {
      const pin = h.pin || (await nearestPin(h, undefined)) || "";
      const row = await keepRecent(getClient(), recentsNow.current, { ...recentWords(typed, h, { house: "", landmark: "", area: "" }), pin, lat: h.lat, lng: h.lng, house: "", landmark: "", source: h.from === "own" ? "own" : "ola" }, false);
      if (row) setRecents((cur) => [row, ...cur.filter((r) => r.id !== row.id)].slice(0, RECENTS_MAX));
      return row;
    })().catch(() => null);
  }
  function pickRecent(r: Recent) {   // a recent is a confirmed place with its point; the tap makes it the newest
    if (!r.confirmed) {   // story 1609 (reviewer, #1615): a recent only tapped in search opens the pin map at its point; the place changes only on Confirm, which updates this row
      setFocusSearch(false); setSheet(false);
      setPinMap({ center: { lat: r.lat, lng: r.lng }, follow: false, recent: { typed: r.name, hit: null, row: r } });
      return;
    }
    const used_at = new Date().toISOString();
    choosePlace({ address: r.address, pin: r.pin, lat: r.lat, lng: r.lng, house: r.house, landmark: r.landmark, confirmed: true, id: null });
    setRecents((cur) => [{ ...r, used_at }, ...cur.filter((x) => x.id !== r.id)]);
    void touchRecent(getClient(), r.id);
    setFocusSearch(false); setPinMap(null); setSheet(false); setStep("menu");
  }
  async function saveEdit(id: string, a: { pin: string; address: string; label: string; from: Place; house: string; landmark: string }) {   // story #1051: the same row, the new words and the new pin
    const v = { label: a.label, address: a.address, pin: a.pin, lat: a.from.lat, lng: a.from.lng, house: a.house, landmark: a.landmark };
    if (!(await editAddress(getClient(), id, v).catch(() => false))) return NOT_SAVED;
    setSaved((cur) => (cur ?? []).map((r) => (r.id === id ? { ...r, ...v } : r)));
    if (id === selectedId) choosePlace({ address: v.address, pin: v.pin, lat: v.lat, lng: v.lng, house: v.house, landmark: v.landmark, confirmed: true, id });   // story 1532: the picked address keeps its point after an edit
    return null;
  }
  async function dropSaved(id: string) {
    if (!(await removeAddress(getClient(), id))) return;
    const rest = (savedNow.current ?? []).filter((r) => r.id !== id);
    setSaved(rest);
    const was = whereNow.current;
    if (id !== was?.id) return;
    const next = lastUsed(rest);
    if (next) return void useSaved(next, false);
    // Story 1529: the last address is gone. The customer stays on Deliver to, never the first-open screen: the place is where the phone is, or none (then the cart goes with the kitchen).
    const at = hereNow.current;
    const pin = at ? await nearestPin(at, undefined) : "";
    if (!at || !pin) return void changeArea();
    const here = herePlace(at, pin);
    if (!(await cartFits(was, here))) clearBill();   // review of PR 1539: the app chose this place, not the customer, so the cart of the old kitchen is not moved to another kitchen; story 1540: the menu says the bill was cleared
    choosePlace(here);
  }
  function changeArea() {
    setPlace(null);
    setArea(null);
    setMenu(null);
    clearBill();
  }
  const clearBill = () => { if (Object.values(cartNow.current).some((q) => q > 0)) setClosedNote(BILL_CLEARED_LINE); setCart({}); };   // story 1540: a bill is never cleared without a word

  // One tap for the kitchen and the rider: a status step or an event, sent as that role. The answer's updated_at decides which copy is newer.
  // Returns null when it worked, or the error code. The offline demo changes the local copy only and sends nothing.
  async function act(order: Order, action: { kind: "status"; to: string } | RiderAction, actor: "kitchen" | "rider", method?: DoorMethod): Promise<{ code: string; message: string } | null> {
    if (demo) {
      setOrders((cur) => mergeOrder(cur, { ...order, status: action.kind === "status" ? action.to : order.status, updated_at: new Date().toISOString(), ...(method ? { paid_by: method } : {}) }));
      if (action.kind === "event") setArrived((cur) => new Map(cur).set(order.id, cur.get(order.id) ?? new Date().toISOString()));
      return null;
    }
    setBusyId(order.id);
    live.setError(null);
    pushTrail(`${actor}: ${action.kind === "status" ? action.to : action.event}`);
    try {
      const deps = { orderId: order.id };
      const { order: saved } = action.kind === "status" ? await changeStatus({ ...deps, to: action.to, method }, actDeps()) : await addEvent({ ...deps, event: action.event }, actDeps());
      setOrders((cur) => mergeOrder(cur, { ...order, status: saved.status, updated_at: saved.updated_at, paid_by: saved.paid_by ?? method ?? order.paid_by ?? null }));
      if (action.kind === "event") setArrived((cur) => new Map(cur).set(order.id, cur.get(order.id) ?? new Date().toISOString()));
      return null;
    } catch (e) {
      // "Already done" for Arriving means an earlier tap went through (the page may have been reloaded): that is success, not an error.
      if (e instanceof PlaceError && e.code === "already_done") {   // story 1262: for Delivered a second tap changes nothing; the first way it was paid stands
        if (action.kind === "event") setArrived((cur) => new Map(cur).set(order.id, cur.get(order.id) ?? new Date().toISOString()));
        if (action.kind === "status" && action.to === "delivered") {   // the first answer may have been lost: read the order again and show how it was really paid
          const { data } = await getClient().from("orders").select("id,status,updated_at,paid_by").eq("id", order.id);
          const row = (data as { id: string; status: string; updated_at: string; paid_by: string | null }[] | null)?.find((r) => r.id === order.id);
          if (row) setOrders((cur) => mergeOrder(cur, { ...order, status: row.status, updated_at: row.updated_at, paid_by: row.paid_by }));
        }
        return null;
      }
      if (e instanceof PlaceError && e.code === "method_off") loadRiderMethods();   // the setting changed under the rider: the UPI button and the QR go with it
      let message = e instanceof Error ? e.message : "Something went wrong. Please try again.";
      if (actor === "rider") {   // story 1794: a tap made a moment before the admin cancelled gets the true line, never a code or "Try again"
        const { data } = await getClient().from("orders").select("id,status,updated_at,cancelled_by").eq("id", order.id);
        const row = (data as { id: string; status: string; updated_at: string; cancelled_by: string | null }[] | null)?.find((r) => r.id === order.id);
        if (row?.status === "cancelled" && row.cancelled_by === "admin") { setOrders((cur) => mergeOrder(cur, { ...order, status: row.status, updated_at: row.updated_at, cancelled_by: row.cancelled_by })); message = "This order was cancelled."; }
      }
      pushTrail(`error: ${message}`);
      if (!(actor === "rider" && e instanceof PlaceError && e.code === "code_required")) live.setError(message);   // story 1669: the rider's sheet says it, not a red line under the header
      return { code: e instanceof PlaceError ? e.code : "unknown", message };
    } finally {
      setBusyId(null);
    }
  }

  // CR-0108: the kitchen's no, with a reason of the list. Returns null when it worked, or the error line. A dish that is sold out leaves the menu in the same call.
  async function decline(order: Order, code: NoCode, dishes: string[], words: string): Promise<string | null> {
    const names = order.items.filter((i) => dishes.includes(i.menu_item_id)).map((i) => i.name), reason = customerReads(code, [...new Set(names)], words) ?? "";
    const gone = () => setOrders((cur) => mergeOrder(cur, { ...order, status: "cancelled", cancelled_by: "kitchen", cancel_reason: reason, updated_at: new Date().toISOString() }));
    if (demo) { gone(); return null; }
    setBusyId(order.id);
    live.setError(null);
    pushTrail("kitchen: declined");
    try { const failed = await sayNo(getClient(), order.id, code, dishes, words); if (!failed) gone(); return failed; }
    catch { return "Could not save. Try again."; }
    finally { setBusyId(null); }
  }

  // The autopilot looks at the newest open order, does its next step, and waits. It stops after Delivered or when tapped again.
  // If the server cannot be reached it falls back to the offline story.
  const latest = useRef({ orders, arrived, loading: live.loading, failed: live.error, act });
  latest.current = { orders, arrived, loading: live.loading, failed: live.error, act };
  useEffect(() => {
    if (!auto) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      const { orders: list, arrived: seen, loading, failed, act: doAct } = latest.current;
      if (loading) return void (timer = setTimeout(tick, AUTOPILOT_MS));
      const order = list.find((o) => o.status !== "delivered");
      const step = order && nextAutoAction(order.status, seen.has(order.id));
      if (!order && failed) {   // no order and the list could not be read: the network is down
        startOffline();
        return void (timer = setTimeout(tick, AUTOPILOT_MS));
      }
      if (!order || !step) {
        setAuto(false);
        setAutoNote(order ? null : "Place an order first.");
        return;
      }
      const failure = await doAct(order, step.kind === "status" ? { kind: "status", to: step.to } : { kind: "event", event: step.event, label: "" }, step.actor);
      if (!alive) return;
      if (failure?.code === "network") startOffline();   // the loop goes on, now with the local copy
      else if (failure) {   // any other refusal (kill switch, inactive webhook): stop, and keep the reason where the founder looks
        setAutoNote(failure.message);
        return void setAuto(false);
      }
      timer = setTimeout(tick, AUTOPILOT_MS);
    };
    timer = setTimeout(tick, AUTOPILOT_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [auto]);

  function startOffline() {
    const o = demoOrder();
    live.setError(null);
    setDemo(true);
    setOrders([o]);
    setArrived(new Map());
    setPlaced({ id: o.id, status: o.status, total_paise: o.total_paise, updated_at: o.updated_at });
    setStep("placed");
    setRole("customer");
    setAutoNote(null);
    setAuto(true);
  }
  function toggleAuto() {
    pushTrail(auto || demo ? "autopilot off" : "autopilot on");
    setAutoNote(null);
    if (auto || demo) {   // tapped again: stop, and leave the demo
      setAuto(false);
      if (demo) {
        setDemo(false);
        setOrders([]);
        setPlaced(null);
        setStep("menu");
        setArrived(new Map());
      }
    } else if (!navigator.onLine) startOffline();
    else setAuto(true);
  }


  // Story D2: the rider card appears once a rider has the order; the database answers only for this customer's own order.
  const [rider, setRider] = useState<RiderCard | null>(null);
  const riderStatus = tracked?.status;
  useEffect(() => {
    if (!placed || demo || (riderStatus !== "ready" && riderStatus !== "out_for_delivery")) return void setRider(null);
    let alive = true;
    void fetchRiderCard(placed.id).then((r) => { if (alive) setRider(r); }).catch(() => undefined);
    return () => { alive = false; };
  }, [placed?.id, riderStatus, demo]);

  // Stories 1658, 1660: the support number is read when an order is open (foot of a finished order, Help in the head). A failed read, or no number: no button.
  const [fromHistory, setFromHistory] = useState(false);   // story 1745: an order opened from History goes back to History
  useEffect(() => { if (step === "menu" || step === "bill") setFromHistory(false); }, [step]);
  const [orderSupport, setOrderSupport] = useState<string | null>(null);
  useEffect(() => {
    if (!placed || demo) return void setOrderSupport(null);
    let alive = true;
    readSupportPhone(getClient()).then((n) => alive && setOrderSupport(n), () => alive && setOrderSupport(null));
    return () => { alive = false; };
  }, [placed?.id, demo]);

  // Story #691 (boards T2, T3): On the way, the rider's place comes from the order_tracking row (read now, again on every realtime event and every 10 s, the rider's ping rhythm).
  const [riderPoint, setRiderPoint] = useState<Tracked | null>(null);   // story 1497: the rider's place and the order's own drop point, both from the order's row
  const onTheWay = !!placed && !demo && riderStatus === "out_for_delivery";
  useEffect(() => {
    if (!onTheWay || !placed) return void setRiderPoint(null);
    const c = getClient();
    let alive = true;
    const read = () => void readRider(c, placed.id).then((p) => { if (alive && p) setRiderPoint(p); }).catch(() => undefined);   // a failed read keeps the last place
    read();
    const stop = watchRider(c, placed.id, read);
    const tick = setInterval(read, LOCATION_EVERY_MS);
    return () => { alive = false; stop(); clearInterval(tick); };
  }, [placed?.id, onTheWay]);
  // Story #1015 (board E2a): the delivery time is the server's. Read now, again on every realtime event of the tracking row and every 30 s; a failed read keeps the last answer.
  const [eta, setEta] = useState<Eta | null>(null);
  const etaLive = !!placed && !demo && !!riderStatus && riderStatus !== "delivered" && riderStatus !== "cancelled";
  useEffect(() => {
    if (!etaLive || !placed) return void setEta(null);
    const c = getClient();
    let alive = true;
    const read = () => void readEta(c, placed.id).then((e) => { if (alive && e) setEta(e); }).catch(() => undefined);
    read();
    const stop = watchRider(c, placed.id, read, "eta");
    const tick = setInterval(read, 30_000);
    return () => { alive = false; stop(); clearInterval(tick); };
  }, [placed?.id, etaLive]);
  // Story 1507 (board ST1): when each step of this order happened. Read on open and again on each new status (every status writes its event first);
  // a failed read keeps the last known times. A reload, a second device or a week away reads the same rows.
  const [stepTimes, setStepTimes] = useState<{ id: string; at: StepTimes } | null>(null);
  const stepOrder = placed?.id ?? null, stepStatus = tracked?.status ?? null;
  useEffect(() => {
    if (!stepOrder || !stepStatus) return;   // a new status means a new event: read again
    let alive = true;
    void readStepTimes(getClient(), stepOrder).then((at) => { if (alive && at) setStepTimes({ id: stepOrder, at }); }).catch(() => undefined);
    return () => { alive = false; };
  }, [stepOrder, stepStatus]);
  // Story #922: the rider tapped Arriving. Read now, again on every realtime event and every 30 s (a missed event heals itself); a reload or a second device reads it on open.
  const [atDoor, setAtDoor] = useState(false);
  useEffect(() => {
    if (!onTheWay || !placed) return void setAtDoor(false);
    const c = getClient();
    let alive = true;
    const read = () => void readArriving(c, placed.id).then((yes) => { if (alive && yes) setAtDoor(true); }).catch(() => undefined);   // a failed read keeps what is shown
    read();
    const stop = watchArriving(c, placed.id, read);
    const tick = setInterval(read, 30_000);
    return () => { alive = false; stop(); clearInterval(tick); };
  }, [placed?.id, onTheWay]);
  const riderTrack: Track | undefined = onTheWay && riderPoint ? { you: riderPoint.you, rider: riderPoint.rider, name: rider?.name ?? "Your rider", phone: rider?.phone ?? null } : undefined;

  // A tap on a slip of "Your orders" opens it as the tracker or the delivered screen (story H10d).
  function openOrder(o: Order) {
    if (cancelKind(o) === "declined") { markDeclinedSeen(o.id); setSeenDeclined(declinedSeen()); }   // story 1895: "Order not taken" is told once
    setPlaced({ id: o.id, status: o.status, total_paise: o.total_paise, updated_at: o.updated_at, paid_by: o.paid_by ?? null });
    setPlacedAt(o.created_at);
    setStep("placed");
  }
  // A tap on an alert: the order it speaks of (also to rate it), or the dish that is back. It waits for the list, then goes there once.
  const [link, setLink] = useState<{ order?: string; rate?: string; dish?: string } | null>(null);
  useAlertLink(lock === "customer" ? "customer" : undefined, setLink);
  useEffect(() => {
    const o = link && orders.find((x) => x.id === (link.order ?? link.rate));
    if (o) { setLink(null); openOrder(o); }
    else if (link?.dish && step !== "menu") setStep("menu");
  }, [link, orders]);   // eslint-disable-line react-hooks/exhaustive-deps
  const openOrderNow = orders.find((o) => !["delivered", "cancelled"].includes(o.status));
  // Story 1895 (board G2): the live order is a glass capsule on the menu, not a tag on You. The newest open order, else a declined one not yet opened.
  const [seenDeclined, setSeenDeclined] = useState(() => declinedSeen());
  const capsuleRow = lock === "customer" && step === "menu" ? capsuleOrder(orders, seenDeclined, Date.now(), (id) => { try { return !!localStorage.getItem(checkKey(id)); } catch { return false; } }) : null;
  const capsuleChecking = !!capsuleRow && capsuleRow.status === "placed" && unpaidOnline(capsuleRow);
  const capsuleDeclined = capsuleRow?.status === "cancelled";
  const capsuleLive = useCapsuleLine(getClient, capsuleRow?.id ?? null, capsuleRow?.status ?? "placed", rider?.name ?? null, !!capsuleRow && !capsuleDeclined && !capsuleChecking && !demo);
  const capsuleSays = capsuleChecking ? CHECKING_LINE : capsuleDeclined ? capsuleView("cancelled", { kind: "working" }, false, null, true) : capsuleLive;
  const capsule = capsuleRow && capsuleSays
    ? <OrderCapsule line={capsuleSays} onOpen={() => openOrder(capsuleRow)} /> : null;
  // "Forget me on this phone": what this phone remembers is wiped and the session ends.
  // Story 1594: this phone's row and the browser's subscription end before the sign-out (signOutHere, lib/supabase.ts).
  async function forgetMe() {
    try { await signOutHere(); } catch { /* offline: the local wipe still runs */ }
    try { window.localStorage.clear(); } catch { /* blocked storage: nothing to wipe */ }
    reloadPage();
  }

  // Story #771 (Google Play): "Delete my account". The database function deletes this person's data and the login; then this phone is wiped like Forget me.
  // The toast is shown after the reload, so the flag waits in sessionStorage (localStorage is cleared).
  async function deleteAccount(): Promise<string | null> {
    const { data, error: failed } = await getClient().rpc("delete_my_account");
    if (failed) return "Could not delete the account. Check your connection and try again.";
    if (data && data.ok === false) return String(data.message ?? "Could not delete the account.");
    await leavePhone("customer");   // the rows are gone with the account; the browser stops receiving too
    markLeaving();   // story 1586: the page reloads next; the SIGNED_OUT listener makes no guest
    try { await getClient().auth.signOut(); } catch { /* the login is already gone on the server */ }
    try { window.localStorage.clear(); window.sessionStorage.setItem("gs-account-deleted", "1"); } catch { /* blocked storage: nothing to wipe */ }
    reloadPage();
    return null;
  }
  useEffect(() => {
    try { if (window.sessionStorage.getItem("gs-account-deleted")) { window.sessionStorage.removeItem("gs-account-deleted"); setToast("Account deleted"); setTimeout(() => setToast(null), 4000); } } catch { /* blocked storage */ }
  }, []);

  const lines = useMemo(() => cartLines(cart, menu?.dishes ?? []), [cart, menu]);
  const kitchenName = area?.kind === "ok" ? area.kitchen.name : area?.kind === "closed" ? area.name : "";
  // Story 1589: each order shows the kitchen it was made at (one read of the kitchens the app already makes), and an opened delivered order shows "Order it again" (frame history-1).
  const [kitchenNames, setKitchenNames] = useState<Record<string, string>>({});
  const [namesDone, setNamesDone] = useState(false);   // the read has answered (a name, or none); until then another kitchen's name is not known yet
  useEffect(() => {
    if (step !== "orders" && step !== "placed") return;
    let alive = true;
    fetchKitchens(getClient()).then((all) => { if (alive) { setKitchenNames(Object.fromEntries(all.map((k) => [k.id, k.name]))); setNamesDone(true); } }, () => alive && setNamesDone(true));
    return () => { alive = false; };
  }, [step]);
  const kitchenId = area?.kind === "ok" ? area.kitchen.id : area?.kind === "closed" ? area.id : null;
  const nameOf = (o?: Order) => (!o?.kitchen_id || o.kitchen_id === kitchenId ? kitchenName : kitchenNames[o.kitchen_id] ?? "");
  const nameWait = (o?: Order) => !!o?.kitchen_id && o.kitchen_id !== kitchenId && !namesDone;   // story 1589: the slip's header line stays empty (same box) until another kitchen's name is known; a failed read or a gone kitchen shows the pin alone
  const placedOrder = placed ? orders.find((o) => o.id === placed.id) : undefined;
  // Story 1738: Order again on a History row. The veg marks of the dishes today's menu does not hold by id are read now, at the tap (a failed read: no marks, so those dishes are left out).
  // Nothing made today: the menu opens. The kitchen closed: the button is disabled.
  const [againBusy, setAgainBusy] = useState(false);
  // The dishes of the open order once each, with the photo the menu has now: the questions after the meal show them.
  const placedDishes = useMemo(() => {
    const own = placedOrder && "items" in placedOrder ? placedOrder.items : [];
    return [...new Map(own.map((i) => [i.menu_item_id, { id: i.menu_item_id, name: i.name, photo: menu?.dishes.find((d) => d.id === i.menu_item_id)?.image_url ?? null }])).values()];
  }, [placedOrder, menu]);
  async function orderAgain(o: Order) {
    if (againBusy) return;
    const from = stepNow.current;   // History, or the page of a finished order
    setAgainBusy(true);
    const dishes = menu?.dishes ?? [];
    const unknown = o.items.map((i) => i.menu_item_id).filter((id) => !dishes.some((d) => d.id === id));
    const marks = unknown.length ? await fetchDishVeg(unknown).catch(() => ({})) : {};
    setAgainBusy(false);
    if (stepNow.current !== from) return;   // the customer went elsewhere while the marks were read: he stays where he went, the bag is untouched
    const { cart: next } = reorderCart(o.items, dishes, marks);
    setError(null);
    if (Object.keys(next).length === 0) return void setStep("menu");
    setCart(next);
    setStep("bill");
  }
  // CR-0101: what the customer answered about a dish that is sold out: swap it for the server's suggestion, or take it out. The dish stays in the bag until the order goes, so the bill can
  // show it struck and Change can ask again. The server prices the answers; POST /orders gets the same ones.
  const [answers, setAnswers] = useState<Record<string, "swap" | "out">>({});
  const answer = (id: string, a: "swap" | "out" | null) => {
    if (moved?.gone.some((g) => g.id === id)) return setMoved((m) => m && { ...m, gone: m.gone.map((g) => (g.id === id ? { ...g, out: a === "out" ? true as const : undefined } : g)) });
    setAnswers(({ [id]: _old, ...rest }) => (a ? { ...rest, [id]: a } : rest));
  };
  // Story 1540: only the dishes on this kitchen's menu are sent (the rows the customer sees), never an id the cart still holds from another kitchen.
  const orderItems = useMemo(() => toOrderItems(Object.fromEntries(lines.map((l) => [l.dish.id, l.qty]))).map((i) => (answers[i.menu_item_id] === "swap" ? { ...i, swap: true } : answers[i.menu_item_id] === "out" ? { ...i, out: true } : i)), [lines, answers]);
  const loadedFee = useLoadedFee(lock === "customer");   // story 1775: the fee is read once at start; the first quote waits for that read so it carries its as_of and is asked once
  const offers = useOffers(lock === "customer" && loadedFee.settled && (step === "bill" || (step === "menu" && orderItems.length > 0)), area?.kind === "ok" ? area.kitchen.id : area?.kind === "closed" ? area.id : null, pin, orderItems, !OFFERS_ON, step === "bill" ? 0 : 300, loadedFee.fee?.as_of ?? null, lines.filter((l) => l.dish.available === false).map((l) => l.dish.id).join());   // story #588; story #995: the quote is always asked on the Bill so the total is the server's; with the offers off it asks for no coupon; story 1771: also asked on the menu once a dish is in the cart (300 ms after the last change, at once on the Bill)
  const total = offers.quote ? offers.quote.to_pay_paise : cartTotal(lines);
  // A1: the other moments when we could not take an order: no kitchen reaches him, the kitchen is closed, the bill has a dish that is sold out, or the server gives no bill.
  const lostDishes = step === "bill" ? (offers.quote?.sold_out ?? []).filter((x) => !x.back).map((x) => x.menu_item_id).sort().join() : "";
  useEffect(() => { if (lock === "customer" && !demo && pin && area?.kind === "none") noteLost(getClient(), { code: "not_served", stage: "look", pin }); }, [pin, area?.kind]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (farPick) noteLost(getClient(), { code: "not_served", stage: "look", pin: farPick.pin }); }, [farPick]);
  useEffect(() => { if (lock === "customer" && !demo && step === "menu" && shown?.kind === "closed") noteLost(getClient(), { code: "kitchen_closed", stage: "look", kitchen: shown.id, pin }); }, [step, shown?.kind]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (lostDishes && !demo) noteLost(getClient(), { code: "sold_out", stage: "bill", kitchen: kitchenId, pin, bag: lostDishes.split(",").map((id) => ({ id, qty: orderItems.find((i) => i.menu_item_id === id)?.qty ?? 1 })) }); }, [lostDishes]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (step === "bill" && offers.refused && !demo) noteLost(getClient(), { code: offers.refused, stage: "bill", kitchen: kitchenId, pin, bag: orderItems.map((i) => ({ id: i.menu_item_id, qty: i.qty })) }); }, [step, offers.refused]);   // eslint-disable-line react-hooks/exhaustive-deps
  const count = lines.reduce((n, l) => n + ((l.dish.available === false && answers[l.dish.id] !== "swap") || answers[l.dish.id] === "out" ? 0 : l.qty), 0);   // the dishes the kitchen will cook
  // Story 1540: the ONE point where a cart meets another kitchen. Every change of place (a saved address, a recent, a search, the map, "Deliver here", an edit, a delete) ends in
  // a kitchen and its menu; when that menu is of another kitchen than the one the cart was read against, the cart moves to the new kitchen's own dishes and the customer is told:
  // the Bill's notice line, the old price struck on each changed row, and a dish the kitchen does not make as a struck row with "Take it out". Away from the Bill the menu says it.
  const [moved, setMoved] = useState<{ was: Record<string, number>; gone: (Held & { out?: true })[]; seen: boolean } | null>(null);   // seen: the Bill was open since the change, so the menu has nothing left to point at
  const cartMenu = useRef<{ id: string; dishes: Dish[] } | null>(null);   // the kitchen and the menu the cart was last read against
  useEffect(() => {
    if (lock !== "customer" || !menu?.kitchen || menu.kitchen !== areaKitchenId) return;
    const old = cartMenu.current;
    cartMenu.current = { id: menu.kitchen, dishes: menu.dishes };
    if (!old || old.id === menu.kitchen) return;
    const held = [...cartLines(cart, old.dishes).map((l) => ({ id: l.dish.id, name: l.dish.name, qty: l.qty, price_paise: l.dish.price_paise, veg: l.dish.veg })), ...(moved?.gone ?? []).filter((g) => !g.out)];
    if (held.length === 0) return;
    const next = moveCart(held, menu.dishes), onBill = stepNow.current === "bill";
    setCart(next.cart);
    const none = !onBill && Object.keys(next.cart).length === 0;   // away from the Bill and no dish is made here: there is no bill to open, so the menu says the bill was cleared
    setMoved(none ? null : { was: next.was, gone: next.gone, seen: onBill });   // the dishes this kitchen does not make stay as rows of the Bill, wherever the change happened
    if (none) setClosedNote(BILL_CLEARED_LINE);
  }, [menu, areaKitchenId]);
  useEffect(() => { if (moved && lines.length === 0 && (moved.gone.length === 0 || step !== "bill")) setMoved(null); }, [moved, lines.length, step]);   // the bill is empty (ordered, all taken out, or emptied on the menu): nothing is left to say
  useEffect(() => { if (step === "bill") setMoved((m) => (m && !m.seen ? { ...m, seen: true } : m)); }, [step]);   // CR-0101: what was not answered yet is asked again when the bill opens again
  const bill = billOf(lines.map((l) => (moved?.was[l.dish.id] !== undefined ? { ...l, was_paise: moved.was[l.dish.id] * l.qty } : l)), offers.quote, moved?.gone ?? [], total);

  const [cancelling, setCancelling] = useState(false);
  // The customer cancels until cooking starts: placed or accepted (stories B3, #904). The database checks the rule; the live list brings the new status.
  // #2077 (owner, 2 Jan 2027): an unpaid online order was never placed. Back from its screen cancels it and puts the dishes back in the cart.
  // While the payment is being checked money may have left: the order stays. A closed app or a trip to the UPI app is not Back.
  const cameFrom = useRef(step);
  const made = useRef<{ id: string; items: { menu_item_id: string; qty: number }[]; online: boolean } | null>(null);   // the order this phone just made, for a list that has not answered yet
  useEffect(() => {
    const was = cameFrom.current;
    cameFrom.current = step;
    if (was === "placed" && step === "menu" && lock === "customer") void leaveUnpaid();
  }, [step]);
  async function leaveUnpaid() {
    if (!placed || payState === "checking" || payState === "unsure") return;
    const row = orders.find((x) => x.id === placed.id) as Order | undefined;
    const o = row ?? (made.current?.id === placed.id && made.current.online ? { id: placed.id, status: placed.status, items: made.current.items } : undefined);
    if (!o || o.status !== "placed" || (row && !unpaidOnline(row))) return;
    try { if (localStorage.getItem(checkKey(o.id))) return; } catch { /* blocked: the pay state above answers */ }
    const kept = placed;
    payRun.current?.stop();
    setPayState(null);
    setPlaced(null);
    const back = Object.fromEntries(o.items.map((i) => [i.menu_item_id, i.qty]));
    setCart((c) => (Object.keys(c).length ? c : back));   // a dish that sold out meanwhile stays, and the bill asks about it
    if (await Promise.race([checkPaid(o.id), new Promise<null>((go) => setTimeout(go, 10_000, null))])) {   // the money came: it is an order after all
      setCart((c) => (c === back ? {} : c));   // a cart the customer changed meanwhile is his
      if (stepNow.current === "menu") { setPlaced(kept); setStep("placed"); }
      return void live.again();
    }
    const { data } = await getClient().rpc("cancel_order", { p_order: o.id, p_reason: null });
    if (data?.order) setOrders((cur) => mergeOrder(cur, data.order as Order));
    else live.again();   // not answered: the order ends by itself after 15 minutes
  }
  async function cancelOrder() {
    if (!placed) return;
    setCancelling(true);
    setCancelError(null);
    const { data, error: failed } = await getClient().rpc("cancel_order", { p_order: placed.id, p_reason: null });
    if (failed) { setCancelError(cancelLine(failed.message)); capture("cancel_failed", { error: failed.message?.split(":")[0] ?? "unknown" }); }
    else if (data?.order) setOrders((cur) => mergeOrder(cur, data.order as Order));
    setCancelling(false);
  }

  // Design review, SCREEN-001. Card CR-0002: a check that cannot reach the server is not an answer about the login: the no-internet screen shows and a sign-in
  // is kept. CR-0049 (24 Dec 2026): the same on a phone with no sign-in, where the welcome could only have offered a way that leaves for the browser's offline page.
  // Card CR-0001: Try again asks afresh.
  // CR-0051, 0053, 0074, 0187: the photos and the words beside the menu, and the welcome's own photos. Read once per open; what was read last shows until then.
  const [aboutFood, setAboutFood] = useState(false);
  const [kitchenPage, setKitchenPage] = useState<KitchenPage>(NO_PAGE);
  useEffect(() => {
    if (lock !== "customer" || !areaKitchenId) return void setKitchenPage(NO_PAGE);
    let alive = true;
    setKitchenPage(savedPage(areaKitchenId));
    void fetchKitchenPage(getClient(), areaKitchenId).then((v) => { if (alive && v) setKitchenPage(v); });
    return () => { alive = false; };
  }, [lock, areaKitchenId]);
  const [welcome] = useState(() => (lock === "customer" ? savedWelcome() : []));   // a new list shows at the next open: nothing changes under the eyes of a person who reads
  useEffect(() => { if (lock === "customer") void fetchWelcome(getClient()); }, [lock]);
  const [startFail, setStartFail] = useState(false);
  function retryStart() { setStartFail(false); setSignedIn(null); setOtpSetting(undefined); setMobileReady(undefined); setStartTry((n) => n + 1); setMenuTry((n) => n + 1); }
  useEffect(() => {
    if (!gate && !wall) return;
    let alive = true;
    ensureSession().then(() => getClient().auth.getUser()).then(({ data, error }) => {
      if (!data.user && unreachable(error)) { if (alive) setStartFail(true); return; }
      const p = data.user && !data.user.is_anonymous ? data.user.phone : null;
      const n = (data.user?.user_metadata?.full_name ?? data.user?.user_metadata?.name) as string | undefined;
      if (alive) setSignedIn(!!data.user && !data.user.is_anonymous);
      const m = data.user && !data.user.is_anonymous ? data.user.user_metadata : null;
      const url = String(m?.avatar_url ?? m?.picture ?? "");
      if (alive) setPhoto(/^https:\/\//.test(url) ? url : null);
      if (alive) setEmail(data.user && !data.user.is_anonymous ? data.user.email ?? null : null);
      if (alive && p) { setVerified(true); setPhone(p.replace(/^91/, "")); setSavedPhone(p.replace(/^91/, "")); if (n) setName((cur) => cur || n); }
      if (alive && n && data.user && !data.user.is_anonymous) setSignInName(n);   // story 1417: the sign-in name goes on the kitchen ticket and the rider card
    }).catch((e) => { if (!alive) return; if (unreachable(e)) setStartFail(true); else setSignedIn(false); });
    return () => { alive = false; };
  }, [gate, wall, startTry]);

  // Story 1586: the customer's login ended. The wall shows; a guest session is made behind it only so the wall can link Google to it.
  // Design review, SCREEN-002, card CR-0009 (owner, 10 Dec 2026): when the bill holds dishes, the wall says why it shows and that the bill is kept.
  const [lostNote, setLostNote] = useState(false);
  const cartRef = useRef(cart); cartRef.current = cart;   // read by the sign-out listener, which keeps the first render's closure
  function sessionEnded() { setLostNote(Object.values(cartRef.current).some((n) => n > 0)); setSignedIn(false); void ensureSession().catch(() => {}); }
  useEffect(() => {   // coming back, or another tab's Sign out that emptied the shared login
    if (lock !== "customer") return;
    const { data } = getClient().auth.onAuthStateChange((event) => { if (event === "SIGNED_OUT" && wasSignedIn() && !isLeaving()) sessionEnded(); });
    return () => data.subscription.unsubscribe();
  }, [lock]);

  async function demoKitchenId(): Promise<string | null> {
    const { data } = await getClient().from("kitchens").select("id").eq("active", true).eq("open", true).limit(1);
    return (data?.[0] as { id?: string } | undefined)?.id ?? null;
  }

  async function place() {
    if (lock && lock !== "customer") return;   // story H2: only the customer app and the demo console place orders
    // Story 1417 (issue text; the reviewer asks the owner for the switch-on case): checkout never opens the number, code or name sheet. The phone is the Bill's field.
    // The switch and OtpSheet stay: the welcome wall uses them. The Bill is the one caller of this function (tests/unit/place.test.ts).
    const drop = pointOf(where);
    if (!drop) return void setError(CONFIRM_PLACE_LINE);   // story 1532: no order leaves without a confirmed point (the Bill's button already waits)
    pushTrail("place order");
    setSending(true);
    setError(null);
    try {
      const items = orderItems;
      const fingerprint = JSON.stringify([items, address.trim()]);
      const key = orderKey(fingerprint);   // the same key after a lost answer, also when the app was closed in between
      const uid = lock === "customer" ? await ensureCustomerSession() : await currentSession();   // the sign-in must exist before the order is sent; story 1586: in the customer app it must be a real one
      if (lock === "customer" && !(await saveProfile(getClient(), uid, { name: name.trim() || signInName, phone, address, pin }))) {   // the kitchen and the rider need the name and phone; place_order copies them
        setError("Could not save your details. Try again.");
        return;
      }
      const kitchenId = areaKitchenId ?? (lock ? null : await demoKitchenId());   // the demo console has no area step: it orders from the first open kitchen
      if (!kitchenId) throw new Error("Choose where the food goes first.");   // story #940: the order is placed for a kitchen by POST /orders, as the signed-in user
      const { order } = await placeOrderV2({ kitchenId, pin: pin ?? where?.pin ?? "", items, address: address.trim(), key, expectedPaise: total, feeAsOf: loadedFee.fee?.as_of ?? null, code: offers.code, none: offers.none, drop, instructions: note, method: way && isOnline(way) ? "online" : "cod", landmark: where?.landmark ?? "", deliverFrom: later && forLater ? later.from : null }, placeDeps(async () => {   // story 1580: after a 401 the sign-in is renewed once. A new guest has no profile row: save the phone and name again under the new id before the retry
        const r = await renewSession(lock === "customer");
        return r === "same" || (r === "guest" && lock === "customer" && await saveProfile(getClient(), await ensureCustomerSession(), { name: name.trim() || signInName, phone, address, pin }));
      }, lock === "customer"));
      if (lock === "customer") setSavedPhone(phone);   // story 1417: the next bill shows this phone on one line; not before the order stands, so nothing on this bill moves while it is sent
      if (later?.line) keepAnswer(getClient(), later.line, order.id, forLater);
      setLater(null); setForLater(false);
      made.current = { id: order.id, items: lines.map((l) => ({ menu_item_id: l.dish.id, qty: l.qty })), online: !!way && isOnline(way) };
      setPlaced(order);
      capture("order_placed", { items_count: lines.length, phone_to_address_m: farM === null ? null : Math.round(farM) });   // story #1056, rule 10: how often the phone is far from the chosen address at an order
      setPlacedLines(offers.quote?.lines?.length ? offers.quote.lines.map((l) => ({ name: l.name, qty: l.qty, paise: l.line_paise })) : lines.map((l) => ({ name: l.dish.name, qty: l.qty, paise: l.line_paise })));
      if (!demo) void savePlatform(getClient(), order.id, clientPlatform(navigator.userAgent));   // story H14: the iPhone share of orders
      setPlacedAt(new Date().toISOString());
      setStep("placed");
      payRun.current?.stop();
      setPayState(null);
      if (lock === "customer" && way) { usedWay(way); setWayLast(way); setWayPick(null); }
      if (lock === "customer" && way && isOnline(way)) void payFor(order.id, way);   // CR-0076: the app opens at once, without a second tap
      setPayError(null);
      setCart({});
      setAnswers({});
      setNote("");
      orderAnswered();
    } catch (e) {
      if (e instanceof SessionEnded) return void sessionEnded();   // story 1586: the wall shows; no error line, the bag and the draft stay
      if (e instanceof PlaceError) noteLost(getClient(), { code: e.code, stage: "place", kitchen: kitchenId, pin, bag: orderItems.map((i) => ({ id: i.menu_item_id, qty: i.qty })) });
      if (e instanceof PlaceError && e.code === "sold_out") {   // CR-0101: the bill asks about it, so no second line says it. Only when the bill has nothing to ask does the line stand there: a tap is never without an answer
        setLiveTick((n) => n + 1); offers.ask((q) => { if (!q?.sold_out?.some((x) => x.answer === null)) setError(e.message); }); return;
      }
      if (e instanceof PlaceError && e.code === "slot_not_open") { setForLater(false); setOfferTick((n) => n + 1); }   // the half hour filled up or went by: the bill asks again
      if (e instanceof PlaceError && e.code === "way_closed") { setWayPick(null); readWays(); }   // CR-0076: the line says so, and the sheet shows what is left
      if (e instanceof PriceChanged) { offers.replace(e.quote); loadedFee.reload(); }   // story 1775: the fee the app loaded is too old (12 hours) or changed: read it again, the next call carries the new time
         // the Bill shows the new To pay; nothing is ordered until the customer taps again
      if (e instanceof PlaceError && e.code === "point_required") {   // story 1528: the server found no point on this order. The place must be set on the map again: the Bill says so and shows "Confirm on the map"
        if (whereNow.current) setPlace({ ...whereNow.current, confirmed: false });
        return;
      }
      pushTrail(`error: ${e instanceof Error ? e.message : "place failed"}`);
      setError(e instanceof PlaceError || e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setSending(false);
    }
  }

  const opsView = (
    <OpsScreen orders={orders} decisions={demo ? (orders.some((o) => ["ready", "out_for_delivery", "delivered"].includes(o.status)) ? demoDecisions() : []) : ops.decisions} lags={demo ? [800] : live.lags}
        stats={demo ? { runsToday: 6, lastDecideMs: 310 } : ops.stats} error={demo ? null : ops.error ?? live.error} failed={ops.failed} sample={demo} />
  );
  // The kitchen of the delivery in hand, for "Pick up at" (story H11). Read once per kitchen; nothing in the offline demo.
  const jobKitchenId = role === "rider" && !demo ? riderOrders(orders)[0]?.kitchen_id ?? orders[0]?.kitchen_id ?? null : null;   // #229: the hours set the cash day even with no job in hand
  const [jobKitchen, setJobKitchen] = useState<KitchenCard | null>(null);
  useEffect(() => {
    if (!jobKitchenId) return;
    let alive = true;
    fetchKitchen(getClient(), jobKitchenId).then((k) => { if (alive) setJobKitchen(k); }).catch(() => undefined);
    return () => { alive = false; };
  }, [jobKitchenId]);
  const [incentive, setIncentive] = useState<Rates | null>(null);   // stories 1443 and 1438: read at open; a failed read shows no row, never a guess
  const riderLive = role === "rider" && !demo;
  useEffect(() => {
    if (!riderLive) return;
    let alive = true;
    const read = () => void readRates(getClient()).then((r) => { if (alive && r) setIncentive(r); });   // a failed re-read keeps the last values
    read();
    const back = () => { if (document.visibilityState === "visible") read(); };   // the rider keeps the page open all day: read again on coming back
    document.addEventListener("visibilitychange", back);
    return () => { alive = false; document.removeEventListener("visibilitychange", back); };
  }, [riderLive, orders.length]);   // and when an order comes or goes
  const [pastDays, setPastDays] = useState<number | "fail" | null>(null);   // story 1442: the admin's "Past days" number, read at open; a failed read says so on the list
  const loadPastDays = () => { setPastDays(null); readPastDays(getClient()).then(setPastDays, () => setPastDays("fail")); };
  const [supportPhone, setSupportPhone] = useState<string | null>(null);   // story 1718: read once at open; a failed read means no Call support button
  useEffect(() => { if (riderLive) readSupportPhone(getClient()).then(setSupportPhone, () => setSupportPhone(null)); }, [riderLive]);
  useEffect(() => { if (riderLive) loadPastDays(); }, [riderLive]);   // once at open; Try again reads it again
  const riderNoKitchen = role === "rider" && !demo && !jobKitchenId && !live.loading;   // stories 1445 and 1440: no order yet, so the one active kitchen, if there is only one
  useEffect(() => {
    if (!riderNoKitchen) return;
    let alive = true;
    void fetchOnlyKitchen(getClient()).then((k) => { if (alive && k) setJobKitchen(k); });
    return () => { alive = false; };
  }, [riderNoKitchen]);
  // Story 1182 (board RY3): Arriving is saved on the server. A reload or a second phone reads it back, so the rider opens on step 3, not step 2.
  const outJobId = role === "rider" && !demo ? riderOrders(orders).find((o) => o.status === "out_for_delivery")?.id ?? null : null;
  useEffect(() => {
    if (!outJobId || arrived.has(outJobId)) return;
    let alive = true;
    void riderArrivingAt(getClient(), outJobId).then((at) => { if (alive && at) setArrived((cur) => new Map(cur).set(outJobId, cur.get(outJobId) ?? at)); });
    return () => { alive = false; };
  }, [outJobId]);   // read once per job in hand
  // CR-0162: at the door the rider reads "Asha is coming. Wait here." once she tapped I am coming on her alert; asked every 5 seconds until then.
  const [coming, setComing] = useState<string | null>(null), doorId = outJobId && arrived.has(outJobId) ? outJobId : null;
  useEffect(() => {
    if (!doorId || coming === doorId) return;
    let alive = true;
    const read = () => void riderComingAt(getClient(), doorId).then((at) => { if (alive && at) setComing(doorId); }, () => undefined);
    read();
    const t = setInterval(read, 5_000);
    return () => { alive = false; clearInterval(t); };
  }, [doorId, coming]);
  // Story 1262 (board R7): the ways to collect at the door that are on. null until the read answers; [] when it failed. The rider screen names no method until it has the answer.
  const [riderMethods, setRiderMethods] = useState<DoorMethod[] | null>(demo ? ["cash", "upi_door"] : null);
  const [riderQr, setRiderQr] = useState<string | null | undefined>(undefined);   // undefined: the read has not answered yet
  const loadRiderMethods = () => {
    if (demo) return;
    setRiderMethods(null); setRiderQr(undefined);
    void Promise.all([readRiderQr(getClient()), fetchDoorMethods(getClient())]).then(([q, m]) => { setRiderQr(q.ok ? q.url : null); setRiderMethods(q.ok ? m : []); });   // both answers land together; a failed QR read is the failed state, never "no QR"
  };
  const riderScreen = (gate: RiderGateState | null) => (
    <RiderScreen orders={orders} loading={live.loading} error={live.error} busyId={busyId} arrived={arrived} coming={coming}
      onAct={(o, a, method) => act(o, a, "rider", method)} methods={riderMethods} qrUrl={riderQr} onLoadMethods={loadRiderMethods} gate={gate} kitchen={jobKitchen} onAtDoor={(o, m) => { if (!demo) void riderAtDoor(getClient(), o.id, m); }}
      incentive={incentive} pastDays={demo ? 0 : pastDays} onRetryPastDays={loadPastDays} supportPhone={demo ? null : supportPhone}
      onRefuse={async (o, code, note) => {   // CR-0120: why he could not deliver; the customer reads what he read before
        const gone = () => setOrders((cur) => mergeOrder(cur, { ...o, status: "cancelled", cancelled_by: "rider", cancel_reason: "refused_at_door", updated_at: new Date().toISOString() }));
        if (demo) { gone(); return null; }
        pushTrail("rider: not delivered");
        const failed = await sayNotDelivered(getClient(), o.id, code, note).catch(() => "Could not save. Tap Not delivered again."); if (!failed) gone(); return failed;
      }}
      onMoneyDue={(o) => setOrders((cur) => mergeOrder(cur, { ...o, status: "delivered", money_due_reason: "due", updated_at: new Date().toISOString() }))}
      onCodeDelivered={(o, m) => setOrders((cur) => mergeOrder(cur, { ...o, status: "delivered", updated_at: new Date().toISOString(), paid_by: m }))}
      onChangePaid={async (o, m) => { const code = demo ? null : await riderChangePaid(getClient(), o.id, m); if (code === null) setOrders((cur) => cur.map((x) => (x.id === o.id ? { ...x, paid_by: m } : x))); return code; }} />
  );
  const riderView = lock === "rider" ? <RiderGate>{riderScreen}</RiderGate> : riderScreen(null);
  const kitchenScreen = (gate: KitchenGateState | null) => (
    <KitchenScreen orders={orders} loading={live.loading} error={live.error} busyId={busyId}
      onStep={(o, to) => act(o, { kind: "status", to }, "kitchen")} onDecline={decline}
      onCashTaken={(ids) => setOrders((cur) => cur.map((o) => (ids.includes(o.id) ? { ...o, cash_handed_at: new Date().toISOString() } : o)))} onCodeHandedOver={(o) => setOrders((cur) => cur.map((x) => x.id === o.id ? { ...x, status: "out_for_delivery" } : x))} gate={gate} />
  );
  const kitchenView = lock === "kitchen" ? <KitchenGate>{kitchenScreen}</KitchenGate> : kitchenScreen(null);
  // How far the phone's last known place is from the delivery place. Only the phone's place when location is already allowed and the place's own point: no map call,
  // no geocode, nothing asked. It goes with an order (story 1056, rule 10), and past the far distance the Bill says it (story 1548, rule 11).
  const farM = here && from ? distanceM(here, from) : null;
  const far = farM !== null && farM > FAR_M;   // story 1548: the Bill and the You page say it; story #1871: in words, no km (rule 30)
  // Story #1112 (TC 1.6): signed in, no pin yet and the saved addresses not answered: the first screen waits (a returning customer never sees N0). The wait ends when they answer or fail.
  const waitingForAddresses = lock === "customer" && signedIn === true && step !== "placed" && step !== "orders" && ((!pin && !addrTried) || (!!pin && area === null && !areaError));   // or the pin is known and the kitchen of that pin is still being found
  const needArea = lock === "customer" && step !== "placed" && step !== "orders" && !(pin && (area?.kind === "ok" || area?.kind === "closed"));
  const noPlace = known && needArea && !pin && !waitingForAddresses;   // story 1529: a customer who confirmed a place before and has none now (the last address deleted, a new phone, not found): Deliver to, never the first-open screen
  const deliverTo = (
    <DeliverToScreen focusSearch={focusSearch} forMap={pinMap?.center} list={saved ?? []} selectedId={selectedId} here={here} near={near} search={(q, at) => placeSearch(q, at && at.lat === CITY_CENTRE.lat && at.lng === CITY_CENTRE.lng ? undefined : at)}   // story 1573: the fixed city centre is where the map opens, never where the search looks
      recents={recents} recentId={recentAt(recents, where)} onRecent={pickRecent}
      // Story 1530: a pick from search opens the map at the place's own point. Under a map that was not opened from search (Add new address, an edit) the pick only moves the pin.
      // CR-0081: on the first open a result opens the menu at once; its map comes on the bill.
      onPlace={(h, typed) => { setFocusSearch(false); if (pinMap?.fromAsk) { setPinMap(null); tapRecent(h, typed); searched.current = { typed, hit: h }; return void openMenuAt({ lat: h.lat, lng: h.lng }, h); } setPinMap({ ...pinMap, center: { lat: h.lat, lng: h.lng }, follow: false, guess: false, fromAsk: false, recent: !pinMap || pinMap.recent ? { typed, hit: h } : undefined }); if (!pinMap || pinMap.recent) tapRecent(h, typed); }}
      onBack={pinMap ? () => { setFocusSearch(false); if (pinMap.fromAsk) setPinMap(null); } : noPlace ? undefined : () => { setFocusSearch(false); setStep("menu"); }} current={where && isHere(where) ? `Pin code ${where.pin}` : null} why={boxWhy(why, whyTap)} finding={finding}
      onSelect={(id) => { const r = (saved ?? []).find((x) => x.id === id); if (r) { setFocusSearch(false); setPinMap(null); pickRow(r); } }}
      onUseLocation={(still) => { void find(true).then((at) => { if (!at || !still()) return; setFocusSearch(false); if (pinMap?.fromAsk) { setPinMap(null); return void openMenuAt(at); } setPinMap({ center: at }); }); }} onAddNew={() => { setFocusSearch(false); openAtStart(); }}
      onEditOnMap={(a) => { setFocusSearch(false); if (a.lat !== null && a.lng !== null) setPinMap({ center: { lat: a.lat, lng: a.lng }, edit: a }); else openAtStart(a); }} onRemove={dropSaved} />
  );
  // Story #667: with the phone code on, the first screen is the number and the code (or Google); nothing else shows before it.
  // Design review, SCREEN-001, cards CR-0001, CR-0003 and CR-0005 (owner, 9 Dec 2026): the app opens with the GoServe name (StartScreen), never the pin and ring.
  // It covers the sign-in check and the search for the kitchen, then fades out over the next screen, which is already drawn under it. On the first open of
  // a phone the welcome follows with the name in the same place, so there is no fade. Waits after the start keep the pin and ring.
  // The ways to sign in matter only to a person who is not signed in, and only until the welcome has shown: a switch that turns on later never blanks a screen.
  const welcomed = useRef(false);
  const waysOpen = otpSetting === undefined || (gate && mobileReady === undefined);
  if (signedIn === false && !waysOpen) welcomed.current = true;
  if (signedIn === null) welcomed.current = false;
  const starting = wall && !startFail && (signedIn === null || (signedIn === false && !welcomed.current && waysOpen));
  const [again] = useState(reloadedForBuild);   // we loaded the page again ourselves (a new build): straight to the screen, with no film
  const film = useRef<"box" | "pin">(wall && !introSeen() ? "box" : "pin").current;
  const start = useStart(starting || (wall && !startFail && waitingForAddresses), startTry);
  const customerScreen = wall && startFail ? <OfflineEmpty onRetry={retryStart} /> : starting ? null : wall && signedIn === false ? (
    <OtpSheet phone={phone} ways={{ email: emailWay, mobile: gate && mobileReady === true, google: googleWay }} note={lostNote ? LOST_NOTE : null} slides={welcome} still={start.show} from={film === "box" ? "tray" : undefined}
      onVerified={(p) => { if (p) { setPhone(p); setSavedPhone(p); setVerified(true); } setLostNote(false); setSignedIn(true); }} />
  ) : pinMap && !focusSearch ? (
    <PinMapScreen center={pinMap.center} follow={pinMap.follow} guessed={pinMap.guess} edit={pinMap.edit} kicker={pinMap.edit ? `Editing ${pinMap.edit.label}` : undefined} confirmLabel={pinMap.edit ? "Save changes" : "Confirm & proceed"} onBack={() => { setFocusSearch(false); setPinMap(null); }} recent={!!pinMap.recent?.typed} onSearch={(at, guess) => { setPinMap({ ...pinMap, center: at, follow: false, guess }); setFocusSearch(true); }}
      onInvite={async (f) => { const err = await askArea(f.pin, f.at); if (err) return err; setAreaAsk("done"); setPinMap(null); setFarPick(f); return null; }}
      onSave={async (a) => {
        const mine = pinMap, e = pinMap.edit, r = pinMap.recent, open = () => mapNow.current === mine;   // Back during the save: that map is gone, and nothing it does may close or move what came after
        if (!e && needArea) setSettingUp(true);
        const no = e ? await saveEdit(e.id, a) : r?.typed ? (useSearched(a, r), null) : await saveNew(a, open);
        if (!no) setPinMap((m) => (m === mine ? null : m));
        return no;
      }} />
  ) : pinMap ? deliverTo : farPick ? (
    <NoKitchen address={farPick.address} pin={farPick.pin} ask={areaAsk} error={areaAskError} offerPaise={areaOffer} slides={welcome} onTell={() => undefined}
      onChange={() => { const at = farPick.at; setFarPick(null); setAreaAsk("idle"); setPinMap({ center: at }); }} />
  ) : settingUp && !areaError && !(pin && area?.kind === "none") ? (   // a failed read or no kitchen here: the screens for those show at once
    <AreaScreen busy={looking} error={areaError} onRetry={() => undefined} onHere={() => undefined} onSearch={() => undefined}
      finding={{ leaving: !needArea, onLeft: () => setSettingUp(false), onRetry: () => setMenuTry((n) => n + 1) }} />
  ) : step === "deliver" || noPlace ? deliverTo : waitingForAddresses ? (
    start.show ? null : <Waiting />
  ) : needArea && !known && !alertsAsked && reminder === "ask" ? (   // story 1529: the alerts ask is part of the first open, so it goes by the same mark
    <AlertsAsk busy={askingAlerts} error={firstAlertsFailed ? "Alerts are not on yet. Try again." : null} onTurnOn={() => void turnOnFirst()} onNotNow={markAsked} />
  ) : needArea && pin && area?.kind === "none" ? (
    <NoKitchen address={isHere(where) ? where?.near ?? "" : address} pin={pin} ask={areaAsk} error={areaAskError} offerPaise={areaOffer} slides={welcome} onTell={() => void tellMeWhenWeCome()} onSaved={saved?.length ? () => setStep("deliver") : undefined}
      onChange={() => { const at = from; changeArea(); if (at) setPinMap({ center: at }); else openAtStart(); }} />
  ) : needArea && areaError && pin && !looking && !openingMenu ? (   // his place is known and only its kitchen could not be read: the one no-internet page, not the question where he is
    <OfflineEmpty onRetry={readAgain} />
  ) : needArea ? (
    <AreaScreen busy={looking || openingMenu} error={areaError ?? hereError} onRetry={areaError ? readAgain : hereError && hereAt.current && !hereAt.current.hit ? () => void openMenuAt(hereAt.current!.at) : undefined}   // story 1528: no typed place; a kitchen that could not be read is read again
      onHere={(at) => void openMenuAt(at)} onSearch={() => { setFocusSearch(true); setPinMap({ ...mapStart(), follow: true, recent: { typed: "", hit: null }, fromAsk: true }); }} />
  ) : (
    <>
        {step === "menu" && (
          <MenuScreen open={link?.dish} onOpened={() => setLink(null)} dishes={menu?.dishes ?? null} fromCache={menu?.fromCache ?? false} slow={menu?.slow ?? false} error={menuError} onRetry={() => setMenuTry((n) => n + 1)}
            pin={pin} name={name} qty={cart} cartCount={count} cartTotal={total}
            kitchenName={kitchenName}
            todayPhoto={kitchenPage.today} banner={kitchenPage.banner} top={kitchenPage.top} food={kitchenPage.food} onAboutFood={() => setAboutFood(true)}
            closed={shown?.kind === "closed" ? closedCopy(shown.opens_at, shown.paused === true) : null} closedNote={closedNote === BILL_CLEARED_LINE ? null : closedNote} greetNote={closedNote === BILL_CLEARED_LINE ? closedNote : moved && !moved.seen ? KITCHEN_CHANGED_MENU : null}
            tellMe={tellMe} tellMeError={tellMeError} onTellMe={tellMeWhenOpen}
            wishes={choices?.dishes} wishError={wishError} onWish={demo ? undefined : (id, on) => void setWish(id, on)}
            onAdd={(id) => { setAnswers(({ [id]: _old, ...rest }) => rest); setCart((c) => addDish(c, id)); }} onChange={(id, d) => setCart((c) => changeQty(c, id, d))} onOpenCart={() => { setError(null); setStep("bill"); }}
            capsule={capsule} onChangePin={() => setStep("deliver")} onOrders={() => setStep("orders")} address={isHere(where) ? (stillHere ? hereNear : where?.near ?? "") : address} label={isHere(where) ? (stillHere ? HERE : "Serving at") : saved?.find((r) => r.id === selectedId)?.label ?? "Serving at"} photo={photo} onProfile={() => setStep("account")} />
        )}
        {step === "menu" && aboutFood && kitchenPage.food && <AboutFood food={kitchenPage.food} onBack={() => setAboutFood(false)} />}
        {step === "orders" && <OrdersScreen orders={lock === "customer" ? inHistory(orders) : orders} loading={live.loading} kitchenName={kitchenName} onOpen={(o) => { openOrder(o); setFromHistory(true); }} onAgain={orderAgain} againOff={shown?.kind === "closed" || againBusy} onMenu={() => setStep("menu")} kitchenId={kitchenId} kitchenNames={kitchenNames} />}
        {step === "account" && (
          <AccountScreen google={googleLoginOn(googleSetting, window.localStorage)} far={far} photo={photo} email={email} onGivenName={(n) => setName((v) => v || n)} name={name} phone={phone} address={address} pin={pin} onName={setName} onPhone={setPhone}
            alerts={reminder} onAlerts={toggleAlerts} alertsError={alertsError} askHow={choices?.how ?? null} onAskHow={(on) => void setAskHow(on)} onForget={forgetMe} onDeleteAccount={deleteAccount}
            onMenu={() => setStep("menu")} onAddresses={() => setStep("deliver")} onOrders={() => setStep("orders")} />
        )}
        {menu && step === "bill" && (
          <BillScreen bill={bill} total={total} quote={offers.quote} failure={offers.failure} onRetry={offers.retry} menu={menu.dishes} onAnswer={answer} onPickAnother={(id) => { answer(id, "out"); setStep("menu"); }}
            loading={offers.loading || (lock === "customer" && !loadedFee.settled && orderItems.length > 0 && area?.kind === "ok" && !!pin)} kitchenName={kitchenName} pin={pin}
            under={moved ? kitchenChangedBill(bill.rows.some((l) => l.was !== undefined)) : null} later={later ? { now: later.now, later: later.later, picked: forLater, onPick: setForLater } : undefined} note={note} onNote={setNote} offers={OFFERS_ON && offers.quote && (offers.quote.offers.length > 0 || offers.quote.coupon || offers.codeError) ? { codeError: offers.codeError, onApply: offers.apply, onRemove: offers.remove } : undefined}
            address={isHere(where) ? billPlace : address} far={far} confirmed={!!pointOf(where)} onChangePlace={() => setStep("deliver")} onConfirmPlace={confirmOnMap} details={lock === "customer" ? { phone, onPhone: setPhone, saved: savedPhone } : undefined}
            pay={lock === "customer" ? { ways, value: way, last: wayLast, onPick: pickWay } : undefined} sending={sending} error={error} closed={shown?.kind === "closed" ? customerLine("place", "kitchen_closed", "", shown.opens_at) : null} onSignIn={() => { setError(null); setSignedIn(false); }}
            onBack={() => setStep("menu")} onPlace={place} />
        )}
        {step === "placed" && placed && (
          <PlacedScreen order={tracked && "money" in tracked ? { ...placed, money: tracked.money && !tracked.moneyUnknown, refunded: tracked.refunded } : placed} status={tracked?.status ?? placed.status} paidBy={tracked?.paid_by ?? null} bill={tracked && "bill" in tracked ? tracked.bill : placed.bill}
            placedAt={tracked?.created_at ?? placedAt} kitchenName={nameOf(placedOrder)} headWait={nameWait(placedOrder)} kitchenPhone={area?.kind === "ok" ? area.kitchen.phone ?? null : null}
            lines={tracked && "items" in tracked ? tracked.items.map((i) => ({ name: i.name, qty: i.qty, paise: i.price_paise * i.qty })) : placedLines}
            address={tracked && "address" in tracked ? tracked.address ?? address.trim() : address.trim()}
            confirmedAt={tracked && tracked.status === "delivered" ? deliveredAt(tracked) : null}
            declined={tracked && cancelKind(tracked) === "declined" ? { reason: (tracked as Order).cancel_reason ?? "", at: tracked.updated_at, by: (tracked as Order).cancelled_by } : null}
            error={cancelError} pay={paidNow || payState || resumedOnline ? { state: paidNow ? "paid" : payState ?? "ready", way: payWay, ways, error: payError, onPay: payNow, onCash: () => void payCash(), onWay: pickWay} : undefined}
            onBack={fromHistory ? () => window.history.back() : () => setStep("menu")} backLabel={fromHistory ? "Back to History" : undefined} cancelledAt={tracked?.status === "cancelled" ? tracked.updated_at : null} onMenu={() => { setPlaced(null); setCart({}); setStep("menu"); }}
            supportPhone={orderSupport} onCancel={cancelOrder} cancelling={cancelling} rider={rider} atDoor={atDoor} times={stepTimes && placed && stepTimes.id === placed.id ? stepTimes.at : undefined} track={riderTrack} eta={eta} onCall={() => void tapCall(getClient(), placed.id)} fssai={kitchenPage.food?.fssai ?? null}
            dishes={placedDishes} onAgain={() => { const o = placedOrder as Order | null | undefined; if (o && "items" in o) void orderAgain(o); else setStep("menu"); }} hadRider={tracked && "rider_id" in tracked ? !!tracked.rider_id : undefined} />
        )}
    </>
  );
  const customerView = <>{customerScreen}{wall && start.show && <Opening key={startTry} film={film} quick={again} ready={!!customerScreen && !waitingForAddresses} stalled={start.stalled} onRetry={retryStart} onPlay={() => { if (!startFail) markIntroSeen(); }} onDone={start.done} />}</>;

  // Story 1548: the box shows over the menu only, never with an order on its way, and waits until the open has looked for an order in progress.
  const boxOn = ask && lock === "customer" && resumed && !openOrderNow && step === "menu" && !pinMap && !needArea && !farPick && !settingUp;
  const framed = (lock === "customer" && role === "customer") || (lock === "rider" && role === "rider") || (lock === "kitchen" && role === "kitchen") || (lock === "admin" && role === "admin");   // the Ink boards fill the phone; the chrome goes below
  const Shell = framed ? "div" : "main";
  return (
    <>
    {framed && <main className="frame" inert={!!boxOn}>{role === "rider" ? riderView : role === "kitchen" ? kitchenView : role === "admin" ? <AdminScreen /> : customerView}</main>}
    <Shell className={framed ? "shell below" : role === "split" ? "shell split" : "shell"}>
      {!demo && !framed && <SignIn mode={lock && lock !== "customer" ? "signin" : "link"} />}   {/* story #224: a customer never signs in; the staff gates carry their own Google button */}
      {!lock && <nav className="roles" aria-label="Screen">
        {(["customer", "kitchen", "rider", "split", "ops"] as const).map((r) => (
          <button key={r} type="button" className={role === r ? "btn" : "btn ghost"} aria-pressed={role === r} onClick={() => { pushTrail(`open ${r} tab`); setRole(r); }}>
            {r === "customer" ? "Customer" : r === "kitchen" ? "Kitchen" : r === "rider" ? "Rider" : r === "split" ? "Split" : "Ops"}
          </button>
        ))}
      </nav>}
      {sheet && step === "menu" && !pinMap && !needArea && (
        <LocationOffSheet list={saved ?? []} selectedId={selectedId} why={why ?? "ask"} busy={finding} onClose={() => setSheet(false)}
          onFind={() => { void find(true).then((at) => at && follow(at, true, true)); }}
          onPick={pickRow} onViewAll={() => { setSheet(false); setStep("deliver"); }} onSearch={() => { setSheet(false); setStep("deliver"); }} />
      )}
      {boxOn && <WhereToDeliver served={ask.served} onOther={() => setStep("deliver")} onCurrent={() => setPinMap({ center: ask.at })} />}
      {toast && <p role="status" className="otp-toast">{toast}</p>}
      {demo && <p role="status" className="notice"><strong>Offline demo</strong></p>}
      {!lock && <DemoBar autoOn={auto || demo} autoNote={autoNote} onAuto={toggleAuto} />}
      {role === "kitchen" && !framed && kitchenView}
      {role === "rider" && !framed && riderView}
      {role === "ops" && opsView}
      {role === "customer" && !framed && customerView}
      {role === "admin" && !framed && <AdminScreen />}
      <FeedbackSheet role={lock ?? "console"} button={!lock} screen={`${window.location.pathname}${lock ? "" : ` (${role} tab)`}`}
        order={placed ? { id: placed.id, status: orders.find((o) => o.id === placed.id)?.status ?? placed.status } : orders[0] ? { id: orders[0].id, status: orders[0].status } : null}
        getSession={currentSession} send={async (r) => { const id = await sendFeedback(r, getClient()); capture("feedback_sent"); return id; }} />
      {role === "split" && (
        <div className="panes">
          <div>{customerView}</div>
          <div>{kitchenView}</div>
        </div>
      )}
    </Shell>
    </>
  );
}
