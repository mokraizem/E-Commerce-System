import { create } from "zustand";

type SignInWindow = {
  /** Why it is open, which decides the heading. */
  reason?: "pay" | "account";
  /** A line shown for a moment after the window closes. */
  note: string;
  open: (reason: "pay" | "account") => void;
  close: (note?: string) => void;
};

export const useSignInWindow = create<SignInWindow>()((set) => ({
  note: "",
  open: (reason) => set({ reason, note: "" }),
  close: (note = "") => set({ reason: undefined, note }),
}));
