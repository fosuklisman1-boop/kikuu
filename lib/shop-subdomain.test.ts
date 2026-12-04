import { describe, it, expect } from 'vitest'
import { getShopSlugFromHost, getShopSlugFromPath, getShopSubdomainRedirect, isMarketplaceOnlyPath, resolveShopSubdomainRewrite } from './shop-subdomain'

describe('getShopSlugFromHost', () => {
  it('returns the slug for a shop subdomain', () => {
    expect(getShopSlugFromHost('theirshop.telomall.com', 'telomall.com')).toBe('theirshop')
  })

  it('returns null for the bare root domain', () => {
    expect(getShopSlugFromHost('telomall.com', 'telomall.com')).toBeNull()
  })

  it('returns null for www', () => {
    expect(getShopSlugFromHost('www.telomall.com', 'telomall.com')).toBeNull()
  })

  it('returns null for an unrelated host', () => {
    expect(getShopSlugFromHost('example.com', 'telomall.com')).toBeNull()
  })

  it('returns null when rootDomain is empty (feature off)', () => {
    expect(getShopSlugFromHost('theirshop.telomall.com', '')).toBeNull()
  })

  it('strips the port before comparing', () => {
    expect(getShopSlugFromHost('theirshop.telomall.com:3000', 'telomall.com')).toBe('theirshop')
  })

  it('returns null for a multi-level subdomain', () => {
    expect(getShopSlugFromHost('theirshop.staging.telomall.com', 'telomall.com')).toBeNull()
  })

  it('lowercases a mixed-case host before extracting the slug', () => {
    expect(getShopSlugFromHost('TheirShop.telomall.com', 'telomall.com')).toBe('theirshop')
  })
})

describe('resolveShopSubdomainRewrite', () => {
  it('rewrites the root path to the shop listing route', () => {
    expect(resolveShopSubdomainRewrite('theirshop', '/')).toBe('/shop/theirshop')
  })

  it('rewrites a product path to the shop product route', () => {
    expect(resolveShopSubdomainRewrite('theirshop', '/some-product')).toBe('/shop/theirshop/some-product')
  })

  it.each(['/checkout', '/cart', '/orders', '/api/checkout', '/account/login', '/admin', '/seller/dashboard', '/track'])(
    'passes %s through unrewritten',
    (pathname) => {
      expect(resolveShopSubdomainRewrite('theirshop', pathname)).toBeNull()
    }
  )

  it('does not false-positive on a path that merely starts with a passthrough word', () => {
    expect(resolveShopSubdomainRewrite('theirshop', '/carts-and-things')).toBe('/shop/theirshop/carts-and-things')
  })
})

describe('isMarketplaceOnlyPath', () => {
  it.each(['/products', '/products/some-slug'])('flags %s', (p) => expect(isMarketplaceOnlyPath(p)).toBe(true))
  it('does not flag a shop product that merely starts with the word', () => {
    expect(isMarketplaceOnlyPath('/products-bundle')).toBe(false)
    expect(isMarketplaceOnlyPath('/')).toBe(false)
  })
})

describe('getShopSlugFromPath', () => {
  it('extracts the slug from shop paths', () => {
    expect(getShopSlugFromPath('/shop/theirshop')).toBe('theirshop')
    expect(getShopSlugFromPath('/shop/theirshop/some-product')).toBe('theirshop')
  })
  it('returns null otherwise', () => {
    expect(getShopSlugFromPath('/shops/theirshop')).toBeNull()
    expect(getShopSlugFromPath('/products/x')).toBeNull()
  })
})

describe('products are rewritten on a shop subdomain', () => {
  it('no longer passes /products through', () => {
    expect(resolveShopSubdomainRewrite('theirshop', '/products')).toBe('/shop/theirshop/products')
  })
})

describe('getShopSubdomainRedirect', () => {
  it('maps path-based shop URLs on the apex to the subdomain', () => {
    expect(getShopSubdomainRedirect('telomall.com', 'telomall.com', '/shop/abc')).toEqual({ hostname: 'abc.telomall.com', pathname: '/' })
    expect(getShopSubdomainRedirect('www.telomall.com', 'telomall.com', '/shop/abc/item')).toEqual({ hostname: 'abc.telomall.com', pathname: '/item' })
  })
  it('does nothing when off, on a subdomain/preview host, or for other paths', () => {
    expect(getShopSubdomainRedirect('telomall.com', '', '/shop/abc')).toBeNull()
    expect(getShopSubdomainRedirect('abc.telomall.com', 'telomall.com', '/shop/abc')).toBeNull()
    expect(getShopSubdomainRedirect('kikuu-seven.vercel.app', 'telomall.com', '/shop/abc')).toBeNull()
    expect(getShopSubdomainRedirect('telomall.com', 'telomall.com', '/products')).toBeNull()
  })
})
