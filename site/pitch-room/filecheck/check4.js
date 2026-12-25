const o = document.getElementById("o"), send = async (body, key) => { const t = Date.now(); o.textContent = "Sending"; try { const r = await fetch(PR.api, { method: "POST", headers: { "x-upload": key, "x-name": encodeURIComponent("sunrise-laundry.md"), "content-type": "application/octet-stream" }, body }); o.textContent = "Answer " + r.status + " " + await r.text() + " after " + (Date.now() - t) + " ms"; } catch (e) { o.textContent = "Failed: " + e.name + " " + e.message; } };
const TEXT = `# Sunrise Laundry (an invented company)
Stage: running since June 2026 in one part of Nagpur.
[real] happened. [plan] is our own estimate.

## What we do
We collect clothes from hostels twice a week and bring them back washed and folded in two days. Price 49 rupees a kilo.

## Customers
- 85 paying students in 4 hostels [real]
- 31 of them ordered in every month since June [real]
- 400 paying students by August 2027 [plan]

## Money on one kilo
- Customer pays 49 rupees [real]
- Washing, soap and power 21 rupees [real]
- Pick-up and drop 14 rupees [real]
- Left 14 rupees, before the shop's rent
- With our own machine, washing falls to 12 rupees [plan]

## Month
Income in November 2026: 38,000 rupees [real]. Rent and one helper: 26,000 rupees [real].

## Who else
A local dhobi at 40 rupees a kilo, and two apps at 79 rupees a kilo.

## Weakest point
Hostels are empty in May and June. In June we had 9 orders in the whole month [real].

## Ask
8 lakh rupees for two machines and a second helper [plan].
`;
document.getElementById("b").onclick = () => send(TEXT, location.hash.slice(1));
document.getElementById("big").onclick = () => { const a = new Uint8Array(10400000); a.set(new TextEncoder().encode("%PDF-1.4 empty test")); send(a, location.hash.slice(1)); };
