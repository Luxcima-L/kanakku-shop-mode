// Vercel adapter: the same handler that runs on Netlify and in Docker.
// The mic devices' endpoints (/api/device/*) share this function through a rewrite in vercel.json,
// because the Hobby plan allows at most 12 functions.
import handler from "../netlify/functions/shop-listen.mjs";
import device from "../netlify/functions/device.mjs";
const route = (req) => {
  const u = new URL(req.url);
  return u.searchParams.has("device") || u.pathname.startsWith("/api/device/") ? device(req) : handler(req);
};
export const GET = route;
export const POST = route;
