/** What one of these pages leaves for the next one, while the vendor moves between them. */
export const handover: {
  /** Photos and 3D files dropped onto the empty stall. */
  photos: File[];
  /** Deleted on its own page, and can come back in the list. */
  deleted?: { id: string; name: string };
} = { photos: [] };
