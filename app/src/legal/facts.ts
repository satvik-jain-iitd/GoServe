// What only the owner knows about the company (CR-0155, CR-0156, CR-0189). One place for the small pages and the app's Contact page.
// A fact that is still null shows as the yellow mark "yours to fill", as drawn. `holes()` names them: the build prints the list, and nothing goes live with a hole (the handover says so).
export type Officer = { name: string; title: string; phone: string; email: string };
export type Facts = {
  company: string; mail: string; play: string;
  live: string | null;        // the day the texts start, as written on the page: "5 January 2027"
  cin: string | null; gstin: string | null; fssai: string | null; address: string | null;
  officer: Officer | null;
  sms: string | null;         // the company that sends the 6 digit code
  phone: string | null;       // support, ten digits. The app itself reads the number the admin set (lib/supportPhone.ts)
  appStore: string | null;    // the address of the iPhone app in the App Store, once it is there
};
export const FACTS: Facts = {
  company: "Avinture Technologies Private Limited", mail: "support@justgoserve.com", play: "https://play.google.com/store/apps/details?id=in.goserve.customer",
  live: null, cin: null, gstin: null, fssai: null, address: null, officer: null, sms: null, phone: null, appStore: null,
};
const NAMES: Record<string, string> = { live: "the day the texts start", cin: "CIN", gstin: "GSTIN", fssai: "FSSAI number of GoServe", address: "registered address", officer: "grievance officer: name, title, phone, email", sms: "SMS company", phone: "support phone", appStore: "App Store address (only when the iPhone app is there)" };
/** What is still to fill, in words. */
export const holes = (f: Facts = FACTS): string[] => Object.keys(NAMES).filter((k) => f[k as keyof Facts] === null).map((k) => NAMES[k]);
