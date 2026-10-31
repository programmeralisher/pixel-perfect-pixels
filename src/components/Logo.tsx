export default function Logo({ size = 32 }: { size?: number }) {
  return <img src="/icon-192.png" width={size} height={size} alt="J-UniVerse logo" className="shrink-0 rounded-xl" />;
}
