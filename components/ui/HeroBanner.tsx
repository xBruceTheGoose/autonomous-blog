// components/ui/HeroBanner.tsx
interface HeroBannerProps {
  productId?: string;
}

export function HeroBanner({ productId = 'hero-sponsor' }: HeroBannerProps) {
  return (
    <div className="w-full bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-6 mb-8 text-center">
      <span className="text-xs font-semibold text-blue-600 uppercase tracking-wider">
        Sponsored
      </span>
      <h3 className="text-xl font-bold text-gray-800 mt-1 mb-2">
        Unlock Premium Web3 Analytics
      </h3>
      <p className="text-gray-600 mb-4">
        Advanced trading insights powered by AI prediction models.
      </p>
      <a
        href={`/go/${productId}`}
        className="inline-block bg-blue-600 text-white px-6 py-2 rounded-full font-semibold hover:bg-blue-700 transition-colors"
      >
        Get 30% Off →
      </a>
    </div>
  );
}