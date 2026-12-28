export function Brand({ size = "md", sub }: { size?: "md" | "lg"; sub?: string }) {
  const big = size === "lg";
  return (
    <div className="flex items-center gap-3">
      <div className={`grid place-items-center rounded-xl bg-gold-500 font-black text-brand-950 ${big ? "size-14 text-3xl" : "size-9 text-lg"}`}>S</div>
      <div className="leading-tight">
        <div className={`font-extrabold tracking-wide ${big ? "text-3xl" : "text-lg"}`}>SHANANA <span className="text-gold-500">2027</span></div>
        <div className={`${big ? "text-sm" : "text-xs"} opacity-75`}>{sub ?? "Oshodi–Isolo Fed. Constituency I · APC"}</div>
      </div>
    </div>
  );
}
