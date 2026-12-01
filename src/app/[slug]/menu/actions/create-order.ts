"use server";

import { ConsumptionMethod } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/prisma";

import { removeCpfPunctuation } from "../helpers/cpf";

interface CreateOrderInput {
  customerName: string;
  customerCpf: string;
  customerEmail: string;
  products: Array<{
    id: string;
    quantity: number;
  }>;
  consumptionMethod: ConsumptionMethod;
  slug: string;
}

export const createOrder = async (input: CreateOrderInput) => {
  // O valor vem da URL do cardápio, que aceita maiúsculas ou minúsculas
  // (?consumptionMethod=dine_in). O enum do banco só aceita maiúsculas.
  const consumptionMethod = Object.values(ConsumptionMethod).find(
    (method) => method === String(input.consumptionMethod).toUpperCase(),
  );
  if (!consumptionMethod) {
    throw new Error("Invalid consumption method");
  }
  const restaurant = await db.restaurant.findUnique({
    where: {
      slug: input.slug,
    },
  });
  if (!restaurant) {
    throw new Error("Restaurant not found");
  }
  const productsWithPrices = await db.product.findMany({
    where: {
      id: {
        in: input.products.map((product) => product.id),
      },
    },
  });
  const productsWithPricesAndQuantities = input.products.map((product) => ({
    productId: product.id,
    quantity: product.quantity,
    price: productsWithPrices.find((p) => p.id === product.id)!.price,
  }));
  const order = await db.order.create({
    data: {
      status: "PENDING",
      customerName: input.customerName,
      customerCpf: removeCpfPunctuation(input.customerCpf),
      customerEmail: input.customerEmail,
      orderProducts: {
        createMany: {
          data: productsWithPricesAndQuantities,
        },
      },
      total: productsWithPricesAndQuantities.reduce(
        (acc, product) => acc + product.price * product.quantity,
        0,
      ),
      consumptionMethod,
      restaurantId: restaurant.id,
    },
  });

  // O e-mail de confirmação é enviado pelo webhook do Stripe, depois que o
  // pagamento é confirmado (checkout.session.completed).
  revalidatePath(`/${input.slug}/menu`);
  return order;
};
