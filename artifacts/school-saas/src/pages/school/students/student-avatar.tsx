import { User, UserRound } from "lucide-react";

interface StudentAvatarProps {
  photoUrl?: string | null;
  gender?: string | null;
  size?: number;
  feeBalance?: number;
}

export function StudentAvatar({ photoUrl, gender, size = 28, feeBalance = 0 }: StudentAvatarProps) {
  const hasBalance = feeBalance > 0;
  const balanceLabel = `Rs. ${Math.round(feeBalance).toLocaleString("en-PK")} due`;

  const avatar = (() => {
    if (photoUrl) {
      return (
        <img
          src={photoUrl}
          alt=""
          className="rounded-full object-cover shrink-0"
          style={{ width: size, height: size }}
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
        />
      );
    }
    if ((gender ?? "").toLowerCase() === "female") {
      return <UserRound size={size} className="text-pink-400 shrink-0" />;
    }
    return <User size={size} className="text-blue-400 shrink-0" />;
  })();

  if (!hasBalance) return avatar;

  const dotSize = Math.max(7, Math.round(size * 0.28));

  return (
    <span className="relative inline-flex shrink-0 group" style={{ width: size, height: size }}>
      {avatar}
      <span
        className="absolute -top-0.5 -right-0.5 flex items-center justify-center"
        style={{ width: dotSize, height: dotSize }}
      >
        <span className="animate-ping absolute inline-flex rounded-full bg-red-500 opacity-75" style={{ width: dotSize, height: dotSize }} />
        <span className="relative inline-flex rounded-full bg-red-500" style={{ width: dotSize - 2, height: dotSize - 2 }} />
      </span>
      <span className="pointer-events-none absolute z-50 bottom-full left-1/2 -translate-x-1/2 mb-1.5 whitespace-nowrap rounded-lg bg-slate-800 px-2.5 py-1 text-[10px] font-bold text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity duration-150">
        {balanceLabel}
        <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
      </span>
    </span>
  );
}
