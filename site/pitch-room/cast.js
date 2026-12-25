/* The ten invented sharks, drawn in code. No real person is copied. Skin, hair, clothes and one thing on the desk make each one easy to know. */
const CAST = {};
{
const K = "#0b1220";
const eye = (x, lid) => `<ellipse cx="${x}" cy="66" rx="5.6" ry="${lid ? 3.6 : 4.8}" fill="#fff"/><circle class="pup" cx="${x}" cy="66.4" r="2.7" fill="${K}"/>${lid ? `<path d="M${x - 6} 64.4q6 -4.4 12 0" fill="none" stroke="${K}" stroke-width="2.2" stroke-linecap="round"/>` : ""}`;
const BROW = { flat: "M62 56h12M86 56h12", hard: "M61 53l13 5M99 53l-13 5", sad: "M61 59q6 -5 13 -5M99 59q-6 -5 -13 -5", soft: "M61 57q6 -6 13 -2M99 57q-6 -6 -13 -2", one: "M61 57q7 -3 13 0M86 53q6 -7 13 -1" };
const MOUTH = { flat: "M72 88h16", thin: "M74 88h12", smile: "M69 85q11 11 22 0", big: "M67 84q13 15 26 0z", sad: "M70 91q10 -7 20 0", smirk: "M70 88q11 4 20 -4", dry: "M70 87q9 2 20 1" };
const chair = `<rect x="33" y="86" width="94" height="80" rx="18" fill="#33415f"/>`;
const body = (c) => `<path d="M24 168C24 130 40 116 66 109h28c26 7 42 21 42 59z" fill="${c}"/>`;
const neck = (s, d) => `<path d="M70 90h20v20q-10 9 -20 0z" fill="${s}"/><path d="M70 96q10 9 20 0v4q-10 9 -20 0z" fill="${d}"/>`;
const head = (s, d) => `<circle cx="53.500" cy="69" r="5" fill="${s}"/><circle cx="106.500" cy="69" r="5" fill="${s}"/><path d="M54 58c0-18 11-28 26-28s26 10 26 28c0 24-10 42-26 42S54 82 54 58z" fill="${s}"/><path d="M80 68q-5 9 -1 10h4" fill="none" stroke="${d}" stroke-width="2.200" stroke-linecap="round"/>`;
/* the arm that goes up: sleeve from the shoulder, forearm, open palm. It waits below the desk. */
const arm = (s, c, bare, extra = "") => `<g class="arm"><path d="M127 ${bare ? 132 : 108}l3 ${bare ? -78 : -54}h13l-1 ${bare ? 78 : 54}z" fill="${s}"/><path d="M112 178L${bare ? "122 128q3 -7 13 -6 9 2 8 9" : "126 104q2 -8 11 -6 8 2 7 10"}L136 178z" fill="${c}"/>${extra}<g class="hand"><path d="M127 56q-1 -9 2 -10 2 0 3 5v-14q0 -4 2.600 -4 2.400 0 2.600 4l.4 9 .6 -12q.2 -4 2.700 -4 2.500 0 2.500 4l-.2 13 1.600 -9q.8 -3.500 3 -3.200 2.200 .4 1.900 4l-1.700 18q-1 14 -10 14 -8 0 -9.400 -8z" fill="${s}"/><path d="M127 55q-6 -5 -7 -2 -.8 2.200 7 11z" fill="${s}"/></g></g>`;
const desk = `<path d="M0 154h160v46H0z" fill="#0a5f58"/><path d="M0 150h160v8H0z" fill="#8fe0d8"/>`;
const fig = (o) => `<svg class="shark" viewBox="0 0 160 200" aria-hidden="true" focusable="false"><path class="beam" d="M52 0h56l44 150H8z" fill="#fff3c4"/>${chair}<g class="who">${o.back || ""}${body(o.top)}${neck(o.skin, o.shade)}${o.wear || ""}${head(o.skin, o.shade)}${o.beard || ""}<g class="eyes">${eye(68, o.lid)}${eye(92, o.lid)}</g><path d="${BROW[o.brow]}" fill="none" stroke="${o.hairc}" stroke-width="3" stroke-linecap="round"/><path class="lips" d="${MOUTH[o.mouth]}" fill="${o.mouth === "big" ? "#fff" : "none"}" stroke="${o.lip || "#7a3b2e"}" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><ellipse class="talk" cx="80" cy="88" rx="7" ry="5" fill="#5a2420"/>${o.hair || ""}</g>${arm(o.skin, o.sleeve || o.top, o.bare, o.wrist)}${desk}${o.prop || ""}</svg>`;

const add = (id, first, o) => { CAST[id] = { first, svg: fig(o) }; };

add("hisaab", "Nirupama", { skin: "#d9a273", shade: "#b98253", top: "#7fae8b", hairc: "#7d8592", brow: "flat", mouth: "thin",
  back: `<circle cx="80" cy="24" r="13" fill="#b9c0cb"/><path d="M71 20q9 -7 18 0" fill="none" stroke="#8b93a1" stroke-width="2"/>`,
  wear: `<path d="M66 109l14 15 14 -15 7 3 -21 26 -21 -26z" fill="#f7f3ef"/>`,
  hair: `<path d="M52 62c-3 -24 10 -36 28 -36s31 12 28 36c-3 -14 -10 -21 -28 -21s-25 7 -28 21z" fill="#b9c0cb"/><g fill="none" stroke="#e8ecf5" stroke-width="2.400"><circle cx="68" cy="66" r="9.500"/><circle cx="92" cy="66" r="9.500"/><path d="M77.500 65h5M58.500 64l-5 -1M101.500 64l5 -1"/></g>`,
  prop: `<path d="M34 140h42l4 13H30z" fill="#f7f3ef"/><path d="M39 144h30M38 148h33" stroke="#9aa5bd" stroke-width="1.600"/><path d="M84 151l17 -10" stroke="#e0665c" stroke-width="4" stroke-linecap="round"/>` });

add("tech", "Zubin", { skin: "#e2b084", shade: "#c08d60", top: "#9aa5bd", hairc: "#5b615c", brow: "flat", mouth: "dry", lid: 1,
  wear: `<path d="M65 108l15 17 15 -17 9 6 -13 18 -11 -7 -11 7 -13 -18z" fill="#c5cddd"/><path d="M80 126v26" stroke="#7a86a2" stroke-width="2"/>`,
  hair: `<path d="M52 66c-4 -20 2 -30 9 -33 -4 8 -5 16 -5 24zM108 66c4 -20 -2 -30 -9 -33 4 8 5 16 5 24z" fill="#8f959b"/><path d="M58 38c5 -9 14 -12 22 -12s17 3 22 12c-6 -5 -13 -6 -22 -6s-16 1 -22 6z" fill="#8f959b"/><g fill="#33415f" stroke="#e8ecf5" stroke-width="2.200"><rect x="60" y="31" width="17" height="10" rx="4"/><rect x="83" y="31" width="17" height="10" rx="4"/><path d="M77 35h6" fill="none"/></g>`,
  prop: `<path d="M30 122h54l5 30H25z" fill="#cfd6e4"/><path d="M34 126h46l4 22H30z" fill="#5e6b88"/>` });

add("innov", "Omkar", { skin: "#b67a4c", shade: "#935d35", top: "#f7f3ef", sleeve: "#f7f3ef", hairc: "#4a4f55", brow: "sad", mouth: "sad", lid: 1,
  back: `<path d="M47 78c-6 -34 8 -54 33 -54s39 20 33 54q-4 12 -9 14V60H56v32q-5 -2 -9 -14z" fill="#6c727a"/>`,
  wear: `<path d="M24 168c0 -36 14 -51 38 -58l12 58zM136 168c0 -36 -14 -51 -38 -58l-12 58z" fill="#a3bd5a"/><path d="M66 109q14 12 28 0l2 7q-16 12 -32 0z" fill="#dcd5cb"/>`,
  beard: `<path d="M55 74c2 19 12 30 25 30s23 -11 25 -30c-3 9 -7 9 -12 8q-13 -5 -26 0c-5 1 -9 1 -12 -8z" fill="#6c727a"/><path d="M70 91q10 -7 20 0v3q-10 -4 -20 0z" fill="#b67a4c"/>`,
  hair: `<path d="M52 64c-4 -26 9 -39 28 -39s32 13 28 39c-4 -12 -7 -17 -13 -21 -9 5 -27 4 -33 1 -5 4 -8 10 -10 20z" fill="#6c727a"/>`,
  prop: `<path d="M38 128h26v18q0 7 -7 7H45q-7 0 -7 -7z" fill="#f7f3ef"/><path d="M64 133q9 0 8 7 -1 6 -8 6" fill="none" stroke="#f7f3ef" stroke-width="3.500"/><ellipse cx="51" cy="129" rx="12" ry="2.600" fill="#4a2f1d"/>` });

add("comp", "Bikram", { skin: "#cf9463", shade: "#a87042", top: "#4a5670", hairc: "#14181f", brow: "hard", mouth: "smirk",
  wear: `<path d="M70 109h20v10q-10 6 -20 0z" fill="#33415f"/><path d="M80 118v34" stroke="#c17d46" stroke-width="2.400" stroke-dasharray="1 9" stroke-linecap="round"/>`,
  beard: `<path d="M54.500 68c1 22 11 36 25.500 36s24.500 -14 25.500 -36c-2 10 -6 13 -10 13q-6 -5 -15.500 -1 -9.500 -4 -15.500 1c-4 0 -8 -3 -10 -13z" fill="#14181f"/><path d="M69 88q11 5 22 -4v5q-10 7 -22 3z" fill="#cf9463"/>`,
  hair: `<path d="M52 62c-5 -24 6 -38 26 -39 21 -1 33 12 30 39 -2 -9 -5 -14 -9 -17 -11 -2 -24 -3 -36 -9 -5 7 -9 14 -11 26z" fill="#14181f"/>`,
  wrist: `<path d="M127.500 78h15.500v9h-15.500z" fill="#c17d46"/><circle cx="135" cy="82.500" r="6.500" fill="#ffde59" stroke="#c17d46" stroke-width="2"/>`,
  prop: `<path d="M40 130h17l3 22H37z" fill="#0b1220" stroke="#e8ecf5" stroke-width="2"/><path d="M42 133h13l2 15H40z" fill="#c8d888"/>` });

add("paisa", "Revati", { skin: "#ecc196", shade: "#cb9b6c", top: "#f7f3ef", hairc: "#1a1420", brow: "flat", mouth: "thin", lip: "#a33d3d", lid: 1,
  back: `<path d="M44 94c-6 -44 6 -72 36 -72s42 28 36 72q-9 5 -14 1V58H58v37q-5 4 -14 -1z" fill="#1a1420"/>`,
  wear: `<path d="M70 108l10 26 10 -26 4 1 -14 44 -14 -44z" fill="#33415f"/><path d="M66 109l-10 14 24 32 24 -32 -10 -14 -14 30z" fill="#dfd8cd"/>`,
  hair: `<path d="M53 72c-6 -32 7 -47 27 -47s33 15 27 47c-3 -13 -7 -22 -13 -28 -12 4 -27 2 -34 -3 -4 8 -6 18 -7 31z" fill="#1a1420"/>`,
  prop: `<path d="M26 141h56l5 12H22z" fill="#c17d46"/><path d="M30 137h22l4 4H29z" fill="#a4652f"/>` });

add("cust", "Sudha", { skin: "#a86f45", shade: "#87532d", top: "#ffde59", hairc: "#241a16", brow: "soft", mouth: "big", lip: "#7a2f2a",
  back: `<path d="M50 74c-6 -34 8 -50 30 -50s36 16 30 50z" fill="#241a16"/><circle cx="112" cy="76" r="13" fill="#241a16"/><g fill="#f7f3ef"><circle cx="106" cy="64" r="4"/><circle cx="114" cy="62" r="4"/><circle cx="121" cy="67" r="4"/><circle cx="125" cy="75" r="4"/></g>`,
  wear: `<path d="M24 168c0 -35 13 -50 37 -57 11 13 38 38 64 57z" fill="#e0665c"/><path d="M61 111c13 16 40 40 66 57h-9c-24 -15 -47 -35 -63 -55z" fill="#f7f3ef"/>`,
  hair: `<path d="M52 66c-4 -26 8 -40 28 -40s32 14 28 40c-3 -14 -12 -23 -28 -27 -16 4 -25 13 -28 27z" fill="#241a16"/><g fill="#ffde59"><circle cx="53" cy="78" r="3.200"/><circle cx="107" cy="78" r="3.200"/></g>`,
  prop: `<g fill="#cfd6e4" stroke="#7a86a2" stroke-width="1.600"><rect x="36" y="140" width="34" height="12" rx="3"/><rect x="36" y="129" width="34" height="11" rx="3"/><path d="M41 129q0 -8 12 -8t12 8" fill="none" stroke-width="3"/></g>` });

add("rider", "Imran", { skin: "#c48a58", shade: "#9f6a3c", top: "#c8d888", hairc: "#231b17", brow: "soft", mouth: "smile", bare: 1,
  wear: `<path d="M65 108l15 16 15 -16 8 5 -12 17 -11 -6 -11 6 -12 -17z" fill="#e3ecb8"/><path d="M80 125v28" stroke="#95a653" stroke-width="2"/>`,
  beard: `<path d="M55 72c2 21 12 31 25 31s23 -10 25 -31c-2 10 -5 14 -9 17q-16 13 -32 0c-4 -3 -7 -7 -9 -17z" fill="#231b17" opacity=".55"/>`,
  hair: `<path d="M53 60c-3 -23 9 -35 27 -35s30 12 27 35c-2 -7 -4 -12 -7 -15 -13 4 -27 4 -40 0 -3 3 -5 8 -7 15z" fill="#231b17"/><path d="M103 72l12 -17" stroke="#e0665c" stroke-width="4" stroke-linecap="round"/>`,
  prop: `<path d="M38 126h20q3 0 3 3v23H35v-23q0 -3 3 -3z" fill="#33415f"/><path d="M55 126v-12" stroke="#33415f" stroke-width="4" stroke-linecap="round"/><path d="M40 132h16M40 137h16M40 142h16" stroke="#c8d888" stroke-width="2"/>` });

add("dil", "Tanya", { skin: "#d69c6c", shade: "#b17a4b", top: "#ffde59", hairc: "#6b2f22", brow: "one", mouth: "smirk", lip: "#a33d3d",
  back: `<path d="M50 72c-5 -32 8 -48 30 -48s35 16 30 48z" fill="#6b2f22"/>`,
  wear: `<path d="M69 108l11 28 11 -28 3 1 -14 46 -14 -46z" fill="#263528"/><path d="M66 109l-11 12 25 34 25 -34 -11 -12 -14 32z" fill="#f2c92f"/>`,
  hair: `<path d="M52 66c-5 -27 7 -42 29 -42 21 0 32 15 27 42 -3 -9 -5 -13 -8 -16 -16 0 -30 -4 -38 -13 -2 9 -6 16 -10 29z" fill="#6b2f22"/>`,
  prop: `<circle cx="51" cy="139" r="13" fill="#f7f3ef" stroke="#e0665c" stroke-width="3.500"/><path d="M51 126v-6M46 119h10" stroke="#e0665c" stroke-width="4" stroke-linecap="round"/><path d="M51 139v-8M51 139l5 3" stroke="#263528" stroke-width="2.200" stroke-linecap="round"/>` });

add("sale", "Lokesh", { skin: "#8f5a36", shade: "#6f4327", top: "#7b5ea7", hairc: "#1f1512", brow: "one", mouth: "big", lip: "#5a2420",
  wear: `<path d="M64 109l16 24 16 -24 8 3 -14 22 -10 14 -10 -14 -14 -22z" fill="#f3c9a5"/><path d="M62 110l-8 12 24 46h4l24 -46 -8 -12 -18 36z" fill="#654a8d"/>`,
  beard: `<path d="M64 85q8 -8 16 -3 8 -5 16 3 -8 1 -16 -1 -8 2 -16 1z" fill="#1f1512"/>`,
  hair: `<path d="M53 61c-5 -16 2 -30 14 -33 14 -6 34 1 39 12 3 7 3 14 1 21 -2 -8 -5 -12 -9 -14 -12 2 -25 1 -36 -2 -5 3 -7 8 -9 16z" fill="#1f1512"/><g fill="#1f1512"><circle cx="62" cy="38" r="9"/><circle cx="71" cy="28" r="10"/><circle cx="85" cy="23" r="11"/><circle cx="99" cy="26" r="10"/><circle cx="107" cy="35" r="8"/></g>`,
  prop: `<path d="M34 134l30 -12v28l-30 -10z" fill="#fff4e6"/><path d="M62 120q7 0 7 16t-7 16q-4 -6 -4 -16t4 -16z" fill="#e8765c"/><path d="M38 141l3 12h8l-3 -10z" fill="#e8765c"/>` });

add("grow", "Farida", { skin: "#c08a63", shade: "#9a6845", top: "#6fa8dc", hairc: "#17120f", brow: "hard", mouth: "flat", lip: "#7a3b2e", bare: 1,
  back: `<path d="M49 92c-5 -40 4 -66 31 -66s36 26 31 66q-6 4 -12 2V56H61v38q-6 2 -12 -2z" fill="#17120f"/>`,
  wear: `<path d="M44 116q9 -5 20 -7l10 59H36c0 -22 1 -40 8 -52zM116 116q-9 -5 -20 -7l-10 59h38c0 -22 -1 -40 -8 -52z" fill="#e98a3a"/><path d="M46 140l24 -3M114 140l-24 -3" stroke="#fff2b0" stroke-width="5"/><path d="M68 108l12 13 12 -13 5 4 -11 16 -6 -6 -6 6 -11 -16z" fill="#8fbfe8"/>`,
  hair: `<path d="M51 70c-4 -30 8 -45 29 -45s33 15 29 45c-2 -6 -3 -10 -4 -14 -16 3 -34 3 -50 0 -1 4 -2 8 -4 14z" fill="#17120f"/><path d="M92 29q9 8 9 28l-6 .6q0 -18 -8 -29.500z" fill="#e8ecf5"/>`,
  prop: `<path d="M32 122h42v30H32z" fill="#f7f3ef"/><path d="M32 122h42v7H32z" fill="#e0665c"/><g stroke="#9aa5bd" stroke-width="1.400"><path d="M42 129v23M53 129v23M64 129v23M32 137h42M32 145h42"/></g><path d="M34 131l6 5M40 131l-6 5M45 131l6 5M51 131l-6 5M56 131l6 5M62 131l-6 5M34 139l6 5M40 139l-6 5" stroke="#e0665c" stroke-width="1.800" stroke-linecap="round"/>` });
}
