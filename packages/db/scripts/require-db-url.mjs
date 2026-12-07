// Stops a deploy early with a clear message when the database variables are missing.
if (!process.env.DIRECT_URL && !process.env.DATABASE_URL) {
  console.error(
    "\n✖ DATABASE_URL and DIRECT_URL are not set.\n  Add them in Vercel → Project → Settings → Environment Variables (Neon pooled and direct links), then redeploy.\n",
  );
  process.exit(1);
}
