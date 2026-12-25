import type { Viewer } from "./session";

export type PageLink = { path: string; name: string };
type Group = { title: string; pages: PageLink[] };

/** What an open shop is run with. */
export const shopPages: PageLink[] = [
  { path: "/vendor/orders", name: "Orders" },
  { path: "/vendor/products", name: "Products" },
  { path: "/vendor/returns", name: "Returns" },
  { path: "/vendor/messages", name: "Messages" },
  { path: "/vendor/payments", name: "Payments" },
];

/** The parts of the admin's page. */
export const officeParts = [
  { id: "applications", name: "Applications" },
  { id: "orders", name: "Orders" },
  { id: "problems", name: "Problems" },
  { id: "shops", name: "Shops" },
  { id: "products", name: "Products" },
  { id: "customers", name: "Customers" },
  { id: "payments", name: "Payments" },
  { id: "commission", name: "Commission" },
  { id: "admins", name: "Admins" },
  { id: "log", name: "Log" },
];

const market: Group = {
  title: "The market",
  pages: [
    { path: "/", name: "Market street" },
    { path: "/browse", name: "All products" },
  ],
};

/** Every page this person can open, for the menu. Each page still checks who is asking. */
export function pagesOf(viewer: Viewer): Group[] {
  if (viewer.role === "customer")
    return [
      {
        title: "Yours",
        pages: [
          { path: "/account", name: "My account" },
          { path: "/account#orders", name: "My orders" },
          { path: "/messages", name: "My messages" },
          { path: "/bag", name: "My bag" },
        ],
      },
      market,
    ];
  if (viewer.role === "admin")
    return [
      {
        title: "Office",
        pages: officeParts.map(({ id, name }) => ({
          path: `/office#${id}`,
          name,
        })),
      },
      market,
    ];
  const { shop } = viewer;
  return [
    {
      title: "My shop",
      pages: [
        {
          path: "/vendor",
          name: shop ? "Shop status" : "Open my shop",
        },
        ...(shop?.status === "open"
          ? [
              ...shopPages,
              { path: "/vendor/shop", name: "Sign and awning" },
              { path: "/vendor/products/new", name: "Add a product" },
              { path: `/shops/${shop.handle}`, name: "See it as customers do" },
            ]
          : []),
      ],
    },
    market,
  ];
}

const IN_THE_BAR = ["Orders", "Products", "Messages"];

/** The ones used most, for the bar itself. */
export function mainPagesOf(viewer: Viewer): PageLink[] {
  if (viewer.role === "customer")
    return [
      { path: "/account", name: "My account" },
      { path: "/messages", name: "Messages" },
    ];
  if (viewer.role === "admin") return [{ path: "/office", name: "Office" }];
  return viewer.shop?.status === "open"
    ? shopPages.filter(({ name }) => IN_THE_BAR.includes(name))
    : [{ path: "/vendor", name: "My shop" }];
}
