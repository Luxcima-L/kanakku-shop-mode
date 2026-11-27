// Vercel adapter: /api/logout uses the same login handler.
import handler from "../netlify/functions/login.mjs";
export const POST = (req) => handler(req);
export const GET = (req) => handler(req);
