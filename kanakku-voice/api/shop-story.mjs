// Vercel adapter: the same handler that runs on Netlify and in Docker.
import handler from "../netlify/functions/shop-story.mjs";
export const POST = (req) => handler(req);
