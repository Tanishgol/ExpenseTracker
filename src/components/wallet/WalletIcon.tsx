import Svg, { Path } from "react-native-svg";
import type { WalletType } from "@/types/wallet";

export function WalletIcon({
  type,
  color,
  size = 20,
}: {
  type: WalletType;
  color: string;
  size?: number;
}) {
  const stroke = {
    stroke: color,
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {type === "cash" ? (
        <>
          <Path d="M3 7h18v10H3z" {...stroke} />
          <Path d="M12 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" {...stroke} />
        </>
      ) : null}
      {type === "bank" ? (
        <>
          <Path d="M12 3 3 8h18L12 3z" {...stroke} />
          <Path d="M5 10v7M10 10v7M14 10v7M19 10v7M4 20h16" {...stroke} />
        </>
      ) : null}
      {type === "savings" ? (
        <>
          <Path d="M6 12a5 5 0 0 1 9.2-2.6A3 3 0 0 1 19 12v2h-2l-1 3H8l-1-3H5v-2z" {...stroke} />
          <Path d="M8 17v2M14 17v2M16 11h2" {...stroke} />
        </>
      ) : null}
      {type === "credit" || type === "debit" ? (
        <>
          <Path d="M3 7h18v11H3z" {...stroke} />
          <Path d="M3 11h18" {...stroke} />
        </>
      ) : null}
      {type === "other" ? (
        <Path d="M4 8h16v11H4zM8 8V6h8v2" {...stroke} />
      ) : null}
    </Svg>
  );
}

export function TransferIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 7H3v4M3 7l6 6M17 17h4v-4M21 17l-6-6"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
