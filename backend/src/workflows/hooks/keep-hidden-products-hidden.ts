import { MedusaError, ProductStatus } from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { officeOf } from "../../lib/holds";

/**
 * A product that an admin hid can still be changed, but not put back on sale.
 * Every route that changes a product ends here, also the shop's own. An error undoes the change.
 */
updateProductsWorkflow.hooks.productsUpdated(
  async ({ products }, { container }) => {
    const published = products
      .filter((p) => p.status === ProductStatus.PUBLISHED)
      .map((p) => p.id);
    if (!published.length) return;
    const [hold] = await officeOf(container).listHolds({
      subject_id: published,
    });
    if (hold) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `An admin hid this product: ${hold.reason}`,
      );
    }
  },
);
