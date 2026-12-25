// Money is whole paise everywhere. Only the screen turns it into rupees.
export const formatRupees = (paise: number): string => {
  const rupees = paise / 100;
  return "₹" + rupees.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 });   // ₹1,840, as the approved numbers page writes it
};

// Story #1332: one line price for every staff slip: the base price plus a paid option, times the quantity. The order total counts both.
export const linePaise = (i: { price_paise: number; extras_paise?: number | null; qty: number }): number => (i.price_paise + (i.extras_paise ?? 0)) * i.qty;
