/** All /api calls are proxied to the FastAPI backend so the session cookie is same-origin. */
const backend = process.env.BACKEND_URL || "http://127.0.0.1:8000";
export default {
  reactStrictMode: true,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};
