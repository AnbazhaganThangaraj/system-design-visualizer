import { useEffect, useState } from "react";

const LAYERS = [
  [7, "Application", "HTTP, DNS"],
  [6, "Presentation", "TLS, encoding"],
  [5, "Session", "TLS session"],
  [4, "Transport", "TCP, UDP, ports"],
  [3, "Network", "IP, routing"],
  [2, "Data link", "Ethernet, Wi-Fi"],
  [1, "Physical", "fibre, radio, copper"],
] as const;

interface Hop {
  zone: string;
  title: string;
  text: string;
  layers: number[];
  checks: string[];
  fail: string;
}

const HOPS: Hop[] = [
  {
    zone: "Your device",
    title: "Browser or app",
    text: "Builds the request: method, URL, headers, cookies or token. Checks its own cache first and upgrades to HTTPS if the site uses HSTS.",
    layers: [7],
    checks: ["Browser cache", "HSTS", "CORS (on the response)"],
    fail: "Cache hit: no network call at all.",
  },
  {
    zone: "Your device",
    title: "DNS lookup",
    text: "Turns the domain into an IP: OS cache, then a resolver that walks root → TLD → authoritative server. A global load balancer at the authoritative step answers with the nearest healthy region.",
    layers: [7, 4, 3],
    checks: ["DNS cache and TTL", "Health-based answer (GSLB)", "DNSSEC (optional)"],
    fail: "No answer: the request never leaves the device.",
  },
  {
    zone: "Your device",
    title: "TCP handshake",
    text: "SYN → SYN-ACK → ACK to port 443 opens a reliable connection: one round trip before any data. HTTP/3 uses QUIC over UDP and merges this with TLS.",
    layers: [4, 3],
    checks: ["Port open", "Connection limits"],
    fail: "Timeout or reset: the server or a firewall dropped the SYN.",
  },
  {
    zone: "Your device",
    title: "TLS handshake",
    text: "The client sends SNI (which site), the server sends its certificate, and both agree keys. From here everything is encrypted. With mTLS the client sends a certificate too.",
    layers: [6, 5],
    checks: [
      "Certificate valid and trusted",
      "Hostname matches",
      "TLS version and ciphers",
      "Client cert (mTLS only)",
    ],
    fail: "Bad certificate: the browser shows a warning and stops.",
  },
  {
    zone: "Internet",
    title: "Across the internet",
    text: "The request is wrapped layer by layer: HTTP inside TLS inside TCP inside an IP packet inside an Ethernet or Wi-Fi frame, sent as bits. Your router NATs it; ISPs route it hop by hop, with BGP choosing paths between networks.",
    layers: [3, 2, 1],
    checks: ["NAT on your router", "Routing, TTL hop limit"],
    fail: "Packet loss: TCP retransmits, and you see it as latency.",
  },
  {
    zone: "Edge",
    title: "CDN / edge",
    text: "The nearest edge server answers static files from cache and absorbs large DDoS floods before they reach your data centre. Dynamic calls pass through to the origin.",
    layers: [7, 4, 3],
    checks: ["Cache hit or miss", "Geo blocking", "DDoS absorption"],
    fail: "Cache hit: the response comes straight back from the edge.",
  },
  {
    zone: "Edge",
    title: "Network firewall",
    text: "Filters by IP, port and protocol before anything is parsed: drops SYN floods, known-bad IPs and traffic to closed ports.",
    layers: [4, 3],
    checks: ["IP allow and deny lists", "Port and protocol rules", "SYN flood protection"],
    fail: "Blocked: the packet is dropped silently.",
  },
  {
    zone: "Data centre",
    title: "L4 load balancer",
    text: "Spreads TCP connections across a pool by IP and port. It never reads the HTTP, which makes it fast, and it removes servers that fail health checks.",
    layers: [4, 3],
    checks: ["Health checks", "Round robin / least connections"],
    fail: "No healthy target: connection refused or 503.",
  },
  {
    zone: "Data centre",
    title: "WAF",
    text: "Inspects the decrypted HTTP request itself: URL, headers and body.",
    layers: [7],
    checks: ["SQL injection, XSS (OWASP Top 10)", "Bot detection", "L7 flood rules"],
    fail: "Attack pattern: 403, and nothing behind it sees the request.",
  },
  {
    zone: "Data centre",
    title: "L7 load balancer / ingress",
    text: "Terminates TLS (or re-encrypts) and routes by host and path, for example /payments to one service and /users to another. Adds headers like X-Forwarded-For.",
    layers: [7, 6],
    checks: ["TLS termination", "Host and path routing", "Sticky sessions (if used)"],
    fail: "No route: 404 from the ingress.",
  },
  {
    zone: "Platform",
    title: "API gateway",
    text: "One front door for all APIs: who is calling, are they allowed, and are they over their limit.",
    layers: [7],
    checks: [
      "API key, OAuth or JWT",
      "Scopes and permissions",
      "Rate limits and quotas",
      "Request size and schema",
    ],
    fail: "401 / 403 for auth, 429 for over the limit.",
  },
  {
    zone: "Platform",
    title: "Service",
    text: "Business logic: validates input, applies rules, calls other services. Inside the cluster a service mesh can add mTLS, retries, timeouts and circuit breakers.",
    layers: [7],
    checks: ["Input validation", "Business rules", "Timeouts and circuit breakers"],
    fail: "Bug or dependency down: 500 or 503, ideally with a clear error.",
  },
  {
    zone: "Data",
    title: "Cache and database",
    text: "Reads try the cache first; a miss goes to the database and fills the cache. Writes go to the database, often in a transaction.",
    layers: [7, 4],
    checks: ["Cache hit or miss", "DB auth and network policy", "Transactions and constraints"],
    fail: "DB slow: latency climbs. Pool exhausted: errors.",
  },
  {
    zone: "Back to you",
    title: "Response",
    text: "The response goes back the same way, may be cached at the edge, then the device decrypts, parses and renders it. The round trip is usually tens to a few hundred milliseconds.",
    layers: [7, 6, 5, 4, 3, 2, 1],
    checks: ["Compression", "Cache-Control headers", "CORS in the browser"],
    fail: "Slow? Look at DNS, handshakes and the slowest hop first.",
  },
];

/** Step-through of every hop a request takes, with the OSI layers each one reads. */
export function OsiJourney() {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const hop = HOPS[i];
  const atEnd = i >= HOPS.length - 1;
  const running = playing && !atEnd;

  useEffect(() => {
    if (!running) return;
    const t = setTimeout(() => setI((n) => n + 1), 2200);
    return () => clearTimeout(t);
  }, [running, i]);

  const go = (n: number) => {
    setPlaying(false);
    setI((n + HOPS.length) % HOPS.length);
  };

  return (
    <section className="rounded-2xl border border-line bg-panel p-3 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-mono text-xs font-semibold uppercase tracking-wider">
          Hop by hop: OSI layers and checks
        </h2>
        <div className="ml-auto flex items-center gap-1.5 font-mono text-xs">
          <button
            type="button"
            onClick={() => go(i - 1)}
            aria-label="Previous hop"
            className="rounded-md border border-line px-2 py-1 hover:bg-panel-2"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => go(i + 1)}
            aria-label="Next hop"
            className="rounded-md border border-line px-2 py-1 hover:bg-panel-2"
          >
            →
          </button>
          <button
            type="button"
            onClick={() => {
              if (atEnd) setI(0);
              setPlaying(!running);
            }}
            className="rounded-md border border-line px-2.5 py-1 hover:bg-panel-2"
          >
            {running ? "❚❚ Pause" : "▶ Play"}
          </button>
          <span className="w-12 text-right text-faint">
            {i + 1} / {HOPS.length}
          </span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
        <ol className="hidden max-h-[26rem] space-y-0.5 overflow-y-auto md:block">
          {HOPS.map((h, n) => (
            <li key={h.title}>
              {(n === 0 || HOPS[n - 1].zone !== h.zone) && (
                <div className="mb-0.5 mt-2 px-2 font-mono text-[10px] uppercase tracking-wider text-faint first:mt-0">
                  {h.zone}
                </div>
              )}
              <button
                type="button"
                onClick={() => go(n)}
                aria-current={n === i ? "step" : undefined}
                className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm transition ${
                  n === i
                    ? "bg-accent/15 text-accent"
                    : n < i
                      ? "text-ink hover:bg-panel-2"
                      : "text-muted hover:bg-panel-2"
                }`}
              >
                <span className="w-5 font-mono text-[11px] text-faint">
                  {String(n + 1).padStart(2, "0")}
                </span>
                {h.title}
              </button>
            </li>
          ))}
        </ol>

        <div className="min-w-0" aria-live="polite">
          <div className="font-mono text-[10px] uppercase tracking-wider text-faint">
            {hop.zone}
          </div>
          <h3 className="text-lg font-semibold">{hop.title}</h3>
          <p className="mt-1 text-sm leading-relaxed text-muted">{hop.text}</p>

          <div className="my-3 grid gap-1">
            {LAYERS.map(([n, name, eg]) => {
              const on = hop.layers.includes(n);
              return (
                <div
                  key={n}
                  className={`flex justify-between rounded-md border px-3 py-1.5 text-xs transition duration-300 ${
                    on
                      ? "border-accent/60 bg-accent/15 text-accent"
                      : "border-transparent bg-panel-2 text-faint"
                  }`}
                >
                  <span>
                    <span className="font-mono">L{n}</span> {name}
                  </span>
                  <span className="font-mono">{eg}</span>
                </div>
              );
            })}
          </div>

          <div className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-faint">
            Checks here
          </div>
          <div className="flex flex-wrap gap-1.5">
            {hop.checks.map((c) => (
              <span
                key={c}
                className="rounded-md bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-500"
              >
                {c}
              </span>
            ))}
          </div>
          <p className="mt-2 text-sm text-rose-500">If it fails: {hop.fail}</p>
        </div>
      </div>
    </section>
  );
}
