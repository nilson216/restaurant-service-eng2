"use server";

import { ConsumptionMethod } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { db } from "@/lib/prisma";

import { isValidCpf, removeCpfPunctuation } from "../helpers/cpf";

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
  // Os dados chegam do navegador: a validação do formulário não vale aqui.
  if (!input.customerName?.trim()) {
    throw new Error("Customer name is required");
  }
  if (!isValidCpf(input.customerCpf ?? "")) {
    throw new Error("Invalid CPF");
  }
  if (!Array.isArray(input.products) || input.products.length === 0) {
    throw new Error("Order must have at least one product");
  }
  if (
    input.products.some(
      (product) => !Number.isInteger(product.quantity) || product.quantity < 1,
    )
  ) {
    throw new Error("Invalid product quantity");
  }
  const productsWithPrices = await db.product.findMany({
    where: {
      id: {
        in: input.products.map((product) => product.id),
      },
      restaurantId: restaurant.id,
    },
  });
  const productsWithPricesAndQuantities = input.products.map((product) => {
    const productWithPrice = productsWithPrices.find(
      (p) => p.id === product.id,
    );
    if (!productWithPrice) {
      throw new Error("Product not found in this restaurant");
    }
    return {
      productId: product.id,
      quantity: product.quantity,
      price: productWithPrice.price,
    };
  });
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
