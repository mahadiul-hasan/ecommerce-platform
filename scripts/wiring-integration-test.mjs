// Wiring integration test: boots the real Node services (in-memory mode) +
// API gateway on localhost, seeds catalog/stock/address over real gRPC, then
// runs a customer checkout through GraphQL -> gateway -> order-service ->
// product/inventory/shipping/store/user over gRPC. No Docker, no database,
// no RabbitMQ needed. Run from code/:  node master/scripts/wiring-integration-test.mjs
// Requires each service built first (npm run build) and deps installed.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const codeDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const gwRequire = createRequire(path.join(codeDir, "api-gateway/package.json"));
const grpc = gwRequire("@grpc/grpc-js");
const protoLoader = gwRequire("@grpc/proto-loader");
const jwt = gwRequire("jsonwebtoken");

const JWT_SECRET = "integration-test-secret-at-least-32-chars";
const children = [];
function boot(name, dir, env) {
  const child = spawn("node", ["dist/index.js"], {
    cwd: path.join(codeDir, dir),
    env: { ...process.env, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => process.env.VERBOSE && process.stdout.write(`[${name}] ${d}`));
  child.stderr.on("data", (d) => process.stderr.write(`[${name}] ${d}`));
  children.push(child);
  return child;
}
async function waitHealth(port, name) {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${port}/health`);
      if (r.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`${name} did not become healthy on ${port}`);
}
function client(protoFile, service, addr) {
  const def = protoLoader.loadSync(path.join(codeDir, "master/contracts", protoFile), {
    keepCase: false, longs: String, enums: String, defaults: true, oneofs: true,
    includeDirs: [path.join(codeDir, "master/contracts")],
  });
  const pkg = grpc.loadPackageDefinition(def).platform.v1;
  return new pkg[service](addr, grpc.credentials.createInsecure());
}
function call(c, method, req, meta = {}) {
  const md = new grpc.Metadata();
  for (const [k, v] of Object.entries(meta)) md.set(k, v);
  return new Promise((resolve, reject) =>
    c[method](req, md, { deadline: Date.now() + 5000 }, (e, r) => (e ? reject(e) : resolve(r))));
}
const admin = { "x-user-id": "admin-1", "x-roles": "super_admin", "x-permissions": "store:create,store:update,category:create,category:update,shipping:manage,inventory:adjust,inventory:read" };
let passed = 0;
function check(label, cond, extra = "") {
  if (!cond) throw new Error(`FAIL: ${label} ${extra}`);
  passed++; console.log(`ok ${passed} - ${label}`);
}

async function main() {
  // Boot services (in-memory; peer addresses only where a service calls peers).
  boot("user", "user-service", { HEALTH_PORT: "18082", GRPC_PORT: "50052" });
  boot("store", "store-service", { HEALTH_PORT: "18083", GRPC_PORT: "50053" });
  boot("product", "product-service", { HEALTH_PORT: "18084", GRPC_PORT: "50054" });
  boot("cart", "cart-service", { HEALTH_PORT: "18086", GRPC_PORT: "50056" });
  boot("inventory", "inventory-service", { HEALTH_PORT: "18087", GRPC_PORT: "50057" });
  boot("shipping", "shipping-service", { HEALTH_PORT: "18090", GRPC_PORT: "50060", ORDER_SERVICE_ADDR: "127.0.0.1:50058" });
  boot("payment", "payment-service", { HEALTH_PORT: "18089", GRPC_PORT: "50059", ORDER_SERVICE_ADDR: "127.0.0.1:50058" });
  boot("order", "order-service", {
    HEALTH_PORT: "18088", GRPC_PORT: "50058",
    PRODUCT_SERVICE_ADDR: "127.0.0.1:50054", INVENTORY_SERVICE_ADDR: "127.0.0.1:50057",
    STORE_SERVICE_ADDR: "127.0.0.1:50053", USER_SERVICE_ADDR: "127.0.0.1:50052",
    SHIPPING_SERVICE_ADDR: "127.0.0.1:50060", CART_SERVICE_ADDR: "127.0.0.1:50056",
  });
  boot("gateway", "api-gateway", {
    PORT: "14000", JWT_SECRET,
    USER_SERVICE_ADDR: "127.0.0.1:50052", STORE_SERVICE_ADDR: "127.0.0.1:50053",
    PRODUCT_SERVICE_ADDR: "127.0.0.1:50054", CART_SERVICE_ADDR: "127.0.0.1:50056",
    INVENTORY_SERVICE_ADDR: "127.0.0.1:50057", ORDER_SERVICE_ADDR: "127.0.0.1:50058",
    PAYMENT_SERVICE_ADDR: "127.0.0.1:50059", SHIPPING_SERVICE_ADDR: "127.0.0.1:50060",
  });
  for (const [p, n] of [[18082,"user"],[18083,"store"],[18084,"product"],[18086,"cart"],[18087,"inventory"],[18088,"order"],[18089,"payment"],[18090,"shipping"],[14000,"gateway"]])
    await waitHealth(p, n);
  check("all 8 Node services + gateway healthy", true);

  // Seed over gRPC: store (activate), category, product (activate), stock, zone, address.
  const storeC = client("store.proto", "StoreService", "127.0.0.1:50053");
  const seller = { "x-user-id": "seller-1", "x-roles": "customer", "x-permissions": "store:create,product:create,product:update,inventory:adjust,inventory:read" };
  const store = await call(storeC, "createStore", { ownerUserId: "seller-1", name: "Integration Store", slug: "integration-store", contactEmail: "s@example.com" }, seller);
  await call(storeC, "updateStoreStatus", { storeId: store.storeId || store.id, status: "STORE_STATUS_ACTIVE", reason: "integration" }, admin);
  const storeId = store.storeId || store.id;
  check("store created + activated", !!storeId, JSON.stringify(store));

  const productC = client("product.proto", "ProductService", "127.0.0.1:50054");
  const cat = await call(productC, "createCategory", { actorUserId: "admin-1", name: "Gadgets", slug: "gadgets" }, admin);
  const sellerScoped = { ...seller, "x-store-ids": storeId };
  const product = await call(productC, "createProduct", {
    actorUserId: "seller-1", storeId, categoryId: cat.categoryId || cat.id, brand: "Acme",
    name: "Integration Widget", slug: "integration-widget", description: "test",
    price: { amountMinor: "150000", currency: "BDT" }, variants: [], imageUrls: [], attributes: {},
  }, sellerScoped);
  const productId = product.productId || product.id;
  await call(productC, "updateProduct", { actorUserId: "seller-1", productId, status: "PRODUCT_STATUS_ACTIVE" }, sellerScoped);
  check("product created + activated (price 150000 minor)", !!productId);

  const invC = client("inventory.proto", "InventoryService", "127.0.0.1:50057");
  const stock = await call(invC, "adjustStock", { actorUserId: "seller-1", storeId, productId, variantId: "", quantityDelta: 10, reason: "STOCK_ADJUST_REASON_RESTOCK", note: "seed" }, sellerScoped);
  check("stock seeded onHand=10", Number(stock.quantityOnHand) === 10, JSON.stringify(stock));

  const shipC = client("shipping.proto", "ShippingService", "127.0.0.1:50060");
  await call(shipC, "createDeliveryZone", {
    actorUserId: "admin-1", storeId: "", name: "Nationwide", divisions: [], districts: [], areas: [],
    baseCharge: { amountMinor: "6000", currency: "BDT" }, freeDeliveryThreshold: { amountMinor: "0", currency: "BDT" },
    estimatedDaysMin: 2, estimatedDaysMax: 4, sortOrder: 1,
  }, admin);
  check("platform delivery zone created (charge 6000 minor)", true);

  const userC = client("user.proto", "UserService", "127.0.0.1:50052");
  const customer = { "x-user-id": "customer-1", "x-roles": "customer", "x-permissions": "profile:read,profile:update,address:read,address:write,address:create" };
  await call(userC, "updateProfile", { userId: "customer-1", fullName: "Integration Customer", phone: "01700000000" }, customer);
  const addr = await call(userC, "createAddress", { userId: "customer-1", address: {
    recipientName: "Integration Customer", label: "Home", phone: "01700000000", division: "Dhaka", district: "Dhaka",
    area: "Mirpur", streetAddress: "House 1, Road 2", postalCode: "1216", isDefault: true,
  } }, customer);
  const addressId = addr.addressId || addr.id;
  check("customer profile + address created", !!addressId, JSON.stringify(addr));

  // Customer checkout through the gateway (GraphQL -> order gRPC saga).
  const token = jwt.sign({
    sub: "customer-1", role: "customer",
    permissions: ["cart:read", "cart:write", "order:create", "order:read", "payment:initiate", "address:read"],
    storeMemberships: [],
  }, JWT_SECRET, { expiresIn: "15m" });
  async function gql(query, variables) {
    const r = await fetch("http://127.0.0.1:14000/graphql", {
      method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ query, variables }),
    });
    return r.json();
  }
  const products = await gql(`query { products(first: 10) { id title priceMinor } }`);
  check("gateway products query returns seeded product", JSON.stringify(products).includes("Integration Widget"), JSON.stringify(products).slice(0, 300));

  const checkout = await gql(
    `mutation($input: CheckoutInput!) { checkoutMultiStore(input: $input) { checkoutId orders { id status subtotalMinor shippingChargeMinor totalMinor } } }`,
    { input: { addressId, paymentMethodCode: "cod", idempotencyKey: "integration-1", items: [{ productId, quantity: 2 }] } });
  const orders = checkout?.data?.checkoutMultiStore?.orders ?? [];
  check("checkout created 1 order", orders.length === 1, JSON.stringify(checkout).slice(0, 400));
  check("server-side totals: subtotal 300000, delivery 6000, total 306000",
    Number(orders[0].subtotalMinor) === 300000 && Number(orders[0].shippingChargeMinor) === 6000 && Number(orders[0].totalMinor) === 306000,
    JSON.stringify(orders[0]));

  const replay = await gql(
    `mutation($input: CheckoutInput!) { checkoutMultiStore(input: $input) { orders { id } } }`,
    { input: { addressId, paymentMethodCode: "cod", idempotencyKey: "integration-1", items: [{ productId, quantity: 2 }] } });
  check("idempotent replay returns same order", replay?.data?.checkoutMultiStore?.orders?.[0]?.id === orders[0].id);

  const after = await call(invC, "getStock", { storeId, productId, variantId: "" }, sellerScoped);
  check("stock reserved: available 8 of 10", Number(after.quantityAvailable) === 8, JSON.stringify(after));

  const pay = await gql(`mutation($orderId: ID!) { initiatePayment(orderId: $orderId, methodCode: "cod", idempotencyKey: "integration-pay-1") { id status amountMinor } }`, { orderId: orders[0].id });
  check("COD payment initiated for order total", Number(pay?.data?.initiatePayment?.amountMinor) === 306000, JSON.stringify(pay).slice(0, 300));

  console.log(`\nINTEGRATION PASS (${passed} checks)`);
}
main()
  .then(() => { children.forEach((c) => c.kill("SIGTERM")); process.exit(0); })
  .catch((e) => { console.error(e); children.forEach((c) => c.kill("SIGTERM")); process.exit(1); });
