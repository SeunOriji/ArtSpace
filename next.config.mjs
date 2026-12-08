const isDev = process.env.NODE_ENV !== "production";

const imageHosts = ["https://res.cloudinary.com", "https://images.unsplash.com", "https://images.metmuseum.org"];

// Content Security Policy: the browser only loads scripts, images and connections from the sources
// listed here, which stops injected scripts from running or sending data elsewhere.
// Next.js needs 'unsafe-inline' for its own bootstrap scripts, and 'unsafe-eval' in development only.
// Add the sign-in and payment providers' domains here when they are connected.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${imageHosts.join(" ")}`,
  "media-src 'self' blob:",
  "font-src 'self'",
  `connect-src 'self'${isDev ? " ws:" : ""}`,
  "frame-src 'none'",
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
