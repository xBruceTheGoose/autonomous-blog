// components/ui/RecommendedTools.tsx
const tools = [
  { name: 'AI Wallet Analyzer', url: 'wallet-ai', category: 'Web3' },
  { name: 'DeFi Yield Tracker', url: 'yield-tracker', category: 'DeFi' },
  { name: 'NFT Metadata Scanner', url: 'nft-scanner', category: 'NFT' },
];

export function RecommendedTools() {
  return (
    <section className="mt-16 pt-8 border-t border-gray-200">
      <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">
        Recommended Tools
      </h3>
      <div className="grid gap-3 sm:grid-cols-3">
        {tools.map((tool) => (
          <a
            key={tool.url}
            href={`/go/${tool.url}`}
            className="block p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors group"
          >
            <span className="text-xs text-gray-500">{tool.category}</span>
            <div className="font-medium text-gray-800 group-hover:text-blue-600 transition-colors">
              {tool.name}
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}