import type { CreateProductWorkflowInputDTO } from "@medusajs/framework/types";
import {
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  linkProductsToSalesChannelWorkflow,
  useQueryGraphStep,
} from "@medusajs/medusa/core-flows";
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows";

type Input = {
  shop: string;
  /** The person who does it. */
  by: string;
  channel: string;
  location: string;
  profile: string;
  currency_code: string;
  price: number;
  stock: number;
  metadata: Record<string, unknown>;
  product: Omit<CreateProductWorkflowInputDTO, "options" | "variants"> & {
    categories: { id: string }[];
  };
};

/** Puts a new product in a shop. If one part fails, the parts before it are taken back. */
export const addGoodsWorkflow = createWorkflow(
  "add-goods",
  (input: Input) => {
    const products = createProductsWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({
        created_by: input.shop,
        products: [{ ...input.product, variants: [{ title: "One size" }] }],
      })) as any,
    });
    const product = transform({ products }, ({ products }) => products[0]!.id);
    const { data: variants } = useQueryGraphStep({
      entity: "product_variant",
      fields: ["id"],
      filters: { product_id: product },
    });
    linkProductsToSalesChannelWorkflow.runAsStep({
      input: transform({ input, product }, ({ input, product }) => ({
        id: input.channel,
        add: [product],
      })),
    });
    const offers = createOffersWorkflow.runAsStep({
      input: transform({ input, variants }, ({ input, variants }) => ({
        offers: [
          {
            seller_id: input.shop,
            created_by: input.by,
            sku: variants[0]!.id,
            variant_id: variants[0]!.id,
            shipping_profile_id: input.profile,
            metadata: input.metadata,
            inventory_items: [
              {
                title: input.product.title,
                required_quantity: 1,
                stock_levels: [
                  {
                    location_id: input.location,
                    stocked_quantity: input.stock,
                  },
                ],
              },
            ],
            prices: [
              { amount: input.price, currency_code: input.currency_code },
            ],
          },
        ],
      })),
    });
    return new WorkflowResponse(
      transform({ offers }, ({ offers }) => ({ id: offers[0]!.id })),
    );
  },
);
