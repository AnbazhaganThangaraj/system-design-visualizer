import { useState } from "react";

type Waf = "yes" | "partly" | "no";

interface Risk {
  id: string;
  name: string;
  note?: string;
  what: string;
  example: string;
  prevent: string[];
  where: string[];
  waf: Waf;
}

/** OWASP Top 10:2025, summarised in our own words. */
const RISKS: Risk[] = [
  {
    id: "A01",
    name: "Broken Access Control",
    note: "Still #1. Now includes SSRF.",
    what: "Users can act outside their permissions: read someone else's data, call admin endpoints, or make the server fetch internal URLs for them (SSRF).",
    example: "Changing /api/orders/1001 to /1002 returns another customer's order.",
    prevent: [
      "Check authorization on the server for every request and every object",
      "Deny by default; grant the least privilege",
      "Allow-list outbound URLs the server may fetch (SSRF)",
    ],
    where: ["Service code", "API gateway (scopes)"],
    waf: "no",
  },
  {
    id: "A02",
    name: "Security Misconfiguration",
    note: "Up from #5.",
    what: "Insecure defaults or settings: default passwords, debug mode in production, open storage buckets, verbose errors, missing security headers.",
    example: "A cloud storage bucket left public exposes customer files.",
    prevent: [
      "Hardened, repeatable config as code",
      "Turn off unused features, ports and sample apps",
      "Scan config and set security headers (CSP, HSTS)",
    ],
    where: ["Infrastructure", "CI/CD checks", "Edge headers"],
    waf: "partly",
  },
  {
    id: "A03",
    name: "Software Supply Chain Failures",
    note: "New name; expands 'Vulnerable and Outdated Components'.",
    what: "Risk from everything you didn't write: dependencies, build tools, CI pipelines, container images and package registries, including compromised or malicious packages.",
    example: "A popular npm package is hijacked and ships code that steals tokens.",
    prevent: [
      "Keep an inventory (SBOM) and patch quickly",
      "Pin versions, use lockfiles and trusted registries",
      "Scan dependencies; protect and sign builds",
    ],
    where: ["CI/CD pipeline", "Dependency scanning"],
    waf: "no",
  },
  {
    id: "A04",
    name: "Cryptographic Failures",
    note: "Down from #2.",
    what: "Sensitive data exposed through missing or weak crypto: plain HTTP, old TLS, weak hashing, hard-coded keys.",
    example: "Passwords stored as unsalted MD5 are cracked after a database leak.",
    prevent: [
      "TLS everywhere; encrypt sensitive data at rest",
      "Hash passwords with Argon2, bcrypt or scrypt",
      "Keep keys in a KMS or vault, never in code",
    ],
    where: ["TLS at the edge", "Service code", "Key management"],
    waf: "no",
  },
  {
    id: "A05",
    name: "Injection",
    note: "Down from #3. Includes XSS.",
    what: "Untrusted input is treated as code: SQL, NoSQL, OS commands, LDAP, or script in a page (XSS).",
    example: "' OR 1=1 -- in a login form returns every user.",
    prevent: [
      "Parameterized queries or a safe ORM",
      "Validate input; encode output for its context",
      "Never build shell commands from input",
    ],
    where: ["Service code", "WAF as a backstop"],
    waf: "partly",
  },
  {
    id: "A06",
    name: "Insecure Design",
    what: "The flaw is in the design itself, not a coding slip: no rate limit on password reset, a checkout that trusts the price sent by the client.",
    example: "Unlimited OTP attempts let an attacker brute-force a 6-digit code.",
    prevent: [
      "Threat-model features before building them",
      "Use proven patterns and secure defaults",
      "Write abuse cases alongside user stories",
    ],
    where: ["Design reviews", "Architecture"],
    waf: "no",
  },
  {
    id: "A07",
    name: "Authentication Failures",
    note: "Renamed from 'Identification and Authentication Failures'.",
    what: "Weaknesses in proving who someone is: credential stuffing, weak passwords, no MFA, sessions that never expire.",
    example: "Leaked passwords from another site work here because there's no MFA or rate limit.",
    prevent: [
      "MFA, and check passwords against breach lists",
      "Rate-limit and lock out login attempts",
      "Short-lived sessions or tokens; use OIDC rather than rolling your own",
    ],
    where: ["Identity provider", "API gateway", "Rate limiter"],
    waf: "partly",
  },
  {
    id: "A08",
    name: "Software or Data Integrity Failures",
    what: "Trusting code or data without checking it hasn't been tampered with: unsigned updates, insecure deserialization, scripts loaded from a CDN without integrity checks.",
    example: "An app deserializes a cookie into objects, and a crafted cookie runs code.",
    prevent: [
      "Verify signatures on updates and artifacts",
      "Use Subresource Integrity for third-party scripts",
      "Don't deserialize untrusted data into objects",
    ],
    where: ["CI/CD pipeline", "Service code"],
    waf: "no",
  },
  {
    id: "A09",
    name: "Security Logging & Alerting Failures",
    note: "Renamed: alerting, not just monitoring.",
    what: "Attacks go unnoticed because events aren't logged, logs aren't watched, or nobody is alerted in time.",
    example: "Thousands of failed logins over a week trigger no alert.",
    prevent: [
      "Log logins, access failures and admin actions with context",
      "Send logs to a central system (SIEM) with alerts",
      "Have an incident response plan and test it",
    ],
    where: ["Observability", "SIEM", "On-call"],
    waf: "no",
  },
  {
    id: "A10",
    name: "Mishandling of Exceptional Conditions",
    note: "New in 2025.",
    what: "Errors and edge cases handled badly: failing open, leaking stack traces, or leaving data half-written when something goes wrong.",
    example: "The auth service times out and the code treats 'no answer' as 'allowed'.",
    prevent: [
      "Fail closed: deny when a check errors or times out",
      "Return generic errors; log the details internally",
      "Use transactions so failures roll back cleanly",
    ],
    where: ["Service code", "Error handling"],
    waf: "no",
  },
];

const WAF_LABEL: Record<Waf, { text: string; cls: string }> = {
  yes: { text: "WAF can block it", cls: "bg-emerald-500/10 text-emerald-500" },
  partly: { text: "WAF helps a little", cls: "bg-amber-500/10 text-amber-500" },
  no: { text: "WAF can't see it", cls: "bg-rose-500/10 text-rose-500" },
};

/** Browse the OWASP Top 10:2025 with prevention and where each is caught. */
export function OwaspTop10() {
  const [sel, setSel] = useState(0);
  const r = RISKS[sel];
  const waf = WAF_LABEL[r.waf];

  return (
    <section className="rounded-2xl border border-line bg-panel p-3 sm:p-5">
      <div className="mb-3 flex flex-wrap items-baseline gap-2">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
          OWASP Top 10:2025
        </h2>
        <span className="font-mono text-[11px] text-faint">
          tap a category · source: owasp.org/Top10
        </span>
      </div>

      <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10" role="tablist">
        {RISKS.map((x, n) => (
          <button
            key={x.id}
            type="button"
            role="tab"
            aria-selected={n === sel}
            aria-label={`${x.id} ${x.name}`}
            onClick={() => setSel(n)}
            className={`rounded-md border px-1 py-1.5 font-mono text-xs transition ${
              n === sel
                ? "border-accent bg-accent/15 text-accent"
                : "border-line text-muted hover:bg-panel-2 hover:text-ink"
            }`}
          >
            {x.id}
          </button>
        ))}
      </div>

      <div className="mt-4" role="tabpanel" aria-live="polite">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">
            <span className="font-mono text-accent">{r.id}</span> {r.name}
          </h3>
          <span className={`rounded-md px-2 py-0.5 text-xs ${waf.cls}`}>{waf.text}</span>
        </div>
        {r.note && <p className="mt-0.5 font-mono text-[11px] text-faint">{r.note}</p>}
        <p className="mt-2 text-sm leading-relaxed text-muted">{r.what}</p>

        <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-sm">
          <span className="font-mono text-[10px] uppercase tracking-wider text-rose-500">
            Example
          </span>
          <p className="text-muted">{r.example}</p>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              How to prevent it
            </div>
            <ul className="space-y-1 text-sm text-muted">
              {r.prevent.map((p) => (
                <li key={p} className="flex gap-2">
                  <span className="text-emerald-500">✓</span>
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="mb-1 font-mono text-[10px] uppercase tracking-wider text-faint">
              Caught at
            </div>
            <div className="flex flex-wrap gap-1.5">
              {r.where.map((w) => (
                <span
                  key={w}
                  className="rounded-md border border-line px-2 py-0.5 text-xs text-muted"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
