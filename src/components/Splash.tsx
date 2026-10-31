import Logo from "./Logo";

export default function Splash() {
  return (
    <div className="flex h-screen w-full items-center justify-center bg-[#0d1117]">
      <div className="animate-pulse"><Logo size={56} /></div>
    </div>
  );
}
