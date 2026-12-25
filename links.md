# Links

Every page of the marketplace. **On this PC** works while `dev start` or `dev up` is running, **Live** is the public site.

Addresses with NAME or ID are patterns, not links: put a shop's or product's own part there. For example, Plants Store on this PC is <http://localhost:3000/shops/plants-store>. The easiest way to a product is to click it in `/browse`.

## Everyone

| Page | On this PC | Live | What it is for | Who can open it |
|---|---|---|---|---|
| `/` | <http://localhost:3000/> | <https://mokraizem-marketplace.vercel.app/> | Home: the market street, search, products in random order with filters, and the bag | Everyone |
| `/browse` | <http://localhost:3000/browse> | <https://mokraizem-marketplace.vercel.app/browse> | All products in random order, with filters for category, shop and price | Everyone |
| `/shops/NAME` | `http://localhost:3000/shops/NAME` | `https://mokraizem-marketplace.vercel.app/shops/NAME` | One shop and its products | Everyone, once the shop is open |
| `/products/NAME` | `http://localhost:3000/products/NAME` | `https://mokraizem-marketplace.vercel.app/products/NAME` | One product and the shops that sell it | Everyone |
| `/bag` | <http://localhost:3000/bag> | <https://mokraizem-marketplace.vercel.app/bag> | The bag, sorted by shop, and what is saved for later | Visitors and customers |
| `/sign-in` | <http://localhost:3000/sign-in> | <https://mokraizem-marketplace.vercel.app/sign-in> | Sign in as a buyer or a vendor | Everyone |
| `/sign-in?as=vendor` | <http://localhost:3000/sign-in?as=vendor> | <https://mokraizem-marketplace.vercel.app/sign-in?as=vendor> | The same page, starting on vendor | Everyone |
| `/join` | <http://localhost:3000/join> | <https://mokraizem-marketplace.vercel.app/join> | Register as a buyer or a vendor | Everyone |
| `/join?as=vendor` | <http://localhost:3000/join?as=vendor> | <https://mokraizem-marketplace.vercel.app/join?as=vendor> | The same page, starting on vendor | Everyone |
| `/forgot-password` | <http://localhost:3000/forgot-password> | <https://mokraizem-marketplace.vercel.app/forgot-password> | Ask for an email to set a new password | Everyone |
| `/new-password` | <http://localhost:3000/new-password> | <https://mokraizem-marketplace.vercel.app/new-password> | Set the new password | Whoever has the link from that email |

## Customers

| Page | On this PC | Live | What it is for | Who can open it |
|---|---|---|---|---|
| `/bag/pay` | <http://localhost:3000/bag/pay> | <https://mokraizem-marketplace.vercel.app/bag/pay> | Pay: method, address and total. On this PC cards are a test and no money moves. The live site takes cash on delivery once the admin and the shop turn it on | Signed-in customers |
| `/orders/ID` | `http://localhost:3000/orders/ID` | `https://mokraizem-marketplace.vercel.app/orders/ID` | The parcels of one order and where they are | The customer who ordered |
| `/orders/ID/back/NUMBER` | `http://localhost:3000/orders/ID/back/NUMBER` | `https://mokraizem-marketplace.vercel.app/orders/ID/back/NUMBER` | Choose what goes back from one parcel, and why | The customer who ordered |
| `/returns/ID` | `http://localhost:3000/returns/ID` | `https://mokraizem-marketplace.vercel.app/returns/ID` | A box that goes back: what to write on it and where it is | The customer who sends it |
| `/messages` | <http://localhost:3000/messages> | <https://mokraizem-marketplace.vercel.app/messages> | Conversations with shops | Signed-in customers |
| `/account` | <http://localhost:3000/account> | <https://mokraizem-marketplace.vercel.app/account> | The customer's own page: what is on the way, buying again, orders, details and followed shops | Signed-in customers |

## Vendors

| Page | On this PC | Live | What it is for | Who can open it |
|---|---|---|---|---|
| `/vendor` | <http://localhost:3000/vendor> | <https://mokraizem-marketplace.vercel.app/vendor> | Apply to open a shop and see its status | Signed-in vendors |
| `/vendor/orders` | <http://localhost:3000/vendor/orders> | <https://mokraizem-marketplace.vercel.app/vendor/orders> | Pack orders and hand them to the courier, with the address of each | Vendors with an open shop |
| `/vendor/returns` | <http://localhost:3000/vendor/returns> | <https://mokraizem-marketplace.vercel.app/vendor/returns> | Boxes that come back, and the shop's rules for them | Vendors with an open shop |
| `/vendor/messages` | <http://localhost:3000/vendor/messages> | <https://mokraizem-marketplace.vercel.app/vendor/messages> | Conversations with customers | Vendors with an open shop |
| `/vendor/payments` | <http://localhost:3000/vendor/payments> | <https://mokraizem-marketplace.vercel.app/vendor/payments> | Commission owed on cash orders, and the ways to pay on and off | Vendors with an open shop |
| `/vendor/shop` | <http://localhost:3000/vendor/shop> | <https://mokraizem-marketplace.vercel.app/vendor/shop> | Change the shop's sign and awning, and close it for a while | Vendors with an open shop |
| `/vendor/products` | <http://localhost:3000/vendor/products> | <https://mokraizem-marketplace.vercel.app/vendor/products> | Change prices and stock, reorder, hide or delete products, set delivery | Vendors with an open shop |
| `/vendor/products/new` | <http://localhost:3000/vendor/products/new> | <https://mokraizem-marketplace.vercel.app/vendor/products/new> | Add a product with photos, a 3D file, a caption and a price | Vendors with an open shop |
| `/vendor/products/ID` | `http://localhost:3000/vendor/products/ID` | `https://mokraizem-marketplace.vercel.app/vendor/products/ID` | Change one product | The vendor who owns it |

## Admins

| Page | On this PC | Live | What it is for | Who can open it |
|---|---|---|---|---|
| `/office` | <http://localhost:3000/office> | <https://mokraizem-marketplace.vercel.app/office> | Admin dashboard: applications, orders, shops, products, customers, reported problems, ways to pay, commission on cash, commission and categories, admins, log | Admins. No page links to it |
| `/office/join` | <http://localhost:3000/office/join> | <https://mokraizem-marketplace.vercel.app/office/join> | A new admin chooses a password | Only with the link from the office |

## Only on this PC

| Address | What it is for |
|---|---|
| <http://localhost:8025> | Test mailbox. It catches every email the site sends |
| <http://localhost:9000/health> | Says OK when the backend is running |

Any other address shows the 404 page: a closed stall whose shutter opens one of the shops.

When a page is added, add it here and in `plan.md`, section 7.
