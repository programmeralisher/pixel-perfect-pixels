import { Avatar, muted, type Prof } from "./lk";
import { Chat, Inbox } from "./Messages";

/** Floating messaging box (bottom-right), like a mini chat window. */
export default function Dock({ me, meP, open, setOpen, chat, setChat, unread, onUser }: { me: string; meP: Prof | null; open: boolean; setOpen: (v: boolean) => void; chat: string | null; setChat: (id: string | null) => void; unread: number; onUser: (id: string) => void }) {
  return (
    <div className="fixed bottom-0 right-60 z-30 hidden w-80 overflow-hidden rounded-t-lg border border-b-0 border-[var(--lk-border)] bg-[var(--lk-card)] shadow-xl lg:block">
      <button onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 px-4 py-2 text-left hover:bg-[var(--lk-hover)]">
        <Avatar p={meP} size={32} />
        <span className="flex-1 text-sm font-semibold">Messaging</span>
        {unread > 0 && <span className="rounded-full bg-red-500 px-1.5 text-[10px] text-white">{unread}</span>}
        <span className={muted}>{open ? "⌄" : "⌃"}</span>
      </button>
      {open && (
        <div className="h-96 overflow-auto border-t border-[var(--lk-border)]">
          {chat ? <Chat me={me} other={chat} onBack={() => setChat(null)} onUser={onUser} height="h-full" bare /> : <Inbox me={me} onOpen={setChat} bare />}
        </div>
      )}
    </div>
  );
}
