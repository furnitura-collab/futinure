import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { Callout } from '@/components/Callout';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ErrorState } from '@/components/ErrorState';
import { IconButton } from '@/components/IconButton';
import { PageHeader } from '@/components/PageHeader';
import { PageSkeleton } from '@/components/PageSkeleton';
import { Trash } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { useI18n } from '@/i18n';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useApiMutation } from '@/lib/mutation';
import type { AdminProduct } from '@/lib/types';
import { ImagesCard } from './ImagesCard';
import { BasicsCard, DescriptionCard, SalesRulesCard, SizeCard } from './ProductFormCards';
import { toForm, toPayload, validate, type ProductForm, type SetField } from './productForm';
import { VariantsCard } from './VariantsCard';

export function ProductEditPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === 'new';
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api<AdminProduct>(`/admin/products/${id}`),
    enabled: !isNew,
  });
  if (!isNew && isPending) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;
  // key — boshqa mahsulotga o'tganda forma qayta boshlanadi
  return <ProductEditor key={data?.id ?? 'new'} product={isNew ? undefined : data} />;
}

function ProductEditor({ product }: { product?: AdminProduct }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [form, setForm] = useState<ProductForm>(() => toForm(product));
  const [deleting, setDeleting] = useState(false);
  // Xatolar birinchi "Saqlash" bosilgandan keyin ko'rinadi (yozayotganda qizil bo'lib ketmasin)
  const [showErrors, setShowErrors] = useState(false);
  const errors = showErrors ? validate(form) : {};
  const set: SetField = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = useApiMutation(
    () =>
      product
        ? api<AdminProduct>(`/admin/products/${product.id}`, { method: 'PATCH', body: toPayload(form) })
        : api<AdminProduct>('/admin/products', { body: toPayload(form) }),
    {
      invalidate: [['products'], ['product', product?.id]],
      success: product ? t('common.saved') : t('product.created'),
      onSuccess: (p) => {
        if (!product) navigate(`/catalog/${p.id}`, { replace: true });
      },
    },
  );
  const remove = useApiMutation(() => api(`/admin/products/${product?.id}`, { method: 'DELETE' }), {
    invalidate: [['products']],
    success: t('common.deleted'),
    onSuccess: () => navigate('/catalog'),
  });

  const submit = () => {
    if (Object.keys(validate(form)).length === 0) return save.mutate(undefined);
    setShowErrors(true);
    // Birinchi xato maydonga — ko'rinadigan joyga va fokus
    requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  };
  const saveProps = { loading: save.isPending, onClick: submit };
  // Faqat ko'rish huquqi (catalog.view): maydonlar o'chiq, saqlash yo'q
  const editable = can('catalog.edit');

  return (
    <div>
      <PageHeader back={{ to: '/catalog', label: t('catalog.title') }} title={product ? product.nameUz : t('product.newTitle')}>
        {product && can('catalog.delete') && (
          <IconButton icon={Trash} variant="ghost-destructive" size="icon" label={t('product.deleteTitle')} onClick={() => setDeleting(true)} />
        )}
        {editable && (
          <Button className="max-lg:hidden" {...saveProps}>
            {t('common.save')}
          </Button>
        )}
      </PageHeader>

      <div className="grid gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          <fieldset disabled={!editable} className="contents">
            <BasicsCard form={form} set={set} errors={errors} />
            <SalesRulesCard form={form} set={set} errors={errors} />
            <SizeCard form={form} set={set} errors={errors} />
          </fieldset>
          {product ? <VariantsCard product={product} /> : <Callout tone="info">{t('product.afterSave')}</Callout>}
        </div>
        <div className="min-w-0 space-y-4">
          {product && <ImagesCard product={product} />}
          <fieldset disabled={!editable} className="contents">
            <DescriptionCard form={form} set={set} />
          </fieldset>
        </div>
      </div>

      {/* < lg: "Saqlash" pastki tab bar ustida yopishib turadi (xavfsiz hudud hisobga olingan) */}
      <div hidden={!editable} className="glass sticky bottom-[calc(var(--tabbar)+0.5rem+var(--safe-bottom))] z-20 mt-4 rounded-xl border p-2 shadow-lg shadow-primary/10 lg:hidden">
        <Button className="w-full" {...saveProps}>
          {t('common.save')}
        </Button>
      </div>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('product.deleteTitle')}
        description={t('product.deleteText')}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined)}
      />
    </div>
  );
}
