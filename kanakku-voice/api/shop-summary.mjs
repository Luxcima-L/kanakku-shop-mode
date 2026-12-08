// Vercel adapter: the same handler that runs on Netlify and in Docker.
import handler from "../netlify/functions/shop-summary.mjs";
export const GET = (req) => handler(req);
export const POST = (req) => handler(req);
