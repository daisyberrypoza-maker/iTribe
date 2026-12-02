# iTribe launch compliance audit — baseline

**Audit date:** 2 December 2026  
**Audited ref:** `main` at `76e07cb6cfe71b8fba37a8cff5b9bb953d54982e`  
**Status:** Initial source review only. This is not a legal opinion, security certification, accessibility conformance report, or proof of production behavior.

## Evidence reviewed

- `frontend/src/pages/Terms.jsx` and `mobile/src/screens/Terms.js`: Terms of Service / EULA content exists on both clients. It states an effective date of 26 November 2026 and includes account, user-content licence, prohibited conduct, reporting/moderation, privacy, availability/termination and changes sections.
- `backend/src/routes/auth.js`: password registration requires `termsAccepted === true` and records `termsAcceptedAt`; new Google registrations also require the flag. The registration path accepts username, password, display name, email and country. Existing Google-account sign-in does not create a new consent record.
- `backend/src/middleware/requireTerms.js`: publishing is blocked for accounts without `termsAcceptedAt`.
- `backend/migrations/046-terms-acceptance-message-reports.sql`: adds `users.termsAcceptedAt` and a message-report table.
- `frontend/package.json`: web dependencies include React, React DOM, React Router, Zustand, Lucide and Capacitor packages. This is not a complete runtime SDK inventory; inspect lockfiles, mobile dependencies, dynamically loaded scripts and production network traffic.
- `backend/src/server.js`: API CORS is configured from server configuration; no cookie-consent or privacy-preference mechanism was confirmed in the reviewed excerpts.
- `README.md`: the Find/Flip/Fix workflow records offers and completion confirmations only; it explicitly says it does not collect, escrow, verify, refund or transfer money. Paystack real-money integration remains a release blocker.

## Checklist

| # | Requirement | Initial status | Evidence / remaining work |
|---|---|---|---|
| 1 | Privacy policy | **Not verified** | Terms references a Privacy Policy, but a public, complete policy was not found in the reviewed files. Document actual data, purposes, lawful bases, recipients, retention, rights and contact details. |
| 2 | Terms of service | **Present; review required** | Web and mobile Terms pages exist. Confirm versioning, acceptance timestamp/version, age rules, moderation appeals, liability and governing law with counsel. |
| 3 | Refund policy | **Not verified / feature-dependent** | No refund policy verified. The documented Find/Flip/Fix flow does not process payments or refunds. Do not promise refunds for a payment flow that is not implemented. |
| 4 | Cookie policy | **Not verified** | Inventory cookies, local storage, service workers and other browser storage; explain purpose, duration and controls. |
| 5 | Cookie consent banner | **Not verified** | No consent banner or preference centre confirmed. Essential storage must be separated from optional analytics/advertising and optional tags must wait for consent where required. |
| 6 | Check form consents | **Partial** | Registration Terms flag is enforced by the API. Audit every form, marketing opt-in, upload, live, messaging and sensitive-data flow; optional consent must be separate and unchecked by default. |
| 7 | Collect only needed data | **Partial / unverified** | Registration fields are known. Map each field and event to a documented purpose, retention period and access policy; remove unnecessary collection. |
| 8 | Audit third-party SDKs | **Not verified** | Web package list is only a starting point. Review mobile dependencies, lockfiles, scripts, media providers, push, analytics, crash reporting, ads and network destinations. |
| 9 | Remove dark patterns | **Not verified** | Test signup, permissions, consent, subscriptions, account deletion and cancellation for equal prominence, clear choices and no coercive defaults. |
| 10 | No hidden fees | **Not verified** | Review every paid feature, checkout, creator payout, coin/gift purchase and confirmation screen. Display total price, currency, taxes and recurring terms before confirmation. |
| 11 | No fake reviews | **Not verified** | Inspect review/testimonial surfaces and moderation. Do not seed, fabricate, buy or selectively misrepresent reviews. |
| 12 | No unsupported claims | **Partial** | README explicitly limits claims about Find/Flip/Fix money handling. Review all public marketing, creator earnings, rankings, verification and safety claims against actual behavior. |
| 13 | Add alt text | **Not verified** | Audit meaningful images, avatars, controls and media thumbnails. Decorative images should be hidden from assistive technology; user-uploaded media needs an author-provided description option where appropriate. |
| 14 | Fix color contrast | **Not verified** | Run automated contrast checks and manual checks for text, controls, focus indicators and active/inactive states in light and dark surfaces. |
| 15 | Keyboard navigation | **Not verified** | Test all web routes, dialogs, menus, media controls and forms with keyboard only; verify visible focus, logical order and Escape behavior. |
| 16 | Business details | **Blocked on owner information** | Legal entity/operator name, registered address, jurisdiction and support contact were not established from reviewed source. Obtain confirmed details before publishing. |
| 17 | Age consent for kids | **Not verified / high priority** | Define minimum age and parental-consent process based on launch jurisdictions. Audit birth-date handling, age gates, child safety and age-appropriate defaults. Do not infer age from country or account metadata. |
| 18 | Unsubscribe link | **Not verified** | Identify all marketing email/push campaigns. Add a working one-step unsubscribe/preferences route and honor suppression across providers. |
| 19 | License stock images | **Not verified** | Create an asset register with source, licence, permitted use, attribution and expiry. Repository presence alone does not prove rights. |
| 20 | Data deletion | **Not verified** | Terms says users may request deletion through account settings, but the reviewed excerpts do not prove a working deletion workflow. Verify in-app request, identity checks, deletion/anonymisation, backups, provider propagation and completion notice. |

## Release blockers before claiming compliance

1. Obtain confirmed legal operator details, launch countries, minimum age, support contact and governing-law instructions.
2. Produce accurate privacy, cookie, terms and refund disclosures from a verified data/vendor/payment inventory; have qualified counsel review them.
3. Verify data deletion end-to-end, including media, messages, backups and third-party processors; document exceptions and retention.
4. Complete SDK/tag inventory and consent gating before enabling non-essential tracking.
5. Run web and native accessibility tests; preserve test evidence.
6. Review all monetisation and marketing claims against shipped capabilities. Do not represent unimplemented payment/refund workflows as available.

## Scope and limitations

This baseline is based on repository source inspection, not a running production environment. It does not establish which cookies are set in production, which SDKs execute at runtime, whether all forms enforce consent, whether account deletion works, whether images are licensed, or whether accessibility criteria pass. No database migration, production setting, Railway operation or deployment was performed as part of this audit.
