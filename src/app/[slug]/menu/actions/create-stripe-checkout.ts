"use server";

import { headers } from "next/headers";
import Stripe from "stripe";

import { db } from "@/lib/prisma";

import { CartProduct } from "../contexts/cart";
import { removeCpfPunctuation } from "../helpers/cpf";

interface CreateStripeCheckoutInput {
  orderId: string;
  products: CartProduct[];
  slug: string;
  cpf: string;
}

export const createStripeCheckout = async ({
  orderId,
  products,
  slug,
  cpf,
}: CreateStripeCheckoutInput) => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("Missing Stripe secret key");
  }
  const origin = (await headers()).get("origin") as string;
  const productsWithPrices = await db.product.findMany({
    where: {
      id: {
        in: products.map((product) => product.id),
      },
    },
  });
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-02-24.acacia",
  });
  const cleanCpf = removeCpfPunctuation(cpf);
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ["card"],
    mode: "payment",
    success_url: `${origin}/${slug}/orders?cpf=${cleanCpf}`,
    cancel_url: `${origin}/${slug}/orders?cpf=${cleanCpf}`,
    metadata: {
      orderId,
    },
    // A metadata da sessão não é copiada para o PaymentIntent nem para a
    // cobrança. Sem isto o evento charge.failed chega ao webhook sem orderId.
    payment_intent_data: {
      metadata: {
        orderId,
      },
    },
    line_items: products.map((product) => ({
      price_data: {
        currency: "brl",
        product_data: {
          name: product.name,
          images: [product.imageUrl],
        },
        // O Stripe exige centavos inteiros; 36.2 * 100 = 3620.0000000000005.
        unit_amount: Math.round(
          productsWithPrices.find((p) => p.id === product.id)!.price * 100,
        ),
      },
      quantity: product.quantity,
    })),
  });
  return { sessionId: session.id };
};
