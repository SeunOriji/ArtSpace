const isDev = process.env.NODE_ENV !== "production";

// Clerk's Frontend API host is encoded in the publishable key: pk_<env>_<base64("host$")>.
function clerkFrontendApiOrigin() {
  const key = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? "";
  const encoded = key.split("_")[2];
  if (!encoded) return null;
  const host = Buffer.from(encoded, "base64").toString("utf8").replace(/\$$/, "");
  return /^[a-z0-9.-]+$/i.test(host) ? `https://${host}` : null;
}

const clerkApi = clerkFrontendApiOrigin();
// Sign-in needs Clerk's API, its profile images, and Cloudflare's bot check.
const clerk = {
  script: [clerkApi, "https://challenges.cloudflare.com", "https://*.protect.clerk.com"],
  connect: [clerkApi, "https://*.protect.clerk.com:*"],
  frame: ["https://challenges.cloudflare.com", "https://*.protect.clerk.com"],
  img: ["https://img.clerk.com"],
};
const list = (values) => values.filter(Boolean).join(" ");

// The public Blob store holding post photos. Its id is part of the token: vercel_blob_rw_<storeId>_<secret>.
const blobStoreId = process.env.BLOB_READ_WRITE_TOKEN?.split("_")[3]?.toLowerCase();
const blobHost = blobStoreId ? `https://${blobStoreId}.public.blob.vercel-storage.com` : null;

const imageHosts = [
  "https://res.cloudinary.com",
  "https://images.unsplash.com",
  "https://images.metmuseum.org",
  blobHost,
].filter(Boolean);

// Content Security Policy: the browser only loads scripts, images and connections from the sources
// listed here, which stops injected scripts from running or sending data elsewhere.
// Next.js needs 'unsafe-inline' for its own bootstrap scripts, and 'unsafe-eval' in development only.
// Add payment providers' domains here when they are connected.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${list(clerk.script)}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${list([...imageHosts, ...clerk.img])}`,
  `media-src 'self' blob: ${list([blobHost])}`,
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""} ${list([...clerk.connect, "https://vercel.com/api/blob/"])}`,
  `frame-src ${list(clerk.frame)}`,
  "worker-src 'self' blob:",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // Only ever load the site over HTTPS, for two years, including subdomains.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Don't let other sites put ArtSpace in a frame (clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  // Don't let browsers guess file types, so an uploaded file can't be run as a script.
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Send only the site's address, not full page URLs, to other sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // Turn off device features the site doesn't use.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Don't advertise that the site runs Next.js.
  poweredByHeader: false,
  images: {
    remotePatterns: imageHosts.map((url) => ({ protocol: "https", hostname: new URL(url).hostname })),
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
