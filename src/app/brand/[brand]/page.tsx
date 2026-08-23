import { getAllProductsWithDrift, computeBrandShrinkScore } from "@/lib/drift";
import { getBaselineSnapshot, getLatestSnapshot } from "@/lib/db";
import { BrandProductTable } from "@/components/brand-product-table";

export const dynamic = "force-dynamic";

export default async function BrandPage({
  params,
}: {
  params: Promise<{ brand: string }>;
}) {
  const { brand } = await params;
  const decodedBrand = decodeURIComponent(brand);

  console.log(`[brand-detail] Loading brand page for: ${decodedBrand}`);

  const allProducts = getAllProductsWithDrift();
  console.log(`[brand-detail] Retrieved ${allProducts.length} total products from database`);
  
  const brandProducts = allProducts.filter((p) => p.product.brand === decodedBrand);
  console.log(`[brand-detail] Filtered to ${brandProducts.length} products for brand: ${decodedBrand}`);
  
  const brandScore = computeBrandShrinkScore(decodedBrand);
  console.log(`[brand-detail] Computed brand shrink score: ${brandScore?.shrinkScore ?? null}`);

  if (brandProducts.length === 0) {
    console.log(`[brand-detail] No products found for brand: ${decodedBrand}`);
    return (
      <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-12 space-y-8">
        <div className="p-12 text-center">
          <h1 className="text-2xl font-bold">Brand not found</h1>
          <p className="mt-2 text-slate-500">
            <a href="/" className="underline hover:text-slate-900 dark:hover:text-slate-100">
              Return to dashboard
            </a>
          </p>
        </div>
      </main>
    );
  }

  const productsWithSnapshots = brandProducts.map(({ product, drift }) => ({
    product,
    drift,
    baseline: getBaselineSnapshot(product.id),
    current: getLatestSnapshot(product.id),
  }));

  console.log(`[brand-detail] Returning ${productsWithSnapshots.length} products with snapshots to frontend`);

  return (
    <BrandProductTable
      decodedBrand={decodedBrand}
      brandProducts={productsWithSnapshots}
      brandScore={brandScore}
    />
  );
}
