import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Boxes,
  CheckCircle2,
  Clock,
  ExternalLink,
  Gamepad2,
  Globe,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Store as StoreIcon,
  Trash2,
  TrendingDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { BentoGrid, BentoTile, TileHeader } from '@/components/ui/bento'
import { MetricCard } from '@/components/ui/metric-card'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from '@/components/ui/toast-store'
import { storesApi, productsApi } from '@/api'
import { CustomJsonConfigFields } from '@/components/import/ApiCatalogImport'
import {
  API_PLATFORM_OPTIONS,
  apiPlatformBaseUrl,
  apiPlatformLabel,
  apiPlatformNeedsJsonConfig,
  readCustomJsonConfig,
  trimCustomJsonConfig,
  type CustomJsonApiConfig,
} from '@/components/import/apiCatalogProviders'
import { useCountryCode } from '@/hooks/useSettings'
import { useLiveTime } from '@/hooks/useLiveTime'
import { useNow } from '@/hooks/useNow'
import type { ApiPlatform, Product, Store } from '@/api'

interface StoreAggregate {
  store: Store
  productCount: number
  inStockCount: number
  dropsCount: number
  lastScrapedAt: string | null
  hostname: string
}

function hostnameOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

function computeAggregates(
  stores: Store[],
  products: Product[],
): StoreAggregate[] {
  const byId = new Map<number, StoreAggregate>()
  for (const s of stores) {
    byId.set(s.id, {
      store: s,
      productCount: 0,
      inStockCount: 0,
      dropsCount: 0,
      lastScrapedAt: null,
      hostname: s.manual_only ? 'manual source' : hostnameOf(s.base_url),
    })
  }
  for (const p of products) {
    for (const link of p.stores) {
      const agg = byId.get(link.store_id)
      if (!agg) continue
      agg.productCount += 1
      const status = link.manual_stock_status ?? link.latest_stock_status
      if (status === 'in_stock' || status === 'limited') agg.inStockCount += 1
      if (link.latest_price_delta != null && link.latest_price_delta < 0) {
        agg.dropsCount += 1
      }
      if (
        link.latest_scraped_at &&
        (!agg.lastScrapedAt || link.latest_scraped_at > agg.lastScrapedAt)
      ) {
        agg.lastScrapedAt = link.latest_scraped_at
      }
    }
  }
  return Array.from(byId.values()).sort(
    (a, b) => b.productCount - a.productCount,
  )
}

export function StoresPage() {
  const qc = useQueryClient()
  const regionalCountryCode = useCountryCode()
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [manualOnly, setManualOnly] = useState(false)
  const [loginUrl, setLoginUrl] = useState('')
  const [apiEnabled, setApiEnabled] = useState(false)
  const [apiPlatform, setApiPlatform] = useState<ApiPlatform>('steam')
  const [apiCountryCode, setApiCountryCode] = useState('US')
  const [apiCountryTouched, setApiCountryTouched] = useState(false)
  const [apiLanguage, setApiLanguage] = useState('english')
  const [apiCustomConfig, setApiCustomConfig] = useState<CustomJsonApiConfig>(() =>
    readCustomJsonConfig({}),
  )
  const effectiveApiCountryCode = apiCountryTouched
    ? apiCountryCode
    : regionalCountryCode
  const apiNeedsJsonConfig = apiPlatformNeedsJsonConfig(apiPlatform)

  const stores = useQuery<Store[]>({
    queryKey: ['stores'],
    queryFn: () => storesApi.list(),
  })

  const products = useQuery<Product[]>({
    queryKey: ['products'],
    queryFn: () => productsApi.list(),
  })

  const aggregates = useMemo(
    () => computeAggregates(stores.data ?? [], products.data ?? []),
    [stores.data, products.data],
  )
  const now = useNow()

  const totals = useMemo(() => {
    let productLinks = 0
    let inStock = 0
    let recentlyScraped = 0
    const cutoff = now - 24 * 60 * 60_000
    for (const a of aggregates) {
      productLinks += a.productCount
      inStock += a.inStockCount
      if (a.lastScrapedAt && new Date(a.lastScrapedAt).getTime() > cutoff) {
        recentlyScraped += 1
      }
    }
    return { productLinks, inStock, recentlyScraped }
  }, [aggregates, now])

  const create = useMutation({
    mutationFn: () =>
      storesApi.create({
        name: name.trim(),
        base_url: baseUrl.trim(),
        manual_only: apiEnabled ? false : manualOnly,
        login_url: apiEnabled ? null : loginUrl.trim() || null,
        api_enabled: apiEnabled,
        api_platform: apiEnabled ? apiPlatform : null,
        api_base_url: apiEnabled ? apiPlatformBaseUrl(apiPlatform) || null : null,
        api_config: apiEnabled
          ? {
              country_code: effectiveApiCountryCode.trim().toUpperCase() || 'US',
              language: apiLanguage.trim().toLowerCase() || 'english',
              external_ids: [],
              ...(apiNeedsJsonConfig
                ? { custom_json: trimCustomJsonConfig(apiCustomConfig) }
                : {}),
            }
          : {},
        api_auto_import_new: false,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      setName('')
      setBaseUrl('')
      setManualOnly(false)
      setLoginUrl('')
      setApiEnabled(false)
      setApiPlatform('steam')
      setApiCountryCode(regionalCountryCode)
      setApiCountryTouched(false)
      setApiLanguage('english')
      setApiCustomConfig(readCustomJsonConfig({}))
      setAdding(false)
      toast.success('Store added')
    },
    onError: () => toast.error('Could not add store'),
  })

  const remove = useMutation({
    mutationFn: (id: number) => storesApi.remove(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.info('Store removed')
    },
    onError: () => toast.error('Delete failed'),
  })

  const syncWoo = useMutation({
    mutationFn: (id: number) => storesApi.syncWoo(id),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success(
        `${result.store_name} synced`,
        result.auto_import_new
          ? `Created ${result.created} new Woo products from ${result.discovered} catalog items.`
          : `Checked ${result.discovered} Woo catalog items. Auto-add is currently off.`,
      )
    },
    onError: (error) => {
      const detail =
        error instanceof Error ? error.message : 'Could not sync Woo catalog'
      toast.error('Woo sync failed', detail)
    },
  })

  const syncApi = useMutation({
    mutationFn: (id: number) => storesApi.syncApi(id),
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      qc.invalidateQueries({ queryKey: ['products'] })
      toast.success(
        `${result.store_name} synced`,
        result.auto_import_new
          ? `Updated ${result.updated} API products and created ${result.created}.`
          : `Updated ${result.updated} API products.`,
      )
    },
    onError: (error) => {
      const detail =
        error instanceof Error ? error.message : 'Could not sync API catalog'
      toast.error('API sync failed', detail)
    },
  })

  const captureLoginSession = useMutation({
    mutationFn: (id: number) => storesApi.captureLoginSession(id),
    onMutate: () => {
      toast.info(
        'Session window opened',
        'Complete login or bot check, then click the green Save login to Gabada button in the browser.',
      )
    },
    onSuccess: (result) => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      toast.success(
        `${result.store.name} session saved`,
        result.final_url,
      )
    },
    onError: (error) => {
      const detail =
        error instanceof Error ? error.message : 'Could not save login'
      toast.error('Session capture failed', detail)
    },
  })

  const clearLoginSession = useMutation({
    mutationFn: (id: number) => storesApi.clearLoginSession(id),
    onSuccess: (store) => {
      qc.invalidateQueries({ queryKey: ['stores'] })
      toast.info(`${store.name} logged out`)
    },
    onError: (error) => {
      const detail =
        error instanceof Error ? error.message : 'Could not log out'
      toast.error('Logout failed', detail)
    },
  })

  return (
    <div className="space-y-6">
      <div className="gbd-reveal flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-extrabold tracking-tight">
            Stores
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Shops you track. Per-store health and coverage at a glance.
          </p>
        </div>
        <Button size="sm" onClick={() => setAdding((v) => !v)}>
          <Plus className="h-4 w-4" />
          {adding ? 'Close' : 'Add store'}
        </Button>
      </div>

      <div className="gbd-stagger grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricCard
          label="Stores"
          value={aggregates.length}
          icon={<StoreIcon className="h-4 w-4" />}
          hint="tracked shops"
          loading={stores.isLoading}
          accent
        />
        <MetricCard
          label="Product links"
          value={totals.productLinks}
          icon={<Boxes className="h-4 w-4" />}
          hint="across all stores"
          loading={products.isLoading}
        />
        <MetricCard
          label="In stock"
          value={totals.inStock}
          icon={<CheckCircle2 className="h-4 w-4" />}
          hint="live availability"
          tone="success"
          loading={products.isLoading}
        />
        <MetricCard
          label="Scraped today"
          value={totals.recentlyScraped}
          icon={<Clock className="h-4 w-4" />}
          hint="last 24h"
          tone="primary"
          loading={products.isLoading}
        />
      </div>

      {adding ? (
        <BentoGrid cols={6}>
          <BentoTile colSpan={6} tone="primary">
            <TileHeader
              eyebrow="New source"
              title="Add store"
              icon={<Globe className="h-4 w-4" />}
            />
            <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <div className="space-y-1.5">
                <Label htmlFor="store-name">Name</Label>
                <Input
                  id="store-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Example Shop"
                  disabled={create.isPending}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="store-url">Base URL</Label>
                <Input
                  id="store-url"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                  placeholder={
                    manualOnly ? 'Optional for manual-only suppliers' : 'https://shop.example.com'
                  }
                  disabled={create.isPending}
                />
              </div>
              <div className="flex items-end gap-2">
                <Button
                  size="sm"
                  onClick={() => create.mutate()}
                  disabled={
                    create.isPending ||
                    !name.trim() ||
                    (!manualOnly && !apiEnabled && !baseUrl.trim())
                  }
                >
                  Save
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setAdding(false)
                    setName('')
                    setBaseUrl('')
                    setManualOnly(false)
                    setLoginUrl('')
                    setApiEnabled(false)
                    setApiPlatform('steam')
                    setApiCountryCode(regionalCountryCode)
                    setApiCountryTouched(false)
                    setApiLanguage('english')
                    setApiCustomConfig(readCustomJsonConfig({}))
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={manualOnly}
                  onChange={(e) => setManualOnly(e.target.checked)}
                  disabled={apiEnabled}
                  className="h-4 w-4 accent-primary"
                />
                No website / manual-only supplier
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="login-url">Login URL (optional)</Label>
                <Input
                  id="login-url"
                  value={loginUrl}
                  onChange={(e) => setLoginUrl(e.target.value)}
                  placeholder="https://shop.example.com/login"
                  disabled={create.isPending || manualOnly || apiEnabled}
                />
              </div>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-[auto_1fr_100px_1fr]">
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={apiEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked
                    setApiEnabled(checked)
                    if (checked) {
                      setManualOnly(false)
                      if (!baseUrl.trim()) setBaseUrl(apiPlatformBaseUrl(apiPlatform))
                    }
                  }}
                  className="h-4 w-4 accent-primary"
                />
                API source
              </label>
              <div className="space-y-1.5">
                <Label htmlFor="api-platform">Platform</Label>
                <Select
                  id="api-platform"
                  value={apiPlatform}
                  onChange={(e) => {
                    const nextPlatform = e.target.value as ApiPlatform
                    setApiPlatform(nextPlatform)
                    if (apiEnabled && !baseUrl.trim()) {
                      setBaseUrl(apiPlatformBaseUrl(nextPlatform))
                    }
                  }}
                  disabled={create.isPending || !apiEnabled}
                >
                  {API_PLATFORM_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-country">Country</Label>
                <Input
                  id="api-country"
                  value={effectiveApiCountryCode}
                  onChange={(e) => {
                    setApiCountryTouched(true)
                    setApiCountryCode(e.target.value.toUpperCase())
                  }}
                  maxLength={2}
                  disabled={create.isPending || !apiEnabled}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="api-language">Language</Label>
                <Input
                  id="api-language"
                  value={apiLanguage}
                  onChange={(e) => setApiLanguage(e.target.value)}
                  disabled={create.isPending || !apiEnabled}
                />
              </div>
            </div>
            {apiEnabled && apiNeedsJsonConfig ? (
              <div className="mt-3">
                <CustomJsonConfigFields
                  config={apiCustomConfig}
                  disabled={create.isPending}
                  onChange={setApiCustomConfig}
                />
              </div>
            ) : null}
          </BentoTile>
        </BentoGrid>
      ) : null}

      {stores.isLoading ? (
        <LoadingGrid />
      ) : stores.isError ? (
        <EmptyState text="Failed to load stores." />
      ) : aggregates.length === 0 ? (
        <EmptyState
          text="No stores yet."
          cta={
            <Button size="sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" />
              Add your first
            </Button>
          }
        />
      ) : (
        <BentoGrid cols={6} className="md:grid-cols-2 lg:grid-cols-3">
          {aggregates.map((agg) => (
            <StoreTile
              key={agg.store.id}
              agg={agg}
              onSyncWoo={
                agg.store.woo_enabled
                  ? () => syncWoo.mutate(agg.store.id)
                  : undefined
              }
              onSyncApi={
                agg.store.api_enabled
                  ? () => syncApi.mutate(agg.store.id)
                  : undefined
              }
              onCaptureLoginSession={
                agg.store.manual_only || agg.store.api_enabled
                  ? undefined
                  : () => captureLoginSession.mutate(agg.store.id)
              }
              onToggleWooWrite={
                agg.store.woo_enabled && !agg.store.woo_write_enabled
                  ? (enabled: boolean) =>
                      storesApi.update(agg.store.id, { woo_write_enabled: enabled, woo_write_fields: 'price,sale_price,stock' })
                  : undefined
              }
              syncingWoo={syncWoo.isPending}
              syncingApi={syncApi.isPending}
              capturingLoginSession={
                captureLoginSession.isPending &&
                captureLoginSession.variables === agg.store.id
              }
              onClearLoginSession={
                agg.store.storage_state_path
                  ? () => clearLoginSession.mutate(agg.store.id)
                  : undefined
              }
              clearingLoginSession={
                clearLoginSession.isPending &&
                clearLoginSession.variables === agg.store.id
              }
              onDelete={() => {
                if (
                  confirm(
                    `Remove "${agg.store.name}"? Linked product rows will fail.`,
                  )
                ) {
                  remove.mutate(agg.store.id)
                }
              }}
              deleting={remove.isPending}
            />
          ))}
        </BentoGrid>
      )}
    </div>
  )
}

interface StoreTileProps {
  agg: StoreAggregate
  onSyncWoo?: () => void
  onSyncApi?: () => void
  onCaptureLoginSession?: () => void
  onClearLoginSession?: () => void
  onToggleWooWrite?: (enabled: boolean) => void
  syncingWoo: boolean
  syncingApi: boolean
  capturingLoginSession: boolean
  clearingLoginSession: boolean
  onDelete: () => void
  deleting: boolean
}

function StoreTile({
  agg,
  onSyncWoo,
  onSyncApi,
  onCaptureLoginSession,
  onClearLoginSession,
  onToggleWooWrite,
  syncingWoo,
  syncingApi,
  capturingLoginSession,
  clearingLoginSession,
  onDelete,
  deleting,
}: StoreTileProps) {
  const live = useLiveTime(agg.lastScrapedAt)
  const wooLive = useLiveTime(agg.store.woo_last_synced_at)
  const apiLive = useLiveTime(agg.store.api_last_synced_at)
  const sessionLive = useLiveTime(agg.store.session_updated_at)
  const { store, productCount, inStockCount, dropsCount } = agg
  const coverage =
    productCount > 0 ? Math.round((inStockCount / productCount) * 100) : 0

  return (
    <BentoTile interactive>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-accent/60 text-accent-foreground">
              <StoreIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{store.name}</div>
              {store.manual_only || !/^https?:\/\//i.test(store.base_url) ? (
                <div className="text-[11px] text-muted-foreground">{agg.hostname}</div>
              ) : (
                <a
                  href={store.base_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {agg.hostname}
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDelete}
          disabled={deleting}
          title="Delete"
          className="shrink-0"
        >
          <Trash2 className="h-4 w-4 text-destructive" />
        </Button>
      </div>

      {store.woo_enabled ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px]">
            Woo sync on
          </Badge>
          <Badge variant="muted" className="text-[10px]">
            {store.woo_auto_import_new ? 'auto-add new items' : 'catalog check only'}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={onSyncWoo}
            disabled={syncingWoo || !onSyncWoo}
            className="h-7 px-2 text-[11px]"
          >
            {syncingWoo ? (
              <LoaderIcon />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            Sync now
          </Button>
          {store.woo_write_enabled ? (
            <Badge variant="success" className="text-[10px]">
              Write: {store.woo_write_fields}
            </Badge>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onToggleWooWrite?.(true)}
              className="h-7 px-2 text-[11px]"
            >
              Enable write
            </Button>
          )}
        </div>
      ) : null}

      {store.api_enabled ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="text-[10px]">
            API: {apiPlatformLabel(store.api_platform)}
          </Badge>
          <Badge variant="muted" className="text-[10px]">
            {store.api_auto_import_new ? 'auto-add saved IDs' : 'refresh linked items'}
          </Badge>
          <Button
            size="sm"
            variant="outline"
            onClick={onSyncApi}
            disabled={syncingApi || !onSyncApi}
            className="h-7 px-2 text-[11px]"
          >
            {syncingApi ? (
              <LoaderIcon />
            ) : (
              <Gamepad2 className="h-3.5 w-3.5" />
            )}
            Sync API
          </Button>
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {store.manual_only ? (
          <Badge variant="muted" className="text-[10px]">
            manual-only
          </Badge>
        ) : null}
        {store.storage_state_path ? (
          <Badge variant="success" className="text-[10px]">
            session saved
          </Badge>
        ) : null}
        {!store.manual_only && !store.api_enabled ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={onCaptureLoginSession}
              disabled={
                capturingLoginSession ||
                clearingLoginSession ||
                !onCaptureLoginSession
              }
              className="h-7 px-2 text-[11px]"
            >
              {capturingLoginSession ? (
                <LoaderIcon />
              ) : (
                <KeyRound className="h-3.5 w-3.5" />
              )}
              {store.storage_state_path ? 'Refresh session' : 'Save session'}
            </Button>
            {store.storage_state_path ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={onClearLoginSession}
                disabled={capturingLoginSession || clearingLoginSession || !onClearLoginSession}
                className="h-7 px-2 text-[11px] text-destructive hover:text-destructive"
              >
                {clearingLoginSession ? (
                  <LoaderIcon />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                Logout
              </Button>
            ) : null}
          </>
        ) : null}
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-center">
        <StoreStat
          value={productCount}
          label="products"
          icon={<Boxes className="h-3.5 w-3.5" />}
        />
        <StoreStat
          value={inStockCount}
          label="in stock"
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          accent={inStockCount > 0 ? 'success' : undefined}
        />
        <StoreStat
          value={dropsCount}
          label="drops"
          icon={<TrendingDown className="h-3.5 w-3.5" />}
          accent={dropsCount > 0 ? 'accent' : undefined}
        />
      </div>

      {productCount > 0 ? (
        <div className="mt-3">
          <div className="h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-emerald-400 transition-[width] duration-500"
              style={{ width: `${coverage}%` }}
            />
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            {coverage}% availability
          </p>
        </div>
      ) : null}

      <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted-foreground">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {agg.lastScrapedAt ? live : 'never scraped'}
          </span>
          {store.woo_enabled ? (
            <div className="inline-flex items-center gap-1">
              <RefreshCw className="h-3 w-3" />
              {store.woo_last_synced_at ? wooLive : 'never synced'}
            </div>
          ) : null}
          {store.api_enabled ? (
            <div className="inline-flex items-center gap-1">
              <Gamepad2 className="h-3 w-3" />
              {store.api_last_synced_at ? apiLive : 'never API synced'}
            </div>
          ) : null}
          {!store.manual_only && store.session_updated_at ? (
            <div className="inline-flex items-center gap-1">
              <KeyRound className="h-3 w-3" />
              Login saved {sessionLive}
            </div>
          ) : null}
        </div>
        {productCount === 0 ? (
          <Badge variant="muted" className="text-[10px]">
            unused
          </Badge>
        ) : null}
      </div>
    </BentoTile>
  )
}

function LoaderIcon() {
  return <RefreshCw className="h-3.5 w-3.5 animate-spin" />
}

interface StoreStatProps {
  value: number
  label: string
  icon: React.ReactNode
  accent?: 'success' | 'accent'
}

function StoreStat({ value, label, icon, accent }: StoreStatProps) {
  const tone =
    accent === 'success'
      ? 'text-emerald-500'
      : accent === 'accent'
        ? 'text-primary'
        : 'text-foreground'
  return (
    <div className="flex flex-col items-center gap-1">
      <div className={`inline-flex items-center gap-1 text-lg font-semibold tabular-nums ${tone}`}>
        {icon}
        {value}
      </div>
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
        {label}
      </div>
    </div>
  )
}

function LoadingGrid() {
  return (
    <BentoGrid cols={6} className="md:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <BentoTile key={i}>
          <Skeleton className="h-8 w-1/2" />
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
          <Skeleton className="mt-4 h-1.5" />
        </BentoTile>
      ))}
    </BentoGrid>
  )
}

interface EmptyStateProps {
  text: string
  cta?: React.ReactNode
}

function EmptyState({ text, cta }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border bg-card/50 p-12 text-center">
      <p className="text-sm text-muted-foreground">{text}</p>
      {cta}
    </div>
  )
}
