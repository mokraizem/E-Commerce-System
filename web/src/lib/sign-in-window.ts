import { create } from "zustand";

type SignInWindow = {
  isOpen: boolean;
  /** A line shown for a moment after the window closes. */
  note: string;
  open: () => void;
  close: (note?: string) => void;
};

export const useSignInWindow = create<SignInWindow>()((set) => ({
  isOpen: false,
  note: "",
  open: () => set({ isOpen: true, note: "" }),
  close: (note = "") => set({ isOpen: false, note }),
}));
