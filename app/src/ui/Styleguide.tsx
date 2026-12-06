// /styleguide (story D1): every component once, with demo data. Shown only in builds made with VITE_STYLEGUIDE=1.
import { useState, type ReactNode } from "react";
import { KadhaiIcon, ScooterIcon } from "./LineIcons";
import { AppBar, Button, Chip, Empty, Sheet, Skeleton, Stepper, StickyBar, Tile, Timeline, Waiting } from "./index";

const Block = ({ name, children }: { name: string; children: ReactNode }) => (
  <section data-testid={`sg-${name}`} style={{ marginBottom: "var(--gs-space-6)" }}>
    <h2>{name}</h2>
    {children}
  </section>
);

export function Styleguide() {
  const [qty, setQty] = useState(1);
  const [veg, setVeg] = useState(true);
  const [open, setOpen] = useState(false);
  return (
    <main className="shell">
      <h1>Styleguide</h1>
      <Block name="AppBar"><AppBar title="Menu" onBack={() => undefined} /></Block>
      <Block name="Tile"><Tile title="Dal Makhani" meta="Hauz Khas Kitchen" price="₹220" veg><Button>Add</Button></Tile></Block>
      <Block name="Chip"><Chip selected={veg} onClick={() => setVeg(!veg)}>Veg only</Chip></Block>
      <Block name="Stepper"><Stepper label="Demo dish" value={qty} onChange={setQty} /></Block>
      <Block name="StickyBar"><p className="ui-meta">Sticks to the bottom of the screen.</p></Block>
      <Block name="Timeline"><Timeline steps={["Placed", "Cooking", "On the way", "Delivered"]} current={1} /></Block>
      <Block name="Sheet"><Button onClick={() => setOpen(true)}>Open sheet</Button></Block>
      <Block name="Button"><Button>Primary</Button> <Button variant="ghost">Ghost</Button></Block>
      <Block name="Sign-in pictures"><div className="sg-icons" style={{ display: "flex", gap: "var(--gs-space-6)", justifyContent: "center" }}><span aria-hidden="true" className="ui-bellbadge ui-hero-abs"><svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" /><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" /></svg></span><KadhaiIcon /><ScooterIcon /></div></Block>
      <Block name="Empty"><Empty title="No orders yet" hint="Pick a dish to start." /></Block>
      <Block name="Skeleton"><Skeleton lines={3} /></Block>
      <Block name="Waiting (story 1999)"><div style={{ position: "relative", height: 200, transform: "translateZ(0)" }}><Waiting /></div></Block>
      <StickyBar><Button>View cart · ₹220</Button></StickyBar>
      <Sheet open={open} title="Demo sheet" onClose={() => setOpen(false)}>A sheet slides up over the page.</Sheet>
    </main>
  );
}
