// components/ui/ContentBreak.tsx
interface ContentBreakProps {
  productId?: string;
}

export function ContentBreak({ productId = 'content-tool' }: ContentBreakProps) {
  return (
    <aside className="my-10 p-6 bg-amber-50 border-l-4 border-amber-400 rounded-r-lg">
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <span className="text-xs font-bold text-amber-700 uppercase">
            Featured Tool
          </span>
          <h4 className="font-bold text-gray-800 mt-1 mb-2">
            Smart Contract Auditor Pro
          </h4>
          <p className="text-sm text-gray-600 mb-3">
            Automated security analysis for Solidity contracts.
          </p>
          <a
            href={`/go/${productId}`}
            className="text-amber-700 font-semibold text-sm hover:underline"
          >
            Learn more →
          </a>
        </div>
        <svg
          className="w-12 h-12 text-amber-300 flex-shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
          />
        </svg>
      </div>
    </aside>
  );
}