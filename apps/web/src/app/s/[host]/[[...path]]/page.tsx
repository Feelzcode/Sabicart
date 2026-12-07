/** Storefront entry. Step 4 replaces this with the real templates. */
export default async function StorePage({ params }: { params: Promise<{ host: string; path?: string[] }> }) {
  const { host, path } = await params;
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-2xl font-bold">Store: {decodeURIComponent(host)}</h1>
      <p className="text-muted">Path: /{(path ?? []).join("/")}</p>
    </main>
  );
}
