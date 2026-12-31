const CELL_LIMIT = 16;

// Drawing only. The badge around it states the exact numbers.
export function MemoryCells({ used, limit }: { used: number; limit: number }) {
  const total = Math.max(used, limit);
  if (total > CELL_LIMIT) return null;
  return (
    <span className="rigMemoryCells" aria-hidden="true">
      {Array.from({ length: total }, (_, index) => (
        <i
          key={index}
          className={
            index >= limit ? "exceeded" : index < used ? "used" : undefined
          }
        />
      ))}
    </span>
  );
}
