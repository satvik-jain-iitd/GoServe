// CR-0189: Contact and complaints, from You. Who to call, where to write, our grievance officer, where to go if it is not settled, and who we are. The same page stands at /contact/
// for people without the app (src/legal/pages.ts); the facts of both come from src/legal/facts.ts. The support number is the one the admin set, never one in the code.
import { useEffect, useState } from "react";
import { useBackCloses } from "../lib/back";
import { getClient } from "../lib/supabase";
import { readSupportPhone } from "../lib/supportPhone";
import { FACTS, type Facts } from "../legal/facts";
import { Icon } from "../ui/icons";

const svg = (d: React.ReactNode) => <svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;
const PHONE = svg(<path d="M7 4h3l1.500 4-2 1.500a11 11 0 0 0 5 5l1.500-2 4 1.500v3a2 2 0 0 1-2 2A15 15 0 0 1 5 6a2 2 0 0 1 2-2z" />);
const MAIL = svg(<><rect x="3.5" y="5.500" width="17" height="13" rx="1.500" /><path d="M4 7l8 6 8-6" /></>);
const USER = svg(<><circle cx="12" cy="8.500" r="3.500" /><path d="M5 20c0-4 3-6.500 7-6.500s7 2.500 7 6.500" /></>);
const GOV = svg(<path d="M4 9.500L12 5l8 4.500zM5.500 19.500h13M7 9.500v8M12 9.500v8M17 9.500v8" />);
const HAT = svg(<path d="M7 14.500A4 4 0 0 1 7.500 6.500a5 5 0 0 1 9 0A4 4 0 0 1 17 14.500V20H7zM7 17h10" />);
const NUM = svg(<path d="M9 4L7.500 20M16.500 4L15 20M4.500 9h15M4 15h15" />);
const fill = (words: string) => <mark className="ui-fill">{words}</mark>;

export function ContactPage({ onBack, facts = FACTS, readPhone = () => readSupportPhone(getClient()) }: { onBack: () => void; facts?: Facts; readPhone?: () => Promise<string | null> }) {
  useBackCloses(true, onBack);
  const [phone, setPhone] = useState<string | null>(null);   // a failed read, or no number set: the row stands without a number to tap
  useEffect(() => { let alive = true; readPhone().then((n) => alive && setPhone(n), () => undefined); return () => { alive = false; }; }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const row = (icon: React.ReactNode, title: React.ReactNode, words: React.ReactNode, href?: string) => <li><i aria-hidden="true">{icon}</i>{href ? <a href={href}><b>{title}</b>{words}</a> : <span><b>{title}</b>{words}</span>}</li>;
  const o = facts.officer, three = facts.cin && facts.gstin && facts.fssai ? `CIN ${facts.cin}. GSTIN ${facts.gstin}. FSSAI ${facts.fssai}.` : null;
  return (
    <section className="ui-page ui-about ui-contact" aria-label="Contact and complaints">
      <div className="ui-page-top" aria-hidden="true" style={{ height: 130 }} />
      <header className="ui-tall-head"><button type="button" className="ui-back" aria-label="Back" onClick={onBack}><Icon name="prev" size={24} /></button><div><h1>Contact and complaints</h1><p>A person answers.</p></div></header>
      <div className="ui-about-in">
        <div className="ui-about-card"><b>Every complaint gets a number.</b><span>We answer in 48 hours and settle it within a month.</span></div>
        <ul>
          {row(PHONE, "Call support", "For an order that is running.", phone ? `tel:+91${phone}` : undefined)}
          {row(MAIL, "Write to us", facts.mail, `mailto:${facts.mail}`)}
          {row(USER, "Our grievance officer", o ? `${o.name}, ${o.title}. ${o.phone}, ${o.email}` : fill("Name, phone and email: yours to fill"), o ? `mailto:${o.email}` : undefined)}
        </ul>
        <h2>Not settled?</h2>
        <ul>{row(GOV, "National Consumer Helpline", "Call 1915. It is free.", "tel:1915")}</ul>
        <h2>Who we are</h2>
        <ul>
          {row(HAT, facts.company, <>GoServe is our name. {facts.address ?? fill("Registered address: yours to fill")}</>)}
          {row(NUM, "CIN, GSTIN, FSSAI", three ?? fill("Three numbers: yours to fill"))}
        </ul>
      </div>
    </section>
  );
}
