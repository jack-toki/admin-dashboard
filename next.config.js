/** @type {import('next').NextConfig} */
module.exports = {
  async rewrites() {
    return {
      // Serve the cockpit at clean, root-level URLs. The underlying route
      // files still live under /cockpit, and /cockpit/* keeps working as a
      // fallback, so existing links and bookmarks are never broken.
      beforeFiles: [
        { source: '/', destination: '/cockpit' },
        { source: '/login', destination: '/cockpit/login' },
        { source: '/jrl/login', destination: '/cockpit/jrl/login' },
      ],
    };
  },
  async headers() {
    // The public live-results page is meant to be embedded on the Toki site.
    return [
      {
        source: '/live:path*',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'self' https://withtoki.co.uk https://www.withtoki.co.uk https://*.webflow.io" },
        ],
      },
    ];
  },
};
