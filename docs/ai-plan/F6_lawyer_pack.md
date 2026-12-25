This list (keep_list@1.0.0) is not legal advice. Every rule marked open waits for the lawyer.

## Open questions

- Q1: The one-year keep of Rule 8(3) against our hard delete.
- Q2: May an order stay with the name taken off?
- Q3: May a ride summary with no position stay after 30 days?
- Q4: Does learning from name-off orders (P4) need its own yes?
- Q5: Is a rider's place history worker data, with other rules?

Rules still open: K01, K02, K03, K04, K05, K06, K07, K08, K09, K10, K11, K12, K13, K14, K15, K16, K17, K18, K19, K20, K21, K22, K23, K24, K25, K26, K27, K28, K29

## The keep list

| Id | What | Whose | Purpose | Keep | On delete | Status |
| --- | --- | --- | --- | --- | --- | --- |
| K01 | orders: Orders with the name, phone, address, drop point, notes and pin code. delete_my_account deletes the order; the older purge_deleted_accounts_v2 takes the name off instead. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K02 | order_events: The steps of each order. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K03 | rider_pings: The rider's places while online. | rider | P3 The rider's live place while online | 30 days | delete | today, open |
| K04 | otp_codes: Login codes. | customer | P1 Run your order | 1 day | delete | today, open |
| K05 | decision_log: Lines that say why the app chose a step of an order. | customer | P2 Deliver your order | Until you delete your account | delete | today, open |
| K06 | feedback: Feedback and notes a person sends. | customer | P6 Feedback and stars | Until you delete your account | delete | today, open |
| K07 | addresses: Saved addresses and pin codes. | customer | P2 Deliver your order | Until you delete your account | delete | today, open |
| K08 | customers: The customer's own row. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K09 | profiles: The profile of a login. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K10 | order_tracking: The tracking link of an order. | customer | P2 Deliver your order | Until you delete your account | delete | today, open |
| K11 | push_devices: The address of a phone for alerts. | customer | P5 Alerts on your phone | Until you delete your account | delete | today, open |
| K12 | push_subscriptions: Web alert sign-ups. | customer | P5 Alerts on your phone | Until you delete your account | delete | today, open |
| K13 | push_outbox: Alerts waiting to be sent. | customer | P5 Alerts on your phone | Until you delete your account | delete | today, open |
| K14 | coupons: Coupons given to a person. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K15 | order_ratings: Stars given to an order. They go with the order (on delete cascade). | customer | P6 Feedback and stars | Until you delete your account | delete | today, open |
| K16 | area_requests: Asks to serve a new area. delete_my_leftovers deletes them. | customer | P5 Alerts on your phone | Until you delete your account | delete | today, open |
| K17 | riders: The rider's name, phone and latest place. No rider delete path today (Q5). | rider | P2 Deliver your order | Until you delete your account | keep | today, open |
| K18 | auth.users: The login itself. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K19 | session_links: Links between a phone's session and a login. | customer | P1 Run your order | Until you delete your account | delete | today, open |
| K20 | open_alerts: Alerts not yet seen. | customer | P5 Alerts on your phone | Until you delete your account | delete | today, open |
| K21 | google_drive_feedback: Feedback pictures and reports outside the database (Google Drive). Deleted by hand on request. | customer | P6 Feedback and stars | Until you delete your account | keep | today, open |
| K22 | decision_lines: Decision lines of the AI plan, like decision_log today. | customer | P4 Learn from past orders, with no name in them | Until you delete your account | delete | proposed, open |
| K23 | state_changes: Each change of an order's or a rider's state, with its time. | rider | P4 Learn from past orders, with no name in them | 365 days | keep | proposed, open |
| K24 | shown_times: The times shown to a customer. They go with the order (on delete cascade). | customer | P4 Learn from past orders, with no name in them | Until you delete your account | delete | proposed, open |
| K25 | ride_summaries: One summary per ride, with no position in it. | rider | P4 Learn from past orders, with no name in them | 365 days | keep | proposed, open |
| K26 | data_health_findings: Findings of the data health checks. | none | P4 Learn from past orders, with no name in them | 90 days | delete | proposed, open |
| K27 | consent_lines: Each yes or no a person gives to a purpose. | any | P1 Run your order | Until you delete your account | delete | proposed, open |
| K28 | order_photos: Photos of a packed bag, taken by choice (no photo by default). Deleted after 30 days (owner, 11 Dec 2026). | customer | P1 Run your order | 30 days | delete | proposed, open |
| K29 | order_rating_tags: Tags a customer picks with the stars. Kept like the stars, until the account is deleted (owner, 11 Dec 2026). | customer | P6 Feedback and stars | Until you delete your account | delete | proposed, open |
