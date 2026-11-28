import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolveCompanyId, getTenantSession, requirePlanFeature } from "@/lib/tenant";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ id: string }>;
};

// GET /api/inventory/[id] - Fetch single item by id or SKU
export async function GET(request: NextRequest, { params }: RouteProps) {
  try {
    const { id } = await params;
    const companyId = await resolveCompanyId(request);

    const item = await prisma.inventoryItem.findFirst({
      where: {
        OR: [{ id }, { sku: id }],
        companyId,
      },
      include: {
        lots: {
          orderBy: { expirationDate: "asc" },
        },
        serials: {
          orderBy: { serialNumber: "asc" },
        },
      },
    });

    if (!item) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: item });
  } catch (error: unknown) {
    console.error("GET /api/inventory/[id] error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// PATCH /api/inventory/[id] - Update item
export async function PATCH(request: NextRequest, { params }: RouteProps) {
  try {
    const { id } = await params;
    const companyId = await resolveCompanyId(request);
    const body = await request.json();

    const existing = await prisma.inventoryItem.findFirst({
      where: { id, companyId },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      );
    }

    const { sku, description, quantity, cost, price, price2, price3, price4, autoTierPricing, minQty2, minQty3, minQty4, isSold, trackingType, imageUrl, category } = body;

    // El control por lotes o números de serie requiere el plan Profesional (feature: "inventory")
    if (trackingType && trackingType !== "NONE") {
      const session = await getTenantSession(request);
      const planGate = requirePlanFeature(session, "inventory");
      if (planGate) return planGate;
    }

    // Check SKU uniqueness if changing
    if (sku && sku !== existing.sku) {
      const skuConflict = await prisma.inventoryItem.findFirst({
        where: { sku, companyId, NOT: { id: existing.id } },
      });
      if (skuConflict) {
        return NextResponse.json(
          { success: false, error: `Inventory item with SKU '${sku}' already exists` },
          { status: 409 }
        );
      }
    }

    const itemCategory = category !== undefined ? (typeof category === "string" && category.trim() ? category.trim() : null) : undefined;

    // Auto-register category in ProductCategory catalog if not existing yet
    if (itemCategory) {
      try {
        const existingCat = await prisma.productCategory.findFirst({
          where: { companyId, name: { equals: itemCategory, mode: "insensitive" } },
        });
        if (!existingCat) {
          await prisma.productCategory.create({
            data: { companyId, name: itemCategory },
          });
        }
      } catch (catErr) {
        console.warn("Auto-register category warning on update:", catErr);
      }
    }

    const updated = await prisma.inventoryItem.update({
      where: { id: existing.id },
      data: {
        ...(sku !== undefined && { sku }),
        ...(description !== undefined && { description }),
        ...(quantity !== undefined && { quantity: Number(quantity) }),
        ...(cost !== undefined && { cost: Number(cost) }),
        ...(price !== undefined && { price: Number(price) }),
        ...(price2 !== undefined && { price2: price2 !== null ? Number(price2) : 0 }),
        ...(price3 !== undefined && { price3: price3 !== null ? Number(price3) : 0 }),
        ...(price4 !== undefined && { price4: price4 !== null ? Number(price4) : 0 }),
        ...(typeof autoTierPricing === "boolean" && { autoTierPricing }),
        ...(minQty2 !== undefined && { minQty2: minQty2 !== null ? Number(minQty2) : 0 }),
        ...(minQty3 !== undefined && { minQty3: minQty3 !== null ? Number(minQty3) : 0 }),
        ...(minQty4 !== undefined && { minQty4: minQty4 !== null ? Number(minQty4) : 0 }),
        ...(typeof isSold === "boolean" && { isSold }),
        ...(trackingType !== undefined && { trackingType }),
        ...(imageUrl !== undefined && { imageUrl: imageUrl || null }),
        ...(itemCategory !== undefined && { category: itemCategory }),
      } as any,
      include: {
        lots: true,
        serials: true,
      },
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    console.error("PATCH /api/inventory/[id] error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

// DELETE /api/inventory/[id] - Delete item
export async function DELETE(request: NextRequest, { params }: RouteProps) {
  try {
    const { id } = await params;
    const companyId = await resolveCompanyId(request);

    let existing = await prisma.inventoryItem.findFirst({
      where: {
        id,
        ...(companyId && companyId !== "default" ? { companyId } : {}),
      },
    });

    if (!existing) {
      existing = await prisma.inventoryItem.findUnique({
        where: { id },
      });
    }

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Inventory item not found" },
        { status: 404 }
      );
    }

    await prisma.inventoryItem.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({ success: true, message: "Inventory item deleted successfully" });
  } catch (error: unknown) {
    console.error("DELETE /api/inventory/[id] error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
