import { useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useGetAdminProductGroupById, useUpdatePrice } from '@skeleton/core-api';
import { ReadPrice, ReadProduct } from '@skeleton/core-api-models';
import { toast } from 'sonner';
import { type TFunction, useTranslation } from '@skeleton/core-translations';
import { ConfirmDialog } from '@skeleton/web-components';
import { formatAmount } from '../../../../utils/format-amount';
import { NewProductModal } from './modals/new-product-modal';
import { EditProductModal } from './modals/edit-product-modal';
import { NewPriceModal } from './modals/new-price-modal';
import { EditPriceModal } from './modals/edit-price-modal';
import { ProductsColumn } from './components/products-column';
import { PricesColumn } from './components/prices-column';
import { useProductsReorder } from './hooks/use-products-reorder';

export const ProductGroupProductsTab = () => {
  const { t } = useTranslation();
  const { productGroupId = '' } = useParams<{ productGroupId: string }>();
  const { data: productGroup, isLoading } = useGetAdminProductGroupById({
    id: productGroupId,
    fields: {
      id: null,
      products: {
        fields: {
          id: null,
          name: null,
          description: null,
          active: null,
          type: null,
          unitLabel: null,
          quotas: null,
          prices: {
            fields: {
              id: null,
              nickname: null,
              lookupKey: null,
              currency: null,
              unitAmountInCents: null,
              recurringInterval: null,
              recurringUsageType: null,
              active: null,
            },
          },
        },
      },
    },
  });

  const serverProducts = useMemo<ReadProduct[]>(
    () => productGroup?.products ?? [],
    [productGroup?.products],
  );

  const { products, productIds, sensors, handleDragEnd, isReordering } =
    useProductsReorder({
      productGroupId,
      serverProducts,
    });

  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [isNewProductOpen, setIsNewProductOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<ReadProduct | null>(null);
  const [isNewPriceOpen, setIsNewPriceOpen] = useState(false);
  const [editingPrice, setEditingPrice] = useState<ReadPrice | null>(null);

  const effectiveSelectedId = selectedProductId ?? products[0]?.id ?? null;
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === effectiveSelectedId) ?? null,
    [products, effectiveSelectedId],
  );

  const updatePrice = useUpdatePrice({
    onSuccess: () => toast.success(t('adminPayment.prices.updated')),
    onError: () => toast.error(t('adminPayment.prices.updateFailed')),
  });

  /** The price whose Activate / Disable was clicked, waiting for the confirmation. */
  const [togglingPrice, setTogglingPrice] = useState<ReadPrice | null>(null);

  const confirmTogglePrice = () => {
    if (togglingPrice?.id) {
      updatePrice.mutate({
        id: togglingPrice.id,
        data: { active: !(togglingPrice.active ?? false) },
      });
    }
    setTogglingPrice(null);
  };

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ProductsColumn
          products={products}
          productIds={productIds}
          isLoading={isLoading}
          isReordering={isReordering}
          selectedProductId={effectiveSelectedId}
          onSelectProduct={setSelectedProductId}
          onCreate={() => setIsNewProductOpen(true)}
          onEdit={setEditingProduct}
          sensors={sensors}
          onDragEnd={handleDragEnd}
        />
        <PricesColumn
          selectedProduct={selectedProduct}
          onCreate={() => setIsNewPriceOpen(true)}
          onEdit={setEditingPrice}
          onToggle={setTogglingPrice}
          isToggling={updatePrice.isPending}
        />
      </div>

      <NewProductModal
        productGroupId={productGroupId}
        open={isNewProductOpen}
        onOpenChange={setIsNewProductOpen}
      />
      {editingProduct ? (
        <EditProductModal
          product={editingProduct}
          open={!!editingProduct}
          onOpenChange={(open) => !open && setEditingProduct(null)}
        />
      ) : null}
      {selectedProduct?.id ? (
        <NewPriceModal
          productId={selectedProduct.id}
          open={isNewPriceOpen}
          onOpenChange={setIsNewPriceOpen}
        />
      ) : null}
      {editingPrice ? (
        <EditPriceModal
          price={editingPrice}
          open={!!editingPrice}
          onOpenChange={(open) => !open && setEditingPrice(null)}
        />
      ) : null}
      {togglingPrice ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setTogglingPrice(null)}
          onConfirm={confirmTogglePrice}
          {...describePriceToggle(togglingPrice, selectedProduct?.name, t)}
        />
      ) : null}
    </>
  );
};

const INTERVAL_KEYS: Record<string, string> = {
  day: 'adminPayment.prices.perDay',
  week: 'adminPayment.prices.perWeek',
  month: 'adminPayment.prices.perMonth',
  year: 'adminPayment.prices.perYear',
};

/** The confirmation of an Activate / Disable: the price by name, of its product, with its amount. */
function describePriceToggle(price: ReadPrice, productName: string | null | undefined, t: TFunction) {
  const label = price.nickname || price.lookupKey || t('adminPayment.prices.confirm.thisPrice');
  const interval = price.recurringInterval
    ? INTERVAL_KEYS[price.recurringInterval]
      ? t(INTERVAL_KEYS[price.recurringInterval])
      : `/ ${price.recurringInterval}`
    : null;
  const amount = `${formatAmount(price.unitAmountInCents, price.currency)}${interval ? ` ${interval}` : ''}`;
  const values = { price: label, product: productName ?? '' };
  return price.active
    ? {
        title: productName
          ? t('adminPayment.prices.confirm.disableTitleWithProduct', values)
          : t('adminPayment.prices.confirm.disableTitle', values),
        description: t('adminPayment.prices.confirm.disableDescription', { amount }),
        confirmLabel: t('adminPayment.prices.confirm.disable'),
      }
    : {
        title: productName
          ? t('adminPayment.prices.confirm.activateTitleWithProduct', values)
          : t('adminPayment.prices.confirm.activateTitle', values),
        description: t('adminPayment.prices.confirm.activateDescription', { amount }),
        confirmLabel: t('adminPayment.prices.confirm.activate'),
      };
}
