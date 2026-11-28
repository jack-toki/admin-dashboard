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
};
